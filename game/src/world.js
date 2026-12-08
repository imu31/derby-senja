// World Derby Senja: state match, fisika bola, gol, jam, dan fase permainan.
// Fase: 'title' -> 'kickoff' -> 'play' -> 'goal' -> 'play' ... -> 'fulltime'.
// Semua step deterministik: step(dt) dengan dt tetap 1/60.
import { CONFIG } from './config.js';
import { createRng, clamp, dist } from './random.js';

export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export function createWorld(seed) {
  const rng = createRng(seed);
  const f = CONFIG.field;
  const world = {
    rng,
    seed,
    phase: PHASES.TITLE,
    phaseT: 0, // detik dalam fase ini
    clock: CONFIG.matchSeconds, // detik tersisa
    score: { home: 0, away: 0 },
    goalBy: null, // 'home' | 'away' saat fase GOAL
    goalText: '',
    winner: null, // 'home' | 'away' | 'draw' saat FULLTIME
    kickoffTeam: 'home',
    time: 0, // detik total sejak match dimulai
    steps: 0,
    ball: {
      x: f.x + f.w / 2, y: f.y + f.h / 2,
      vx: 0, vy: 0, z: 0, vz: 0,
      lastTouch: null, // 'home' | 'away'
      kickCooldown: 0,
    },
    players: [],
    crowdExcite: 0, // 0..1, naik saat gol, penonton melompat
    crowd: [],
    events: [], // string event untuk suara / log, dikosongkan tiap step
  };

  // Penonton di sekeliling lapangan (posisi tetap per seed).
  const crowdColors = ['#e8b64c', '#e4572e', '#f5f0e6', '#4cc9f0', '#ff70a6'];
  for (let i = 0; i < 260; i++) {
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) { x = 14 + rng() * (CONFIG.canvasWidth - 28); y = 12 + rng() * 34; }
    else if (side === 1) { x = 14 + rng() * (CONFIG.canvasWidth - 28); y = CONFIG.canvasHeight - 46 + rng() * 34; }
    else if (side === 2) { x = 12 + rng() * 34; y = 60 + rng() * (CONFIG.canvasHeight - 120); }
    else { x = CONFIG.canvasWidth - 46 + rng() * 34; y = 60 + rng() * (CONFIG.canvasHeight - 120); }
    world.crowd.push({
      x, y,
      color: crowdColors[Math.floor(rng() * crowdColors.length)],
      phase: rng() * Math.PI * 2,
      speed: 2 + rng() * 3,
    });
  }
  return world;
}

// Tempatkan pemain di formasi kickoff. Tim yang kickoff menaruh 1 penyerang di tengah.
export function placeKickoff(world, kickingTeam) {
  const f = CONFIG.field;
  for (const p of world.players) {
    const team = CONFIG.teams[p.team];
    const form = CONFIG.formation[p.index];
    let fx = form.x;
    if (team.attackDir < 0) fx = 1 - fx;
    p.x = f.x + fx * f.w;
    p.y = f.y + form.y * f.h;
    // Penyerang tim kickoff berdiri di samping bola.
    if (p.team === kickingTeam && p.index === 3) {
      p.x = f.x + f.w / 2 - team.attackDir * 22;
      p.y = f.y + f.h / 2;
    }
    p.vx = 0;
    p.vy = 0;
    p.stamina = CONFIG.staminaMax;
    p.hasBall = false;
  }
  world.ball.x = f.x + f.w / 2;
  world.ball.y = f.y + f.h / 2;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.lastTouch = null;
  world.ball.kickCooldown = 0;
}

export function startMatch(world) {
  world.score.home = 0;
  world.score.away = 0;
  world.clock = CONFIG.matchSeconds;
  world.time = 0;
  world.winner = null;
  world.kickoffTeam = 'home';
  placeKickoff(world, 'home');
  world.phase = PHASES.KICKOFF;
  world.phaseT = 0;
}

export function ballCarrier(world) {
  for (const p of world.players) {
    if (p.hasBall) return p;
  }
  return null;
}

// Pemain terdekat dari bola di satu tim.
export function nearestToBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (team && p.team !== team) continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Tendang bola dari pemain p ke arah (dx, dy) ternormalisasi.
export function kickBall(world, p, dx, dy, speed, lift) {
  const b = world.ball;
  const len = Math.hypot(dx, dy) || 1;
  b.vx = (dx / len) * speed;
  b.vy = (dy / len) * speed;
  b.vz = lift;
  b.lastTouch = p.team;
  b.kickCooldown = CONFIG.kickCooldown;
  p.hasBall = false;
  world.events.push('kick');
}

// Umpan ke rekan setim: pilih rekan yang paling searah dengan (dx, dy).
export function passBall(world, p, dx, dy) {
  let best = null;
  let bestScore = -Infinity;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;
  for (const q of world.players) {
    if (q.team !== p.team || q === p) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 30) continue;
    const ax = (q.x - p.x) / d;
    const ay = (q.y - p.y) / d;
    const align = ax * nx + ay * ny; // 1 = persis searah
    const score = align * 2 - d / 900;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  if (!best) return false;
  // Umpan mengarah ke posisi rekan sedikit di depan gerakannya.
  const tx = best.x + best.vx * 0.25;
  const ty = best.y + best.vy * 0.25;
  const d = dist(world.ball.x, world.ball.y, tx, ty);
  const speed = clamp(CONFIG.passSpeed * (0.7 + d / 700), 300, 560);
  kickBall(world, p, tx - world.ball.x, ty - world.ball.y, speed, CONFIG.passLift);
  return true;
}

// Tembakan ke gawang lawan: arah ke tengah gawang + sedikit searah input y.
// aimY adalah faktor -1..1 di dalam mulut gawang; di luar itu (±1.35) = meleset.
export function shootBall(world, p, aimY, power) {
  const f = CONFIG.field;
  const dir = CONFIG.teams[p.team].attackDir;
  const goalX = dir > 0 ? f.x + f.w : f.x;
  const goalY = f.y + f.h / 2 + clamp(aimY, -1.35, 1.35) * (CONFIG.goalMouth / 2 - 14);
  const speed = CONFIG.shootSpeedMin + (CONFIG.shootSpeedMax - CONFIG.shootSpeedMin) * clamp(power, 0, 1);
  const lift = CONFIG.shootLiftMin + (CONFIG.shootLiftMax - CONFIG.shootLiftMin) * clamp(power, 0, 1);
  kickBall(world, p, goalX - world.ball.x, goalY - world.ball.y, speed, lift);
  world.events.push('shoot');
}

// Satu langkah simulasi dengan dt tetap. Mengembalikan event penting fase.
export function stepWorld(world, dt) {
  world.steps += 1;
  // CATATAN: events TIDAK dikosongkan di sini — pemanggil mengosongkannya di awal
  // tiap tick (sebelum input/AI), agar event tendangan/tembakan dari AI tidak hilang.
  const f = CONFIG.field;
  const b = world.ball;
  world.phaseT += dt;
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);

  if (world.phase === PHASES.KICKOFF) {
    if (world.phaseT >= CONFIG.kickoffSeconds) {
      world.phase = PHASES.PLAY;
      world.phaseT = 0;
    }
    return;
  }
  if (world.phase === PHASES.GOAL) {
    // Bola meluncur masuk ke jaring, penonton merayakan.
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.9;
    b.vy *= 0.9;
    if (world.phaseT >= CONFIG.goalCelebrationSeconds) {
      world.kickoffTeam = world.goalBy === 'home' ? 'away' : 'home';
      placeKickoff(world, world.kickoffTeam);
      world.phase = PHASES.KICKOFF;
      world.phaseT = 0;
      world.goalBy = null;
    }
    return;
  }
  if (world.phase !== PHASES.PLAY) return;

  // --- Jam match ---
  world.time += dt;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = PHASES.FULLTIME;
    world.phaseT = 0;
    world.winner = world.score.home > world.score.away ? 'home'
      : world.score.away > world.score.home ? 'away' : 'draw';
    world.events.push('whistle');
    return;
  }

  // --- Fisika bola ---
  b.kickCooldown = Math.max(0, b.kickCooldown - dt);
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const damp = Math.exp(-CONFIG.ballFriction * dt * 2.2);
  b.vx *= damp;
  b.vy *= damp;
  if (Math.hypot(b.vx, b.vy) < CONFIG.ballStopSpeed) { b.vx = 0; b.vy = 0; }
  // Ketinggian: naik lalu jatuh oleh gravitasi.
  b.z += b.vz * dt;
  b.vz -= CONFIG.gravity * dt;
  if (b.z <= 0) { b.z = 0; if (b.vz < 0) b.vz = 0; }

  // --- Dinding lapangan: memantul, kecuali mulut gawang ---
  const inMouth = b.y > f.y + f.h / 2 - CONFIG.goalMouth / 2 && b.y < f.y + f.h / 2 + CONFIG.goalMouth / 2;
  if (b.y - CONFIG.ballRadius < f.y) { b.y = f.y + CONFIG.ballRadius; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y + CONFIG.ballRadius > f.y + f.h) { b.y = f.y + f.h - CONFIG.ballRadius; b.vy = -Math.abs(b.vy) * 0.55; }
  if (b.x - CONFIG.ballRadius < f.x) {
    if (inMouth && b.z < CONFIG.crossbarZ) {
      // diteruskan ke checkGoal di bawah
    } else {
      b.x = f.x + CONFIG.ballRadius;
      b.vx = Math.abs(b.vx) * 0.55;
    }
  }
  if (b.x + CONFIG.ballRadius > f.x + f.w) {
    if (inMouth && b.z < CONFIG.crossbarZ) {
      // diteruskan ke checkGoal di bawah
    } else {
      b.x = f.x + f.w - CONFIG.ballRadius;
      b.vx = -Math.abs(b.vx) * 0.55;
    }
  }

  // --- Gol? ---
  // Bola melewati garis gawang kiri = gol untuk tim yang menyerang ke kiri (away).
  // Bola melewati garis kanan = gol untuk tim yang menyerang ke kanan (home).
  if (inMouth && b.z < CONFIG.crossbarZ) {
    if (b.x - CONFIG.ballRadius <= f.x) {
      onGoal(world, 'away');
      return;
    }
    if (b.x + CONFIG.ballRadius >= f.x + f.w) {
      onGoal(world, 'home');
      return;
    }
  }

  // --- Pemain menggiring / merebut bola ---
  // Kiper menjangkau bola sampai z 52 (melompat); pemain lain hanya bola rendah.
  for (const p of world.players) {
    p.hasBall = false;
  }
  if (b.kickCooldown <= 0) {
    const byDistance = [...world.players].sort(
      (a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y),
    );
    for (const candidate of byDistance) {
      const reach = candidate.role === 'GK' ? 52 : 16;
      if (b.z >= reach) continue;
      if (dist(candidate.x, candidate.y, b.x, b.y) >= CONFIG.dribbleDistance) break;
      candidate.hasBall = true;
      // Bola menempel di depan pemain, mengikuti gerakannya.
      const pv = Math.hypot(candidate.vx, candidate.vy);
      if (pv > 20) {
        b.vx = candidate.vx * 0.92;
        b.vy = candidate.vy * 0.92;
      } else {
        b.vx *= 0.86;
        b.vy *= 0.86;
      }
      b.lastTouch = candidate.team;
      break;
    }
  }
}

function onGoal(world, team) {
  world.score[team] += 1;
  world.goalBy = team;
  world.goalText = team === 'home' ? 'GOOOL! GARUDA MERAH!' : 'GOOOL! ELANG BIRU!';
  world.phase = PHASES.GOAL;
  world.phaseT = 0;
  world.crowdExcite = 1;
  world.events.push('goal');
}

// Format jam "M:SS".
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
