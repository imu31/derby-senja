// Derby Senja — semua angka dan warna game di satu tempat.
// Lapangan top-down 1280x720, 5 lawan 5, match 2 menit.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,

  // Lapangan (dalam koordinat canvas).
  field: { x: 90, y: 70, w: 1100, h: 580 },
  goalMouth: 150, // tinggi mulut gawang (px), di tengah sisi kiri/kanan
  goalDepth: 26, // kedalaman gambar jaring gawang
  crossbarZ: 46, // bola di atas tinggi ini saat melewati garis = di atas mistar

  matchSeconds: 120,
  goalCelebrationSeconds: 2.2,
  kickoffSeconds: 1.0,

  // Pemain.
  playerRadius: 13,
  walkSpeed: 168,
  sprintSpeed: 252,
  accel: 1500, // px/s^2 menuju kecepatan target
  staminaMax: 100,
  staminaDrain: 34, // per detik saat sprint
  staminaRegenWalk: 16,
  staminaRegenIdle: 30,
  staminaMinSprint: 12, // di bawah ini tidak bisa sprint

  // Bola.
  ballRadius: 8,
  ballFriction: 0.32, // laju kehilangan kecepatan per detik (eksponensial)
  ballStopSpeed: 6,
  passSpeed: 430,
  passLift: 55, // bola umpan sedikit terangkat
  shootSpeedMin: 620,
  shootSpeedMax: 790,
  shootLiftMin: 120,
  shootLiftMax: 230,
  gravity: 520, // px/s^2 untuk ketinggian bola (z)
  kickCooldown: 0.16,
  dribbleDistance: 26, // pemain "menguasai" bola dalam jarak ini

  // AI.
  aiPressDistance: 300, // lawan mulai pressing dalam jarak ini dari bola
  aiShootDistance: 215, // AI menembak bila sedekat ini dari gawang lawan
  aiPassWhenPressed: 34, // lawan sedekat ini -> AI mengumpan
  keeperRange: 46, // kiper tidak jauh dari garis gawangnya

  teams: {
    home: {
      name: 'GARUDA MERAH',
      short: 'GARUDA',
      shirt: '#d92626',
      shirtDark: '#8f1414',
      shorts: '#ffffff',
      socks: '#d92626',
      attackDir: 1, // menyerang ke kanan (+x)
    },
    away: {
      name: 'ELANG BIRU',
      short: 'ELANG',
      shirt: '#2456d8',
      shirtDark: '#14337f',
      shorts: '#0d1f4d',
      socks: '#2456d8',
      attackDir: -1, // menyerang ke kiri (-x)
    },
  },

  // Formasi 5v5: [x, y] dalam 0..1 relatif terhadap lapangan,
  // dari sudut pandang tim yang menyerang ke kanan.
  formation: [
    { role: 'GK', x: 0.04, y: 0.5 },
    { role: 'DF', x: 0.26, y: 0.24 },
    { role: 'DF', x: 0.26, y: 0.76 },
    { role: 'FW', x: 0.55, y: 0.32 },
    { role: 'FW', x: 0.55, y: 0.68 },
  ],

  colors: {
    grassA: '#3f9e4d',
    grassB: '#379144',
    grassDark: '#2c7a37',
    line: 'rgba(255,255,255,0.92)',
    stand: '#1d2b1f',
    crowdA: '#e8b64c',
    crowdB: '#e4572e',
    crowdC: '#f5f0e6',
    crowdD: '#4cc9f0',
    hud: 'rgba(10, 18, 12, 0.82)',
    hudText: '#ffffff',
    accent: '#ffb703',
    ball: '#ffffff',
    ballSeam: '#1d3557',
  },
};
