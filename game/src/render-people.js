// The people on the ice, drawn as whole human figures seen from above at a
// slight tilt: head with hair and a team cap, jacketed torso leaning into
// the work, arms with elbows and gloved hands, legs with knees mid-stride
// and shoes on the ice. Flat shapes, but no body part is left out, so a
// sweeper still reads as a person when the screenshot is shrunk small.
// Local drawing space for every figure: +x is the way the person faces and
// travels, +y is their left-to-right axis across the sheet.
import { SHEET, TEAMS } from './sheet-geometry.js';

const SKIN = '#f0c8a8';
const SKIN_SHADE = '#d9a87e';
const HAIR = '#4a3220';
const PANTS = '#26384c';
const PANTS_DARK = '#182635';
const SHOE = '#101c28';
const OUTLINE = 'rgba(18,38,58,0.55)';
const GLOVE = '#1d2c3d';

function project(camera, x, y) {
  return {
    x: (camera.screenX ?? SHEET.centerX) + (x - camera.focusX) * camera.zoom,
    y: (camera.screenY ?? 360) + (y - camera.focusY) * camera.zoom,
  };
}

// A bent limb: hip/shoulder -> knee/elbow -> foot/hand, with a dark casing
// stroke underneath so the limb keeps its edge against pale ice.
function drawLimb(ctx, points, width, color) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, style] of [[width + 2.4, OUTLINE], [width, color]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }
}

function drawShoe(ctx, x, y) {
  // A curling shoe pointing the way the person travels: long sole, rounded
  // toe, pale slider pad underneath the front half.
  ctx.fillStyle = 'rgba(40,80,110,0.30)';
  ctx.beginPath();
  ctx.ellipse(x + 1.5, y + 2.5, 9, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SHOE;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y, 8.6, 4.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#dfe9f0';
  ctx.beginPath();
  ctx.ellipse(x + 4.2, y, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - 5.5, y - 2.2);
  ctx.lineTo(x - 1.5, y + 2.2);
  ctx.moveTo(x - 2.5, y - 2.6);
  ctx.lineTo(x + 1.5, y + 2.6);
  ctx.stroke();
}

function drawHead(ctx, x, y, team) {
  // Ears, face, hair at the back and a team cap with its brim pointing the
  // way the player is looking — down the sheet at the stone.
  ctx.fillStyle = SKIN_SHADE;
  for (const earSide of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x - 1, y + earSide * 8.2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = HAIR;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x - 1.6, y, 8.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Face: the front crescent of the head, below the cap brim.
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(x + 3.6, y, 5.2, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26303a';
  for (const eyeSide of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + 6.4, y + eyeSide * 3.1, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cap crown in team colours with a white centre stripe.
  ctx.fillStyle = team.main;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(x - 1.2, y, 8.6, 8.1, 0, Math.PI * 0.62, Math.PI * 1.38, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x - 9.2, y);
  ctx.lineTo(x + 3.4, y);
  ctx.stroke();
  // Brim shading the eyes, pointing forward.
  ctx.fillStyle = team.dark;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x + 5.2, y - 5.6, 6.4, 11.2, 3);
  ctx.fill();
  ctx.stroke();
}

function drawJacket(ctx, hip, shoulder, team, number) {
  // Torso as one leaning mass from hips to shoulders: team jacket with a
  // darker side panel, white shoulder stripe, collar and a back number.
  drawLimb(ctx, [hip, shoulder], 24, team.main);
  const midX = (hip.x + shoulder.x) / 2;
  const midY = (hip.y + shoulder.y) / 2;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hip.x + 1, hip.y + 7.5);
  ctx.lineTo(shoulder.x + 1, shoulder.y + 7.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(shoulder.x - 3, shoulder.y - 10.5);
  ctx.lineTo(shoulder.x - 3, shoulder.y + 10.5);
  ctx.stroke();
  // Back number in a white roundel, the way team jackets are printed.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(midX - 3, midY, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = team.dark;
  ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), midX - 3, midY + 0.5);
  // Collar where the jacket meets the neck.
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 4, shoulder.y - 6.5);
  ctx.lineTo(shoulder.x + 4, shoulder.y + 6.5);
  ctx.stroke();
}

function drawArm(ctx, shoulder, elbow, hand, team) {
  drawLimb(ctx, [shoulder, elbow, hand], 8.6, team.dark);
  // Gloved hand wrapped around whatever it is holding.
  ctx.fillStyle = GLOVE;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hand.x - 2.6, hand.y - 2.4);
  ctx.lineTo(hand.x + 2.2, hand.y + 2.8);
  ctx.stroke();
}

function drawBrush(ctx, head, gripNear, gripFar) {
  // Wooden handle running from the brush head back through both hands, then
  // the wide head itself: yellow pad, darker socket, bristles fanned at the
  // leading edge where they scrub the pebble flat.
  const endX = gripFar.x + (gripFar.x - gripNear.x) * 0.55;
  const endY = gripFar.y + (gripFar.y - gripNear.y) * 0.55;
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(head.x, head.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.strokeStyle = '#b07a3f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(head.x, head.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.fillStyle = 'rgba(40,80,110,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 8, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5a623';
  ctx.strokeStyle = 'rgba(120,70,0,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-6, -15, 12, 30, 4.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c47b12';
  ctx.fillRect(-6, -15, 12, 6);
  ctx.fillRect(-6, 9, 12, 6);
  ctx.strokeStyle = 'rgba(255,244,210,0.95)';
  ctx.lineWidth = 1.7;
  for (let b = -3; b <= 3; b++) {
    ctx.beginPath();
    ctx.moveTo(6, b * 4.1);
    ctx.lineTo(12.5, b * 5.2);
    ctx.stroke();
  }
  ctx.restore();
}

function lerpPoint(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

// One sweeper beside the stone. `side` is which flank of the stone they run
// on; when `sweeping` they lean in and scrub, otherwise they glide upright
// alongside with the brush carried clear of the ice.
function drawOneSweeper(ctx, stone, side, time, team, sweeping) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 0;
  const uy = speed > 1 ? stone.vy / speed : -1;
  const px = -uy;
  const py = ux;
  // Body centre: beside the stone, a touch ahead of it, leaning forward.
  const bodyWorld = {
    x: stone.x + ux * 4 + px * side * 49,
    y: stone.y + uy * 4 + py * side * 49,
  };
  const scrubPhase = time * 26 + side * 2.4;
  const scrub = sweeping ? Math.sin(scrubPhase) * 6.5 : 0;
  const sway = scrub * 0.28;
  const lean = sweeping ? 1 : 0.55;

  // Brush head on the ice in front of the stone (local: forward 26 from the
  // body, pulled in toward the stone's line), scrubbing side to side.
  const brushHead = { x: 27, y: -side * 30 + scrub };
  const gripLineEnd = { x: 9, y: -side * 3 };
  const gripNear = lerpPoint(brushHead, gripLineEnd, 0.34);
  const gripFar = lerpPoint(brushHead, gripLineEnd, 0.68);

  const hip = { x: -9, y: sway * 0.4 };
  const shoulder = { x: -9 + 21 * lean, y: sway };
  const headPos = { x: shoulder.x + 11.5, y: sway * 0.8 };

  const strideRate = sweeping ? 13 : 4.5;
  const stridePhase = time * strideRate + side * 2.4;
  const legs = [-1, 1].map((legSide) => {
    const swing = Math.sin(stridePhase + (legSide > 0 ? Math.PI : 0));
    const foot = {
      x: -37 + swing * (sweeping ? 9.5 : 4),
      y: legSide * 9.5,
    };
    const knee = {
      x: -23 + swing * 4.5,
      y: legSide * 13,
    };
    return { hip: { x: hip.x, y: legSide * 6 }, knee, foot };
  });

  // Soft shadow of the whole figure on the ice.
  ctx.fillStyle = 'rgba(40,80,110,0.20)';
  ctx.beginPath();
  ctx.ellipse(-4, 7, 44, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  drawBrush(ctx, brushHead, gripNear, gripFar);

  for (const leg of legs) {
    drawLimb(ctx, [leg.hip, leg.knee, leg.foot], 9.6, PANTS);
    ctx.strokeStyle = PANTS_DARK;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leg.knee.x, leg.knee.y + 3);
    ctx.lineTo(leg.foot.x, leg.foot.y + 3);
    ctx.stroke();
    drawShoe(ctx, leg.foot.x, leg.foot.y);
  }

  // Jacket first, then both arms over it so each hand on the handle stays
  // visible: the far arm crosses the back to the lower grip, the near arm
  // reaches in to the upper grip.
  drawJacket(ctx, hip, shoulder, team, side < 0 ? 2 : 3);

  const farShoulder = { x: shoulder.x, y: shoulder.y + side * 9.5 };
  const farElbow = {
    x: (farShoulder.x + gripFar.x) / 2 - 5,
    y: (farShoulder.y + gripFar.y) / 2 + side * 7,
  };
  drawArm(ctx, farShoulder, farElbow, gripFar, team);

  drawHead(ctx, headPos.x, headPos.y, team);

  const nearShoulder = { x: shoulder.x, y: shoulder.y - side * 9.5 };
  const nearElbow = {
    x: (nearShoulder.x + gripNear.x) / 2 - 3,
    y: (nearShoulder.y + gripNear.y) / 2 - side * 6,
  };
  drawArm(ctx, nearShoulder, nearElbow, gripNear, team);

  return bodyWorld;
}

export function drawSweepers(ctx, camera, stone, time, teamId, sweeping = true) {
  if (!stone || stone.removed) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 0;
  const uy = speed > 1 ? stone.vy / speed : -1;
  const team = TEAMS[teamId];
  for (const side of [-1, 1]) {
    const bodyWorld = {
      x: stone.x + ux * 4 - uy * side * 49,
      y: stone.y + uy * 4 + ux * side * 49,
    };
    const origin = project(camera, bodyWorld.x, bodyWorld.y);
    ctx.save();
    ctx.translate(origin.x, origin.y);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.scale(camera.zoom, camera.zoom);
    drawOneSweeper(ctx, stone, side, time, team, sweeping);
    ctx.restore();
  }
}

// The thrower in the hack during the aim: crouched in the delivery lunge,
// one hand on the stone's handle, the other arm back for balance, front leg
// bent on its slider and back leg stretched out behind.
export function drawThrower(ctx, camera, stone, teamId) {
  if (!stone) return;
  const team = TEAMS[teamId];
  const origin = project(camera, stone.x, stone.y);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.rotate(-Math.PI / 2); // face up the sheet, toward the house
  // A touch smaller than the sweepers so the stretched back leg and balance
  // arm stay on the ice instead of running under the boards.
  ctx.scale(camera.zoom * 0.86, camera.zoom * 0.86);

  ctx.fillStyle = 'rgba(40,80,110,0.20)';
  ctx.beginPath();
  ctx.ellipse(-26, 6, 40, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  const hip = { x: -36, y: 3 };
  const shoulder = { x: -20, y: 0 };
  const legs = [
    // Front leg bent under the body, slider shoe flat on the ice.
    { hip: { x: hip.x, y: -5 }, knee: { x: -26, y: -17 }, foot: { x: -38, y: -21 } },
    // Back leg stretched out behind, toe still in the hack.
    { hip: { x: hip.x, y: 9 }, knee: { x: -47, y: 13 }, foot: { x: -57, y: 15 } },
  ];
  for (const leg of legs) {
    drawLimb(ctx, [leg.hip, leg.knee, leg.foot], 9.6, PANTS);
    drawShoe(ctx, leg.foot.x, leg.foot.y);
  }

  // Balance arm thrown back, then jacket and head, then the delivering arm
  // reaching forward to the stone handle.
  drawArm(
    ctx,
    { x: shoulder.x, y: 9.5 },
    { x: -29, y: 19 },
    { x: -41, y: 25 },
    team,
  );
  drawJacket(ctx, hip, shoulder, team, 4);
  // Head up and to the side of the stone, eyes down the sheet.
  drawHead(ctx, -13.5, -4, team);
  drawArm(
    ctx,
    { x: shoulder.x, y: -9.5 },
    { x: -13, y: -14 },
    { x: -3.5, y: -4.5 },
    team,
  );
  ctx.restore();
}
