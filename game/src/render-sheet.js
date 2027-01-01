// Drawing the sheet from above: pebbled ice, the house rings, line markings,
// granite stones with coloured handles, the two sweepers and the bright
// brush trail they leave on the ice, and the ghost line that previews a shot.
import { SHEET, STONE_RADIUS, TEAMS, clamp } from './sheet-geometry.js';
import { drawSweepers, drawThrower } from './render-people.js';
import { freeGuardZoneApplies } from './physics.js';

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
  // Arena light on the ice: two soft diagonal sheen bands and a gentle
  // falloff toward the boards, so the sheet has depth instead of reading
  // as flat paper (UI Designer: richness within the technical budget).
  for (const band of [{ y: 90, a: 0.16 }, { y: 430, a: 0.11 }]) {
    const sheen = ctx.createLinearGradient(0, band.y - 90, canvas.width, band.y + 90);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `rgba(255,255,255,${band.a})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, band.y - 90, canvas.width, 180);
  }
  const edge = ctx.createLinearGradient(0, 0, canvas.width, 0);
  edge.addColorStop(0, 'rgba(90,140,180,0.20)');
  edge.addColorStop(0.12, 'rgba(90,140,180,0)');
  edge.addColorStop(0.88, 'rgba(90,140,180,0)');
  edge.addColorStop(1, 'rgba(90,140,180,0.20)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export function makeCamera() {
  // Sheet cam: the whole sheet between the two panels. House cam (key C, and
  // the cover scene): the sheet fills the left two-thirds of the screen,
  // zoomed on the house end, so stones and sweepers read big.
  return {
    zoom: 1, focusX: SHEET.centerX, focusY: 360,
    screenX: SHEET.centerX, screenY: 360,
    viewport: { x: SHEET.left - 26, y: SHEET.top - 8, w: SHEET.right - SHEET.left + 52, h: SHEET.bottom - SHEET.top + 16 },
  };
}

export function houseCamera(focusY = 272) {
  return {
    zoom: 1.45, focusX: SHEET.centerX, focusY,
    screenX: 440, screenY: 360,
    viewport: { x: 12, y: 8, w: 856, h: 704 },
  };
}

function project(camera, x, y) {
  return {
    x: (camera.screenX ?? SHEET.centerX) + (x - camera.focusX) * camera.zoom,
    y: (camera.screenY ?? 360) + (y - camera.focusY) * camera.zoom,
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
    // Painted-under-ice shading: a soft top light and a darker rim on each
    // ring so the house sits in the ice instead of on top of it.
    const shade = ctx.createRadialGradient(
      c.x - ring.r * z * 0.35, c.y - ring.r * z * 0.4, ring.r * z * 0.2,
      c.x, c.y, ring.r * z,
    );
    shade.addColorStop(0, 'rgba(255,255,255,0.20)');
    shade.addColorStop(0.75, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(20,50,85,0.16)');
    ctx.fillStyle = shade;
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

// While the free-guard-zone rule is live (either team still on its first
// two stones), the protected band in front of the house is tinted gold and
// labelled, so the opening plan is visible on the ice, not just in the help.
function drawFreeGuardZone(ctx, camera, match) {
  if (!freeGuardZoneApplies(match.thrown.red) && !freeGuardZoneApplies(match.thrown.blue)) {
    return;
  }
  const topLeft = project(camera, SHEET.left + 6, SHEET.teeLineY);
  const bottomRight = project(camera, SHEET.right - 6, SHEET.hogLineY);
  ctx.save();
  ctx.fillStyle = 'rgba(240,180,41,0.13)';
  ctx.fillRect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
  ctx.strokeStyle = 'rgba(240,180,41,0.55)';
  ctx.lineWidth = 1.6 * camera.zoom;
  ctx.setLineDash([7 * camera.zoom, 6 * camera.zoom]);
  ctx.strokeRect(topLeft.x, topLeft.y, bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(140,95,10,0.95)';
  ctx.font = `800 ${12.5 * camera.zoom}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = project(camera, SHEET.centerX - 118, SHEET.hogLineY - 13);
  ctx.fillText('FREE GUARD ZONE', label.x, label.y);
  ctx.restore();
}

export function drawBrushTrail(ctx, camera, trail) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // A wide polished band where the brushes have melted the pebble flat,
  // brightest at the freshest end near the stone, edged in melt-water blue
  // so the swept line stays readable against pale ice at small sizes.
  for (let i = 1; i < trail.length; i++) {
    const a = project(camera, trail[i - 1].x, trail[i - 1].y);
    const b = project(camera, trail[i].x, trail[i].y);
    const freshness = i / trail.length;
    ctx.strokeStyle = `rgba(120,190,235,${0.10 + freshness * 0.30})`;
    ctx.lineWidth = (36 + freshness * 18) * camera.zoom;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.16 + freshness * 0.58})`;
    ctx.lineWidth = (28 + freshness * 15) * camera.zoom;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,150,215,0.75)';
  ctx.lineWidth = 3.4 * camera.zoom;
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
  // Two-part shadow: a wide soft contact pool plus a tighter core, offset
  // from the arena light, so the granite sits on the ice with weight.
  ctx.fillStyle = 'rgba(40,80,110,0.16)';
  ctx.beginPath();
  ctx.ellipse(p.x + 5 * camera.zoom, p.y + 8 * camera.zoom, r * 1.18, r * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(35,70,100,0.34)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3 * camera.zoom, p.y + 5 * camera.zoom, r * 0.98, r * 0.86, 0, 0, Math.PI * 2);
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
  // Specular kiss on the polished granite shoulder.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.42, p.y - r * 0.48, r * 0.20, r * 0.11, -0.7, 0, Math.PI * 2);
  ctx.fill();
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
  const view = camera.viewport
    || { x: SHEET.left - 26, y: SHEET.top - 8, w: SHEET.right - SHEET.left + 52, h: SHEET.bottom - SHEET.top + 16 };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(view.x, view.y, view.w, view.h, 18);
  ctx.clip();
  // Rink boards around the ice: deep blue with a gold stripe and the club
  // name running down each side, the way a real sheet is dressed. The board
  // rectangle follows the camera, so the house cam shows bigger boards.
  const boardTopLeft = project(camera, SHEET.left - 26, SHEET.top - 8);
  const boardW = (SHEET.right - SHEET.left + 52) * camera.zoom;
  const boardH = (SHEET.bottom - SHEET.top + 16) * camera.zoom;
  ctx.fillStyle = '#173a5e';
  ctx.fillRect(boardTopLeft.x, boardTopLeft.y, boardW, boardH);
  ctx.fillStyle = '#f0b429';
  const stripeLeft = project(camera, SHEET.left - 8, SHEET.top - 8);
  const stripeRight = project(camera, SHEET.right + 5, SHEET.top - 8);
  ctx.fillRect(stripeLeft.x, stripeLeft.y, 3 * camera.zoom, boardH);
  ctx.fillRect(stripeRight.x, stripeRight.y, 3 * camera.zoom, boardH);
  ctx.fillStyle = 'rgba(234,244,252,0.92)';
  ctx.font = `800 ${13 * camera.zoom}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const side of [-1, 1]) {
    const boardCentre = project(
      camera, SHEET.centerX + side * (SHEET.right - SHEET.centerX + 17), 360,
    );
    ctx.save();
    ctx.translate(boardCentre.x, boardCentre.y);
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
  drawFreeGuardZone(ctx, camera, state.match);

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
    // The thrower crouched in the hack, hand on the ready stone's handle.
    drawThrower(ctx, camera, state.readyStone, state.match.turnTeam);
  }
  if (active && !active.removed && state.match.phase === 'sliding') {
    // Both sweepers run with the stone: scrubbing hard while sweeping is
    // held, gliding upright alongside it the rest of the delivery.
    drawSweepers(ctx, camera, active, state.time, active.team, state.sweeping);
  }
  drawSnowSpray(ctx, camera, state.particles);
  ctx.restore();

  ctx.strokeStyle = 'rgba(90,140,180,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(view.x, view.y, view.w, view.h, 18);
  ctx.stroke();
}
