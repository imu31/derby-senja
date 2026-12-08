// Derby Senja — loop utama: input pemain, AI, fisika, render, suara.
// Bila URL membawa ?shot=..., staging screenshot yang jalan (shots.js),
// bukan game interaktif.
import { CONFIG } from './config.js';
import { createWorld, startMatch, placeKickoff, stepWorld, ballCarrier, passBall, shootBall, PHASES } from './world.js';
import { createTeams, refreshActive, moveToward, separatePlayers, updateAI } from './teams.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

// Mode staging screenshot: render satu frame deterministik lalu berhenti.
if (stageShot(ctx, canvas)) {
  // Selesai — window.__shotReady sudah true.
} else {
  startGame();
}

function startGame() {
  const seed = (Date.now() % 2147483647) || 1;
  const world = createWorld(seed);
  createTeams(world);
  placeKickoff(world, 'home');
  world.phase = PHASES.TITLE;
  const input = createInput(canvas);
  const audio = createAudio();
  let lockedPlayer = null; // pemain yang dipilih lewat klik (null = otomatis)

  // Klik: pilih rekan setim (ganti pemain aktif) atau umpan ke arah klik.
  function handleClick(c) {
    if (world.phase === PHASES.TITLE) {
      startMatch(world);
      audio.unlock();
      return;
    }
    if (world.phase === PHASES.FULLTIME) return;
    // Cari pemain home yang diklik (dalam radius 26).
    let clicked = null;
    let bestD = 26;
    for (const p of world.players) {
      if (p.team !== 'home') continue;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bestD) { bestD = d; clicked = p; }
    }
    if (clicked) {
      lockedPlayer = clicked;
      return;
    }
    // Klik lapangan saat menguasai bola = umpan ke arah itu.
    const carrier = ballCarrier(world);
    if (carrier && carrier.team === 'home') {
      passBall(world, carrier, c.x - world.ball.x, c.y - world.ball.y);
      audio.kick();
    }
  }

  const DT = 1 / 60;
  let acc = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    while (acc >= DT) {
      acc -= DT;
      tick(DT);
    }
    // Animasi (goyang penonton, teks berkedip) tetap jalan di luar fase PLAY.
    if (world.phase !== PHASES.PLAY) world.time += DT;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawWorld(ctx, world);
  }

  function tick(dt) {
    world.events = []; // kosongkan event tick lalu sebelum input/AI/step
    // --- Input global ---
    if (input.takeEnter() && world.phase === PHASES.TITLE) {
      startMatch(world);
      audio.unlock();
    }
    if (input.takeRestart() && world.phase === PHASES.FULLTIME) {
      startMatch(world);
      audio.unlock();
    }
    const click = input.takeClick();
    if (click) handleClick(click);

    if (world.phase === PHASES.PLAY) {
      // Bila pemain yang dikunci jauh dari bola, kembalikan ke otomatis.
      if (lockedPlayer && Math.hypot(lockedPlayer.x - world.ball.x, lockedPlayer.y - world.ball.y) > 420) {
        lockedPlayer = null;
      }
      const active = refreshActive(world, lockedPlayer);
      // --- Gerakkan pemain aktif ---
      if (active) {
        const mv = input.moveVector();
        const sprint = input.sprinting();
        if (mv.x !== 0 || mv.y !== 0) {
          moveToward(world, active, active.x + mv.x * 60, active.y + mv.y * 60, CONFIG.walkSpeed, sprint, dt);
        } else {
          // Diam: deselerasi + stamina pulih.
          active.vx *= 0.8;
          active.vy *= 0.8;
          active.stamina = Math.min(CONFIG.staminaMax, active.stamina + CONFIG.staminaRegenIdle * dt);
        }
        // --- Space: umpan (ketuk) / tembak (tahan) ---
        const tap = input.takeSpaceTap();
        if (tap && active.hasBall) {
          if (tap.holdMs >= 300) {
            shootBall(world, active, mv.y, 0.35 + Math.min(0.65, tap.holdMs / 900));
            audio.shoot();
          } else {
            const dir = mv.x !== 0 || mv.y !== 0 ? mv : { x: active.faceX, y: active.faceY };
            if (passBall(world, active, dir.x, dir.y)) audio.kick();
          }
        }
      }
      // --- AI untuk semua pemain lain ---
      updateAI(world, dt, active, false);
      // --- Fisika + gol + jam ---
      stepWorld(world, dt);
      separatePlayers(world);
      // --- Suara dari event dunia ---
      for (const ev of world.events) {
        if (ev === 'goal') audio.goal();
        else if (ev === 'whistle') audio.whistle();
        else if (ev === 'shoot') audio.shoot();
        else if (ev === 'kick') audio.kick();
      }
    } else if (world.phase === PHASES.GOAL || world.phase === PHASES.KICKOFF) {
      stepWorld(world, dt);
    }
  }

  requestAnimationFrame(frame);
}

// Suara WebAudio sederhana (beep) — tanpa file audio eksternal.
function createAudio() {
  let ac = null;
  function ensure() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function beep(freq, dur, type, vol, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    kick() { beep(150, 0.09, 'triangle', 0.25); },
    shoot() { beep(220, 0.12, 'sawtooth', 0.12); beep(110, 0.14, 'triangle', 0.2, 0.02); },
    goal() {
      // Peluit + sorak: dua peluit panjang.
      beep(2350, 0.35, 'square', 0.08);
      beep(2350, 0.5, 'square', 0.08, 0.4);
      beep(660, 0.18, 'sine', 0.15, 0.05);
      beep(880, 0.22, 'sine', 0.15, 0.25);
    },
    whistle() {
      beep(2350, 0.3, 'square', 0.08);
      beep(2350, 0.3, 'square', 0.08, 0.35);
      beep(2350, 0.6, 'square', 0.08, 0.7);
    },
  };
}
