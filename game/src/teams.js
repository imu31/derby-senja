// Tim Derby Senja: pemain, formasi, pergerakan, dan AI.
// Tiap pemain: {team, index, role, x, y, vx, vy, stamina, hasBall, active, faceX, faceY}.
import { CONFIG } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { passBall, shootBall, nearestToBall } from './world.js';

export function createTeams(world) {
  world.players = [];
  for (const team of ['home', 'away']) {
    for (let i = 0; i < 5; i++) {
      world.players.push({
        team,
        index: i,
        role: CONFIG.formation[i].role,
        x: 0, y: 0, vx: 0, vy: 0,
        stamina: CONFIG.staminaMax,
        hasBall: false,
        active: false,
        faceX: CONFIG.teams[team].attackDir,
        faceY: 0,
        number: i + 1,
      });
    }
  }
}

// Pemain aktif tim pemain (home) = yang terdekat dari bola, kecuali baru saja dipilih lewat klik.
export function refreshActive(world, lockedPlayer) {
  const carrier = nearestToBall(world, 'home');
  for (const p of world.players) p.active = false;
  if (lockedPlayer && lockedPlayer.team === 'home') {
    lockedPlayer.active = true;
    return lockedPlayer;
  }
  if (carrier) carrier.active = true;
  return carrier;
}

// Gerakkan pemain menuju target (tx, ty) dengan kecepatan maks speed.
// Mengembalikan true bila sedang sprint.
export function moveToward(world, p, tx, ty, speed, wantSprint, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  let sprinting = false;
  let target = speed;
  if (wantSprint && p.stamina > CONFIG.staminaMinSprint && d > 24) {
    target = CONFIG.sprintSpeed;
    sprinting = true;
  }
  let ax = 0;
  let ay = 0;
  if (d > 4) {
    ax = (dx / d) * CONFIG.accel;
    ay = (dy / d) * CONFIG.accel;
  }
  p.vx += ax * dt;
  p.vy += ay * dt;
  const v = Math.hypot(p.vx, p.vy);
  if (v > target) {
    p.vx = (p.vx / v) * target;
    p.vy = (p.vy / v) * target;
  }
  if (v < 8 && d > 4) {
    p.vx = (dx / d) * Math.min(target, 60);
    p.vy = (dy / d) * Math.min(target, 60);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (v > 10) {
    p.faceX = p.vx / v;
    p.faceY = p.vy / v;
  }
  // Stamina: sprint menguras, jalan memulihkan.
  if (sprinting) p.stamina = Math.max(0, p.stamina - CONFIG.staminaDrain * dt);
  else p.stamina = Math.min(CONFIG.staminaMax, p.stamina + (v > 40 ? CONFIG.staminaRegenWalk : CONFIG.staminaRegenIdle) * dt);
  return sprinting;
}

// Jaga pemain tetap di dalam lapangan + dorong pemain yang bertumpuk agar terpisah.
export function separatePlayers(world) {
  const f = CONFIG.field;
  for (const p of world.players) {
    p.x = clamp(p.x, f.x + CONFIG.playerRadius, f.x + f.w - CONFIG.playerRadius);
    p.y = clamp(p.y, f.y + CONFIG.playerRadius, f.y + f.h - CONFIG.playerRadius);
  }
  for (let i = 0; i < world.players.length; i++) {
    for (let j = i + 1; j < world.players.length; j++) {
      const a = world.players[i];
      const b = world.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CONFIG.playerRadius * 2 + 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Posisi "rumah" seorang pemain: formasi digeser mengikuti bola (tim menyerang
// maju, tim bertahan mundur) — membuat tim terlihat hidup, bukan patung.
export function homePosition(world, p) {
  const f = CONFIG.field;
  const team = CONFIG.teams[p.team];
  const form = CONFIG.formation[p.index];
  let fx = form.x;
  if (team.attackDir < 0) fx = 1 - fx;
  const ballShift = (world.ball.x - (f.x + f.w / 2)) / f.w; // -0.5..0.5
  const shift = ballShift * 0.16 * team.attackDir;
  const x = f.x + clamp(fx + shift, 0.03, 0.97) * f.w;
  const y = f.y + form.y * f.h + (world.ball.y - (f.y + f.h / 2)) * 0.12;
  return { x, y };
}

// Kiper: berdiri di depan gawang SENDIRI (berlawanan dengan arah serang),
// menggeser mengikuti posisi y bola.
export function keeperPosition(world, p) {
  const f = CONFIG.field;
  const dir = CONFIG.teams[p.team].attackDir;
  const gx = dir > 0 ? f.x + 26 : f.x + f.w - 26;
  const gy = clamp(world.ball.y, f.y + f.h / 2 - CONFIG.keeperRange, f.y + f.h / 2 + CONFIG.keeperRange);
  return { x: gx, y: gy };
}

// Keputusan AI untuk satu pemain yang menguasai bola (dipakai lawan + autopilot).
// Mengembalikan 'pass' | 'shoot' | null (null = terus menggiring).
export function decideWithBall(world, p, rng) {
  const f = CONFIG.field;
  const dir = CONFIG.teams[p.team].attackDir;
  const goalX = dir > 0 ? f.x + f.w : f.x;
  const goalY = f.y + f.h / 2;
  const dGoal = dist(p.x, p.y, goalX, goalY);
  // Lawan terdekat yang menekan.
  let nearestOpp = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    nearestOpp = Math.min(nearestOpp, dist(p.x, p.y, q.x, q.y));
  }
  if (dGoal < CONFIG.aiShootDistance && Math.abs(p.y - goalY) < 190) {
    // 1 dari 4 tembakan AI meleset dari mulut gawang (kena tiang/dinding).
    let aim = (p.y - goalY) / 100 + (rng() - 0.5) * 0.4;
    if (rng() < 0.25) aim = (rng() < 0.5 ? -1 : 1) * (1.12 + rng() * 0.2);
    shootBall(world, p, aim, 0.55 + rng() * 0.45);
    return 'shoot';
  }
  if (nearestOpp < CONFIG.aiPassWhenPressed) {
    const ok = passBall(world, p, goalX - p.x, goalY - p.y + (rng() - 0.5) * 120);
    if (ok) return 'pass';
  }
  return null;
}

// Update AI untuk semua pemain yang TIDAK dikendalikan pemain manusia.
// activeHome: pemain home yang dikendalikan (input) — AI tidak menggerakkannya.
// autopilot: bila true, tim home juga digerakkan AI (untuk screenshot).
export function updateAI(world, dt, activeHome, autopilot) {
  const f = CONFIG.field;
  const carrier = world.players.find((p) => p.hasBall) || null;
  const ballTeam = carrier ? carrier.team : world.ball.lastTouch;

  for (const p of world.players) {
    const isHuman = p.team === 'home' && p === activeHome && !autopilot;
    if (isHuman) continue;
    if (p.role === 'GK') {
      // Kiper yang menangkap bola langsung mendistribusikannya ke depan.
      if (p.hasBall) {
        const dir = CONFIG.teams[p.team].attackDir;
        passBall(world, p, dir * 300, (world.rng() - 0.5) * 200);
        continue;
      }
      const kp = keeperPosition(world, p);
      const b = world.ball;
      const dir = CONFIG.teams[p.team].attackDir;
      const goalX = dir > 0 ? f.x : f.x + f.w; // gawang sendiri yang dijaga
      // Menyelam: bola meluncur cepat ke arah gawangnya -> kejar titik potongnya.
      const incoming = (dir > 0 && b.vx < -150) || (dir < 0 && b.vx > 150);
      if (incoming && Math.abs(b.x - goalX) < 380 && b.z < 40) {
        const t = (goalX - b.x) / b.vx;
        const predY = clamp(b.y + b.vy * t, f.y + f.h / 2 - CONFIG.goalMouth / 2, f.y + f.h / 2 + CONFIG.goalMouth / 2);
        const kx = dir > 0 ? goalX + 24 : goalX - 24;
        moveToward(world, p, kx, predY, CONFIG.sprintSpeed, true, dt);
      } else if (world.ball.z < 10 && dist(world.ball.x, world.ball.y, goalX, f.y + f.h / 2) < 120
        && dist(p.x, p.y, world.ball.x, world.ball.y) < 90) {
        // Kiper menyerbu bola liar yang sangat dekat dengan gawangnya.
        moveToward(world, p, world.ball.x, world.ball.y, CONFIG.walkSpeed * 1.05, false, dt);
      } else {
        moveToward(world, p, kp.x, kp.y, CONFIG.walkSpeed, false, dt);
      }
      continue;
    }
    if (carrier === p) {
      // Menggiring ke gawang lawan.
      const dir = CONFIG.teams[p.team].attackDir;
      const goalX = dir > 0 ? f.x + f.w : f.x;
      const goalY = f.y + f.h / 2;
      const act = decideWithBall(world, p, world.rng);
      if (act) continue;
      // Dribble: maju sambil sedikit menghindar ke sisi yang kosong.
      const side = p.y < f.y + f.h / 2 ? 1 : -1;
      const tx = goalX;
      const ty = clamp(p.y + side * 26, f.y + 40, f.y + f.h - 40);
      const pressed = world.players.some((q) => q.team !== p.team && dist(q.x, q.y, p.x, p.y) < 70);
      moveToward(world, p, tx, ty, CONFIG.walkSpeed, pressed, dt);
      continue;
    }
    if (ballTeam && ballTeam !== p.team) {
      // Bertahan: 2 pemain terdekat mengejar bola (pressing), sisanya ke posisi.
      const pressers = world.players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y));
      if (pressers[0] === p || pressers[1] === p) {
        const lead = 0.22;
        moveToward(world, p, world.ball.x + world.ball.vx * lead, world.ball.y + world.ball.vy * lead, CONFIG.walkSpeed * 1.08, true, dt);
        continue;
      }
      const hp = homePosition(world, p);
      moveToward(world, p, hp.x, hp.y, CONFIG.walkSpeed * 0.85, false, dt);
      continue;
    }
    // Menyerang tanpa bola: buka ruang — geser ke depan, menjauh dari pembawa bola.
    const hp = homePosition(world, p);
    const dir = CONFIG.teams[p.team].attackDir;
    const spreadX = hp.x + dir * 70;
    const spreadY = clamp(hp.y + (p.index % 2 === 0 ? -46 : 46), f.y + 40, f.y + f.h - 40);
    moveToward(world, p, spreadX, spreadY, CONFIG.walkSpeed * 0.9, false, dt);
  }
}
