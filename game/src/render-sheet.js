// Drawing the sheet from above: pebbled ice, the house rings, line markings,
// granite stones with coloured handles, the two sweepers and the bright
// brush trail they leave on the ice, and the ghost line that previews a shot.
import { SHEET, STONE_RADIUS, TEAMS, clamp } from './sheet-geometry.js';

let iceCanvas = null;

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function buildIceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.right - SHEET.left;
  canvas.height = SHEET.bottom - SHEET.top;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#dceef7');
  gradient.addColorStop(0.5, '#eef7fb');
  gradient.addColorStop(1, '#d7e9f3');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Pebble: thousands of tiny frozen droplets catching the light.
  const rand = seededRandom(20261228);
  for (let i = 0; i < 5200; i++) {
    const x = rand() * canvas.width;
    const y = rand() * canvas.height;
    const r = 0.6 + rand() * 1.7;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,215,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint skate and slider scuffs running the length of the sheet.
  ctx.strokeStyle = 'rgba(170,205,228,0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const x = rand() * canvas.width;
    const y = rand() * canvas.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 26, y + 40 + rand() * 130);
    ctx.stroke();
  }
  return canvas;
}

export function makeCamera() {
  return { zoom: 1, focusX: SHEET.centerX, focusY: 360 };
}

function project(camera, x, y) {
  return {
    x: SHEET.centerX + (x - camera.focusX) * camera.zoom,
    y: 360 + (y - camera.focusY) * camera.zoom,
  };
}

function drawHouse(ctx, camera) {
  const c = project(camera, SHEET.houseX, SHEET.houseY);
  const z = camera.zoom;
  const rings = [
    { r: SHEET.houseRadius, fill: '#2e6fc2' },
    { r: SHEET.houseRadius * 0.67, fill: '#f4f9fc' },
    { r: SHEET.houseRadius * 0.34, fill: '#d63a2f' },
    { r: 15, fill: '#f4f9fc' },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.fill;
    ctx.beginPath();
    ctx.arc(c.x, c.y, ring.r * z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,60,90,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(c.x, c.y, SHEET.houseRadius * z, 0, Math.PI * 2);
  ctx.stroke();
  // The button.
  ctx.fillStyle = '#173a5e';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4.5 * z, 0, Math.PI * 2);
  ctx.fill();
}

function drawSheetMarkings(ctx, camera) {
  const z = camera.zoom;
  const line = (x1, y1, x2, y2, color, width) => {
    const a = project(camera, x1, y1);
    const b = project(camera, x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width * z;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  // Centre line and tee line.
  line(SHEET.centerX, SHEET.top + 6, SHEET.centerX, SHEET.bottom - 6, 'rgba(90,140,180,0.4)', 2);
  line(SHEET.left + 8, SHEET.teeLineY, SHEET.right - 8, SHEET.teeLineY, 'rgba(90,140,180,0.4)', 2);
  // Hog line and back line in red.
  line(SHEET.left + 4, SHEET.hogLineY, SHEET.right - 4, SHEET.hogLineY, 'rgba(200,50,40,0.75)', 5);
  line(SHEET.left + 4, SHEET.backLineY, SHEET.right - 4, SHEET.backLineY, 'rgba(200,50,40,0.55)', 4);
  // Side boards.
  line(SHEET.left + 3, SHEET.top, SHEET.left + 3, SHEET.bottom, '#7fa8c4', 5);
  line(SHEET.right - 3, SHEET.top, SHEET.right - 3, SHEET.bottom, '#7fa8c4', 5);
  // The hack: two footholds the thrower pushes from.
  for (const dx of [-17, 17]) {
    const p = project(camera, SHEET.centerX + dx, SHEET.hackY + 16);
    ctx.fillStyle = '#33566e';
    ctx.beginPath();
    ctx.roundRect(p.x - 11 * z, p.y - 5 * z, 22 * z, 10 * z, 3 * z);
    ctx.fill();
  }
  // A small original centre-ice emblem: a glacier peak in a ring.
  const emblem = project(camera, SHEET.centerX, 452);
  ctx.strokeStyle = 'rgba(70,130,175,0.5)';
  ctx.lineWidth = 2.5 * z;
  ctx.beginPath();
  ctx.arc(emblem.x, emblem.y, 40 * z, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(70,130,175,0.45)';
  ctx.beginPath();
  ctx.moveTo(emblem.x - 26 * z, emblem.y + 18 * z);
  ctx.lineTo(emblem.x - 6 * z, emblem.y - 20 * z);
  ctx.lineTo(emblem.x + 6 * z, emblem.y - 4 * z);
  ctx.lineTo(emblem.x + 15 * z, emblem.y - 14 * z);
  ctx.lineTo(emblem.x + 27 * z, emblem.y + 18 * z);
  ctx.closePath();
  ctx.fill();
}

export function drawBrushTrail(ctx, camera, trail) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // A wide polished band where the brushes have melted the pebble flat,
  // brightest at the freshest end near the stone.
  for (let i = 1; i < trail.length; i++) {
    const a = project(camera, trail[i - 1].x, trail[i - 1].y);
    const b = project(camera, trail[i].x, trail[i].y);
    const freshness = i / trail.length;
    ctx.strokeStyle = `rgba(255,255,255,${0.12 + freshness * 0.5})`;
    ctx.lineWidth = (30 + freshness * 16) * camera.zoom;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(140,200,240,0.55)';
  ctx.lineWidth = 3 * camera.zoom;
  ctx.beginPath();
  trail.forEach((point, i) => {
    const p = project(camera, point.x, point.y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();
}

export function drawStone(ctx, camera, stone, options = {}) {
  const p = project(camera, stone.x, stone.y);
  const r = STONE_RADIUS * camera.zoom;
  const team = TEAMS[stone.team];
  ctx.save();
  // Soft shadow on the ice.
  ctx.fillStyle = 'rgba(40,80,110,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3 * camera.zoom, p.y + 5 * camera.zoom, r, r * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  // Granite body with a polished running band.
  const granite = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  granite.addColorStop(0, '#f2f4f6');
  granite.addColorStop(0.55, '#c3ccd4');
  granite.addColorStop(1, '#7e8b96');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,85,98,0.8)';
  ctx.lineWidth = 1.4 * camera.zoom;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.4 * camera.zoom;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  // The coloured handle, rotating with the stone's spin.
  ctx.translate(p.x, p.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.roundRect(-r * 0.62, -r * 0.2, r * 1.24, r * 0.4, r * 0.18);
  ctx.fill();
  ctx.fillStyle = team.main;
  ctx.beginPath();
  ctx.roundRect(-r * 0.56, -r * 0.27, r * 1.12, r * 0.34, r * 0.16);
  ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath();
  ctx.roundRect(-r * 0.56, -r * 0.27, r * 1.12, r * 0.13, r * 0.06);
  ctx.fill();
  ctx.restore();

  if (options.counting) {
    ctx.strokeStyle = '#ffc21f';
    ctx.lineWidth = 3 * camera.zoom;
    ctx.setLineDash([6 * camera.zoom, 5 * camera.zoom]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5 * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawSweepers(ctx, camera, stone, time, teamId) {
  if (!stone || stone.removed) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 0;
  const uy = speed > 1 ? stone.vy / speed : -1;
  const px = -uy;
  const py = ux;
  const team = TEAMS[teamId];
  for (const side of [-1, 1]) {
    const brushX = stone.x + ux * 30 + px * side * 17;
    const brushY = stone.y + uy * 30 + py * side * 17;
    const scrub = Math.sin(time * 26 + side * 2.4) * 7;
    const headX = brushX + px * scrub;
    const headY = brushY + py * scrub;
    const bodyX = brushX + px * side * 30 - ux * 16;
    const bodyY = brushY + py * side * 30 - uy * 16;
    const head = project(camera, headX, headY);
    const body = project(camera, bodyX, bodyY);
    const z = camera.zoom;
    // Legs trailing behind the body, skates on the ice — reads as a person
    // hurrying alongside the stone even when the screenshot is shrunk.
    ctx.strokeStyle = '#22384e';
    ctx.lineWidth = 5 * z;
    ctx.lineCap = 'round';
    for (const legSide of [-1, 1]) {
      const stride = Math.sin(time * 13 + side * 2.4 + legSide * Math.PI) * 9;
      const footX = bodyX - ux * (20 + stride) + px * legSide * 8;
      const footY = bodyY - uy * (20 + stride) + py * legSide * 8;
      const foot = project(camera, footX, footY);
      ctx.beginPath();
      ctx.moveTo(body.x, body.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.fillStyle = '#101c28';
      ctx.beginPath();
      ctx.ellipse(foot.x, foot.y, 6 * z, 3.4 * z, Math.atan2(uy, ux), 0, Math.PI * 2);
      ctx.fill();
    }
    // Arms from the sweeper's body to the brush handle.
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 5 * z;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    // Body seen from above: team jacket with a pale outline, shoulders, cap.
    ctx.fillStyle = team.main;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2 * z;
    ctx.beginPath();
    ctx.ellipse(body.x, body.y, 15.5 * z, 12.5 * z, Math.atan2(uy, ux), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = team.dark;
    ctx.beginPath();
    ctx.arc(body.x, body.y, 7.5 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0c8a8';
    ctx.beginPath();
    ctx.arc(body.x, body.y, 5 * z, 0, Math.PI * 2);
    ctx.fill();
    // The brush head, scrubbing across the ice, bristles fanned at the front.
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = '#f5a623';
    ctx.strokeStyle = 'rgba(120,70,0,0.7)';
    ctx.lineWidth = 1.4 * z;
    ctx.beginPath();
    ctx.roundRect(-6 * z, -19 * z, 12 * z, 38 * z, 4 * z);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c47b12';
    ctx.fillRect(-6 * z, -19 * z, 12 * z, 7 * z);
    ctx.strokeStyle = 'rgba(255,240,200,0.9)';
    ctx.lineWidth = 1.6 * z;
    for (let b = -3; b <= 3; b++) {
      ctx.beginPath();
      ctx.moveTo(6 * z, b * 5 * z);
      ctx.lineTo(12 * z, b * 6.4 * z);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawAimPreview(ctx, camera, path, curlDirection) {
  if (!path || path.length < 2) return;
  ctx.save();
  for (let i = 0; i < path.length; i += 2) {
    const p = project(camera, path[i].x, path[i].y);
    const t = i / path.length;
    ctx.fillStyle = `rgba(23,58,94,${0.75 - t * 0.45})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (4.2 - t * 1.8) * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  // Where the stone is expected to finish: a ghost stone.
  const end = path[path.length - 1];
  const p = project(camera, end.x, end.y);
  ctx.strokeStyle = 'rgba(23,58,94,0.8)';
  ctx.lineWidth = 2.4 * camera.zoom;
  ctx.setLineDash([5 * camera.zoom, 5 * camera.zoom]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, STONE_RADIUS * camera.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Curl arrow beside the hack showing which way the stone will bend.
  const hack = project(camera, SHEET.centerX + curlDirection * 52, SHEET.hackY - 8);
  ctx.strokeStyle = '#173a5e';
  ctx.lineWidth = 3.4 * camera.zoom;
  ctx.beginPath();
  ctx.arc(hack.x, hack.y, 15 * camera.zoom, Math.PI * 0.9, Math.PI * 2.05, curlDirection < 0);
  ctx.stroke();
  const tipAngle = curlDirection > 0 ? Math.PI * 2.05 : Math.PI * 0.9;
  const tipX = hack.x + Math.cos(tipAngle) * 15 * camera.zoom;
  const tipY = hack.y + Math.sin(tipAngle) * 15 * camera.zoom;
  ctx.fillStyle = '#173a5e';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY - 7 * camera.zoom);
  ctx.lineTo(tipX + curlDirection * 8 * camera.zoom, tipY + 3 * camera.zoom);
  ctx.lineTo(tipX - curlDirection * 5 * camera.zoom, tipY + 4 * camera.zoom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSnowSpray(ctx, camera, particles) {
  ctx.save();
  for (const particle of particles) {
    const p = project(camera, particle.x, particle.y);
    ctx.fillStyle = `rgba(255,255,255,${clamp(particle.life, 0, 1) * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSheet(ctx, state) {
  if (!iceCanvas) iceCanvas = buildIceTexture();
  const camera = state.camera;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(SHEET.left - 26, SHEET.top - 8, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 16, 18);
  ctx.clip();
  // Rink boards around the ice: deep blue with a gold stripe and the club
  // name running down each side, the way a real sheet is dressed.
  ctx.fillStyle = '#173a5e';
  ctx.fillRect(SHEET.left - 26, SHEET.top - 8, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 16);
  ctx.fillStyle = '#f0b429';
  ctx.fillRect(SHEET.left - 8, SHEET.top - 8, 3, SHEET.bottom - SHEET.top + 16);
  ctx.fillRect(SHEET.right + 5, SHEET.top - 8, 3, SHEET.bottom - SHEET.top + 16);
  ctx.fillStyle = 'rgba(234,244,252,0.92)';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(SHEET.centerX + side * (SHEET.right - SHEET.centerX + 17), 360);
    ctx.rotate(side * Math.PI / 2);
    ctx.fillText('GLACIER HOUSE CURLING CLUB · EST. 2026 ·', 0, 0);
    ctx.restore();
  }
  const iceTopLeft = project(camera, SHEET.left, SHEET.top);
  ctx.drawImage(
    iceCanvas,
    iceTopLeft.x,
    iceTopLeft.y,
    (SHEET.right - SHEET.left) * camera.zoom,
    (SHEET.bottom - SHEET.top) * camera.zoom,
  );
  drawHouse(ctx, camera);
  drawSheetMarkings(ctx, camera);

  const active = state.activeStone;
  if (active && !active.removed) drawBrushTrail(ctx, camera, active.trail);
  if (state.aimPath && state.match.phase === 'aim') {
    drawAimPreview(ctx, camera, state.aimPath, state.aim.curl);
  }
  const counting = new Set(state.countingIds || []);
  for (const stone of state.match.stones) {
    if (!stone.removed) drawStone(ctx, camera, stone, { counting: counting.has(stone.id) });
  }
  if (state.readyStone && state.match.phase === 'aim') {
    drawStone(ctx, camera, state.readyStone, {});
  }
  if (active && state.sweeping && !active.removed) {
    drawSweepers(ctx, camera, active, state.time, active.team);
  }
  drawSnowSpray(ctx, camera, state.particles);
  ctx.restore();

  ctx.strokeStyle = 'rgba(90,140,180,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(SHEET.left - 26, SHEET.top - 8, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 16, 18);
  ctx.stroke();
}
