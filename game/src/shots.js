// Staging screenshot Derby Senja — pola starter kit.
// ?shot=start|play|end&seed=N + window.__shotReady.
// Tiap scene dimainkan maju dari world baru dengan autopilot untuk jumlah
// step tetap (dt = 1/60, RNG seeded) — seed sama = frame sama.
import { createWorld, placeKickoff, startMatch, stepWorld, PHASES } from './world.js';
import { createTeams, updateAI } from './teams.js';
import { drawWorld } from './render.js';

const DT = 1 / 60;

function simStep(world) {
  world.events = [];
  if (world.phase === PHASES.PLAY) updateAI(world, DT, null, true);
  stepWorld(world, DT);
}

// start: title + lapangan penuh + kedua tim berbaris di formasi kickoff.
function stageStart(world) {
  placeKickoff(world, 'home');
  world.phase = PHASES.TITLE;
  world.phaseT = 0;
  world.time = 1.3; // penonton sedikit bergoyang, teks berkedip di tengah fase
}

// play: mainkan autopilot sampai gol pertama, lalu bekukan 10 step setelah
// tembakan berikutnya — bola di udara, scoreboard sudah 1-0 (atau 0-1).
// Gol kini jarang (2-4 per match), jadi tunggu sampai step 5500 sebelum fallback.
function stagePlay(world) {
  startMatch(world);
  let goalSeen = false;
  let freezeIn = -1;
  for (let i = 0; i < 7200; i++) {
    simStep(world);
    if (world.events.includes('goal')) goalSeen = true;
    if (goalSeen && world.phase === PHASES.PLAY && world.events.includes('shoot') && freezeIn < 0) {
      freezeIn = 10;
    }
    if (freezeIn > 0) {
      freezeIn -= 1;
      if (freezeIn === 0) return;
    }
    // Fallback: tanpa gol sampai step 5500, bekukan 10 step setelah tembakan pertama.
    if (!goalSeen && i > 5500 && world.events.includes('shoot') && freezeIn < 0) {
      freezeIn = 10;
    }
  }
}

// end: mainkan satu match penuh sampai peluit akhir.
function stageEnd(world) {
  startMatch(world);
  for (let i = 0; i < 15000; i++) {
    simStep(world);
    if (world.phase === PHASES.FULLTIME) return;
  }
}

// Dipanggil main.js bila URL membawa ?shot=. Mengembalikan true bila shot distage.
export function stageShot(ctx, canvas) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || '1') || 1;
  const world = createWorld(seed);
  createTeams(world);
  if (shot === 'start') stageStart(world);
  else if (shot === 'play') stagePlay(world);
  else if (shot === 'end') stageEnd(world);
  else return false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, world);
  window.__shotReady = true;
  return true;
}
