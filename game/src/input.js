// Input keyboard + mouse untuk Derby Senja.
// WASD/panah = gerak, Space = umpan (ketuk) / tembak (tahan),
// Shift = sprint, klik = ganti pemain aktif / arah umpan.
// Enter = mulai, R = main lagi.
export function createInput(canvas) {
  const keys = new Set();
  let spaceDownAt = -1; // waktu (performance.now) Space ditekan, -1 = lepas
  let spaceTap = false; // ketukan Space yang belum dibaca
  let spaceHoldMs = 0; // durasi tahan terakhir saat dilepas
  let enterPressed = false;
  let restartPressed = false;
  let click = null; // {x, y} klik mouse terakhir yang belum dibaca (koordinat canvas)

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function onKeyDown(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && spaceDownAt < 0) spaceDownAt = performance.now();
      return;
    }
    if (e.code === 'Enter') { enterPressed = true; return; }
    if (e.code === 'KeyR') { restartPressed = true; return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.add('sprint'); return; }
    const dir = KEYMAP[e.code];
    if (dir) {
      keys.add(dir);
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space') {
      if (spaceDownAt >= 0) {
        spaceHoldMs = performance.now() - spaceDownAt;
        spaceTap = true;
        spaceDownAt = -1;
      }
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.delete('sprint'); return; }
    const dir = KEYMAP[e.code];
    if (dir) keys.delete(dir);
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    click = { x, y };
  }

  function onBlur() {
    keys.clear();
    spaceDownAt = -1;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    // Arah gerak -1..1 per sumbu, dinormalisasi.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.sqrt(2);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    sprinting() {
      return keys.has('sprint');
    },
    // true bila Space sedang ditahan sekarang.
    spaceHeld() {
      return spaceDownAt >= 0;
    },
    // Durasi tahan Space saat ini (ms); 0 bila tidak ditahan.
    spaceHeldMs() {
      return spaceDownAt >= 0 ? performance.now() - spaceDownAt : 0;
    },
    // Ambil ketukan Space yang sudah dilepas: {holdMs} atau null.
    takeSpaceTap() {
      if (!spaceTap) return null;
      spaceTap = false;
      const holdMs = spaceHoldMs;
      spaceHoldMs = 0;
      return { holdMs };
    },
    takeEnter() {
      const v = enterPressed;
      enterPressed = false;
      return v;
    },
    takeRestart() {
      const v = restartPressed;
      restartPressed = false;
      return v;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
