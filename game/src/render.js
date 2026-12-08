// Render Derby Senja: lapangan, penonton, pemain, bola, HUD, dan layar fase.
// Semua digambar dengan canvas 2D — tanpa gambar, font, atau aset eksternal.
import { CONFIG } from './config.js';
import { formatClock, PHASES } from './world.js';

export function drawWorld(ctx, world) {
  const f = CONFIG.field;
  drawStands(ctx, world);
  drawField(ctx, world);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawHud(ctx, world);
  if (world.phase === PHASES.TITLE) drawTitle(ctx, world);
  else if (world.phase === PHASES.GOAL) drawGoalBanner(ctx, world);
  else if (world.phase === PHASES.FULLTIME) drawFullTime(ctx, world);
  else if (world.phase === PHASES.KICKOFF) drawKickoff(ctx, world);
}

function drawStands(ctx, world) {
  const c = CONFIG.colors;
  ctx.fillStyle = c.stand;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  // Penonton: titik-titik warna-warni yang melompat saat gol.
  for (const fan of world.crowd) {
    const jump = world.crowdExcite > 0
      ? Math.abs(Math.sin(world.time * fan.speed + fan.phase)) * 10 * world.crowdExcite
      : Math.sin(world.time * fan.speed + fan.phase) * 0.6;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Papan iklan di pinggir lapangan.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ads = ['DERBY SENJA', 'GARUDA MERAH', 'ELANG BIRU', 'SEPAK BOLA SENJA'];
  ads.forEach((t, i) => {
    const x = 200 + i * 300;
    ctx.fillStyle = i % 2 === 0 ? '#ffb703' : '#ffffff';
    ctx.fillText(t, x, 58);
  });
}

function drawField(ctx, world) {
  const f = CONFIG.field;
  const c = CONFIG.colors;
  // Rumput belang.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? c.grassA : c.grassB;
    ctx.fillRect(f.x + (i * f.w) / stripes, f.y, f.w / stripes + 1, f.h);
  }
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 3;
  // Garis luar.
  ctx.strokeRect(f.x, f.y, f.w, f.h);
  // Garis tengah + lingkaran tengah.
  ctx.beginPath();
  ctx.moveTo(f.x + f.w / 2, f.y);
  ctx.lineTo(f.x + f.w / 2, f.y + f.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(f.x + f.w / 2, f.y + f.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = c.line;
  ctx.beginPath();
  ctx.arc(f.x + f.w / 2, f.y + f.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Kotak penalti + kotak gawang, kiri dan kanan.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? f.x : f.x + f.w - 168;
    ctx.strokeRect(x0, f.y + 118, 168, f.h - 236);
    const gx0 = side === 0 ? f.x : f.x + f.w - 62;
    ctx.strokeRect(gx0, f.y + 196, 62, f.h - 392);
    // Titik penalti.
    ctx.beginPath();
    ctx.arc(side === 0 ? f.x + 118 : f.x + f.w - 118, f.y + f.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Busur penalti (setengah lingkaran kecil di luar kotak).
  for (const side of [0, 1]) {
    const cx = side === 0 ? f.x + 168 : f.x + f.w - 168;
    ctx.beginPath();
    ctx.arc(cx, f.y + f.h / 2, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const f = CONFIG.field;
  const c = CONFIG.colors;
  const gy = f.y + f.h / 2 - CONFIG.goalMouth / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? f.x - CONFIG.goalDepth : f.x + f.w;
    // Jaring: kotak putih bergaris.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(x0, gy, CONFIG.goalDepth, CONFIG.goalMouth);
    ctx.strokeStyle = '#9db3c8';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (i * CONFIG.goalDepth) / 4, gy);
      ctx.lineTo(x0 + (i * CONFIG.goalDepth) / 4, gy + CONFIG.goalMouth);
      ctx.stroke();
    }
    for (let j = 1; j < 6; j++) {
      ctx.beginPath();
      ctx.moveTo(x0, gy + (j * CONFIG.goalMouth) / 6);
      ctx.lineTo(x0 + CONFIG.goalDepth, gy + (j * CONFIG.goalMouth) / 6);
      ctx.stroke();
    }
    // Tiang gawang.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(side === 0 ? f.x - 3 : f.x + f.w - 3, gy - 4, 6, 8);
    ctx.fillRect(side === 0 ? f.x - 3 : f.x + f.w - 3, gy + CONFIG.goalMouth - 4, 6, 8);
  }
}

function drawPlayers(ctx, world) {
  const c = CONFIG.colors;
  // Bayangan dulu, lalu pemain — kiper digambar terakhir agar di depan.
  const sorted = [...world.players].sort((a, b) => (a.role === 'GK' ? 1 : 0) - (b.role === 'GK' ? 1 : 0));
  for (const p of sorted) {
    const team = CONFIG.teams[p.team];
    // Bayangan.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, CONFIG.playerRadius, CONFIG.playerRadius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cincin pemain aktif.
    if (p.active) {
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CONFIG.playerRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
      // Bar stamina di bawah pemain aktif.
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, p.y + CONFIG.playerRadius + 8, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC66' : '#ff5d5d';
      ctx.fillRect(p.x - w / 2, p.y + CONFIG.playerRadius + 8, w * (p.stamina / CONFIG.staminaMax), 5);
    }
    // Badan (lingkaran jersey) + nomor.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CONFIG.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Arah hadap: segitiga kecil di tepi lingkaran.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 9, p.y + p.faceY * 9, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Tanda kiper: sarung tangan kuning.
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      ctx.arc(p.x - 8, p.y - 8, 3, 0, Math.PI * 2);
      ctx.arc(p.x + 8, p.y - 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Bayangan di tanah (mengecil saat bola naik).
  const shrink = Math.max(0.45, 1 - b.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 3, CONFIG.ballRadius * shrink, CONFIG.ballRadius * 0.55 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bola: putih dengan jahitan gelap + halo tipis agar terbaca di rumput
  // maupun di depan jaring putih, digambar setinggi z.
  const by = b.y - b.z;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.arc(b.x, by, CONFIG.ballRadius + 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CONFIG.colors.ball;
  ctx.beginPath();
  ctx.arc(b.x, by, CONFIG.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CONFIG.colors.ballSeam;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CONFIG.colors.ballSeam;
  ctx.beginPath();
  ctx.arc(b.x - 2, by - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x + 2.5, by + 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world) {
  const c = CONFIG.colors;
  const cx = CONFIG.canvasWidth / 2;
  // Papan skor di atas tengah.
  ctx.fillStyle = c.hud;
  roundRect(ctx, cx - 250, 6, 500, 44, 8);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Nama tim putih dengan outline gelap tebal + chip warna tim — sebelumnya
  // merah/biru gelap di atas bar hitam nyaris tak terbaca saat diperkecil.
  drawTeamName(ctx, 'GARUDA', cx - 168, 29, CONFIG.teams.home.shirt);
  drawTeamName(ctx, 'ELANG', cx + 168, 29, CONFIG.teams.away.shirt);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${world.score.home}  -  ${world.score.away}`, cx, 29);
  // Jam di kanan papan skor.
  ctx.fillStyle = c.accent;
  ctx.font = 'bold 20px system-ui, monospace';
  ctx.fillText(formatClock(world.clock), cx + 222, 29);
  // Bar petunjuk bawah: pil gelap + padding kiri — sebelumnya teks menempel
  // di tepi kiri dan tampak terpotong.
  const hint = 'WASD gerak · Space umpan / tahan = tembak · Shift sprint · Klik ganti pemain';
  ctx.font = '13px system-ui, sans-serif';
  const hintW = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(10, 18, 12, 0.72)';
  roundRect(ctx, 14, CONFIG.canvasHeight - 27, hintW + 20, 24, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.textAlign = 'left';
  ctx.fillText(hint, 24, CONFIG.canvasHeight - 14);
  ctx.textAlign = 'right';
  ctx.fillText(world.phase === PHASES.PLAY ? 'DERBY SENJA' : '', CONFIG.canvasWidth - 14, CONFIG.canvasHeight - 14);
}

// Nama tim di scoreboard: putih terang dengan outline gelap tebal (terbaca
// saat diperkecil ke 768x480) + chip warna tim di kiri nama.
function drawTeamName(ctx, text, x, y, color) {
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = color;
  roundRect(ctx, x - tw / 2 - 28, y - 11, 18, 22, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 16, 10, ${alpha})`;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
}

function drawTitle(ctx, world) {
  overlay(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('DERBY SENJA', CONFIG.canvasWidth / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('GARUDA MERAH  vs  ELANG BIRU', CONFIG.canvasWidth / 2, 272);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('5 lawan 5 · 2 menit · gol terbanyak menang', CONFIG.canvasWidth / 2, 318);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('WASD / panah: gerak   ·   Space: umpan (ketuk) / tembak (tahan)   ·   Shift: sprint', CONFIG.canvasWidth / 2, 372);
  ctx.fillText('Klik pemain: ganti pemain aktif   ·   Klik lapangan: umpan ke arah itu', CONFIG.canvasWidth / 2, 400);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4 + 2);
  ctx.globalAlpha = blink;
  ctx.fillText('Tekan ENTER atau klik untuk mulai', CONFIG.canvasWidth / 2, 470);
  ctx.globalAlpha = 1;
  // Bola besar di bawah teks — bola asli di tengah lapangan tertutup teks
  // kontrol di cover, jadi bola dekoratif ini yang membuatnya jelas terlihat.
  drawBigBall(ctx, CONFIG.canvasWidth / 2, 566, 26);
}

// Bola dekoratif besar untuk layar title: putih dengan jahitan gelap + halo.
function drawBigBall(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.arc(x, y, r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(x - 8, y - 8, 5, 0, Math.PI * 2);
  ctx.arc(x + 9, y + 7, 5, 0, Math.PI * 2);
  ctx.arc(x + 2, y - 11, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawKickoff(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('KICK-OFF!', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 - 40);
}

function drawGoalBanner(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, CONFIG.canvasHeight / 2 - 70, CONFIG.canvasWidth, 130);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('GOOOL!', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 - 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(world.goalText, CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 + 42);
}

function drawFullTime(ctx, world) {
  overlay(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', CONFIG.canvasWidth / 2, 190);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffb703';
  ctx.fillText(`${world.score.home}  -  ${world.score.away}`, CONFIG.canvasWidth / 2, 280);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const msg = world.winner === 'home' ? 'GARUDA MERAH MENANG!'
    : world.winner === 'away' ? 'ELANG BIRU MENANG!' : 'SERI! Sama kuat!';
  ctx.fillText(msg, CONFIG.canvasWidth / 2, 350);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('GARUDA MERAH vs ELANG BIRU · Derby Senja', CONFIG.canvasWidth / 2, 396);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 24px system-ui, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Tekan R untuk main lagi', CONFIG.canvasWidth / 2, 460);
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
