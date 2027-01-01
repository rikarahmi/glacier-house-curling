// The panels around the sheet: a curling scoreboard in the sport's own spirit
// (score by end, hammer marker, stones still to come as little stone icons),
// the delivery controls with weight meter, and the menu and result screens.
import { MATCH, TEAMS, clamp } from './sheet-geometry.js';
import { stonesRemaining } from './match-state.js';
import { WEIGHT } from './physics.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,32,52,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,180,225,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color = '#eaf4fc', weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function stoneIcon(ctx, x, y, teamId, filled) {
  const team = TEAMS[teamId];
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = filled ? '#d7dee5' : 'rgba(215,222,229,0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,215,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = filled ? team.main : 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 2.6, 12, 5.2, 2.4);
  ctx.fill();
}

function hammerIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(-2.4, -2, 4.8, 17);
  ctx.fillStyle = '#f0b429';
  ctx.beginPath();
  ctx.roundRect(-10, -11, 20, 10, 3);
  ctx.fill();
  ctx.restore();
}

export function drawScoreboard(ctx, state) {
  const match = state.match;
  const x = 884;
  const w = 372;
  panel(ctx, x, 16, w, 688);

  text(ctx, 'GLACIER HOUSE', x + w / 2, 52, 31, '#ffffff', 800, 'center');
  text(ctx, 'CURLING CLUB', x + w / 2, 82, 15, '#9fc6e8', 700, 'center');

  const endLabel = match.endNumber > match.totalEnds
    ? `EXTRA END ${match.endNumber}`
    : `END ${match.endNumber} OF ${match.totalEnds}`;
  ctx.fillStyle = '#f0b429';
  ctx.beginPath();
  ctx.roundRect(x + 56, 104, w - 112, 42, 10);
  ctx.fill();
  text(ctx, endLabel, x + w / 2, 126, 25, '#173a5e', 800, 'center');

  // Score by end, the way a rink board shows it.
  const tableX = x + 26;
  const colW = 44;
  text(ctx, '', tableX, 176, 15);
  for (let end = 1; end <= Math.max(match.totalEnds, match.endScores.length); end++) {
    text(ctx, String(end), tableX + 86 + (end - 1) * colW, 176, 16, '#9fc6e8', 700, 'center');
  }
  text(ctx, 'TOTAL', tableX + 86 + match.totalEnds * colW + 6, 176, 14, '#9fc6e8', 700, 'center');

  ['red', 'blue'].forEach((teamId, row) => {
    const y = 214 + row * 52;
    const team = TEAMS[teamId];
    ctx.fillStyle = team.main;
    ctx.beginPath();
    ctx.roundRect(tableX, y - 21, 64, 42, 9);
    ctx.fill();
    text(ctx, team.label, tableX + 32, y, 17, '#ffffff', 800, 'center');
    for (let end = 1; end <= match.totalEnds; end++) {
      const recorded = match.endScores.find((e) => e.end === end);
      const value = recorded ? String(recorded[teamId]) : '·';
      const isCurrent = end === match.endNumber && !recorded;
      text(ctx, value, tableX + 86 + (end - 1) * colW, y, 23,
        isCurrent ? '#f0b429' : '#eaf4fc', 800, 'center');
    }
    text(ctx, String(match.scores[teamId]), tableX + 86 + match.totalEnds * colW + 6, y, 36, '#ffffff', 800, 'center');
  });

  // Hammer and stones still to come.
  const hammerTeam = TEAMS[match.hammerTeam];
  text(ctx, 'HAMMER', x + 30, 336, 17, '#9fc6e8', 800);
  hammerIcon(ctx, x + 132, 336);
  text(ctx, `${hammerTeam.name} throws last`, x + 156, 336, 22, '#ffffff', 800);

  ['red', 'blue'].forEach((teamId, row) => {
    const y = 382 + row * 40;
    text(ctx, TEAMS[teamId].name, x + 30, y, 17, '#eaf4fc', 700);
    const left = stonesRemaining(match, teamId);
    for (let i = 0; i < MATCH.stonesPerTeam; i++) {
      stoneIcon(ctx, x + 118 + i * 30, y, teamId, i < left);
    }
    if (match.turnTeam === teamId && match.phase === 'aim') {
      text(ctx, '◀ to throw', x + 252, y, 16, '#f0b429', 700);
    }
  });

  // Who is counting right now, live.
  const live = state.liveScore;
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.roundRect(x + 24, 472, w - 48, 74, 12);
  ctx.fill();
  if (live && live.team) {
    text(ctx, `${TEAMS[live.team].name} is counting ${live.points}`,
      x + w / 2, 498, 26, TEAMS[live.team].light, 800, 'center');
    text(ctx, 'gold ring = counting stone', x + w / 2, 530, 14, '#9fc6e8', 600, 'center');
  } else {
    text(ctx, 'House is empty', x + w / 2, 498, 24, '#cfe6f7', 800, 'center');
    text(ctx, 'closest stone to the button scores', x + w / 2, 530, 14, '#9fc6e8', 600, 'center');
  }

  text(ctx, match.message || '', x + w / 2, 584, 17, '#ffffff', 700, 'center');
  text(ctx, `CPU level: ${state.difficultyName}`, x + w / 2, 622, 15, '#9fc6e8', 600, 'center');
  text(ctx, state.audio.muted ? 'Sound off (M)' : 'Sound on (M)', x + w / 2, 650, 14, '#7fa8c4', 600, 'center');
  text(ctx, 'R restart · P pause', x + w / 2, 676, 14, '#7fa8c4', 600, 'center');
}

function weightLabel(speed) {
  if (speed < 205) return 'Guard weight';
  if (speed < 262) return 'Draw weight';
  if (speed < 308) return 'Hack weight';
  if (speed < 368) return 'Take-out weight';
  return 'Peel weight';
}

export function drawControlsPanel(ctx, state) {
  const match = state.match;
  panel(ctx, 16, 16, 384, 688);
  text(ctx, 'HOW TO PLAY', 36, 48, 21, '#ffffff', 800);
  const lines = [
    'Mouse — aim the delivery line',
    'Hold mouse — charge the weight,',
    'release to throw the stone',
    'A / D — choose the curl direction',
    'SPACE or hold mouse while it slides',
    '— SWEEP: farther and straighter',
    'Arrow keys + Enter work too',
  ];
  lines.forEach((line, i) => text(ctx, line, 36, 84 + i * 27, 16.5, '#cfe6f7', 600));

  text(ctx, 'THE SHOT', 36, 292, 21, '#ffffff', 800);
  const aim = state.aim;
  const speed = state.charging ? state.chargeSpeed : aim.speed;
  const fraction = clamp((speed - WEIGHT.min) / (WEIGHT.max - WEIGHT.min), 0, 1);
  // Weight meter with the draw zone marked.
  const meterX = 36;
  const meterY = 330;
  const meterW = 344;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(meterX, meterY, meterW, 26, 8);
  ctx.fill();
  const drawFrom = (218 - WEIGHT.min) / (WEIGHT.max - WEIGHT.min);
  const drawTo = (262 - WEIGHT.min) / (WEIGHT.max - WEIGHT.min);
  ctx.fillStyle = 'rgba(90,200,140,0.55)';
  ctx.fillRect(meterX + drawFrom * meterW, meterY, (drawTo - drawFrom) * meterW, 26);
  const fill = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  fill.addColorStop(0, '#57b6e8');
  fill.addColorStop(0.55, '#f0b429');
  fill.addColorStop(1, '#e04b3a');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(meterX, meterY, Math.max(10, fraction * meterW), 26, 8);
  ctx.fill();
  text(ctx, weightLabel(speed), meterX, meterY + 48, 21, '#ffffff', 800);
  // Zone labels under the meter, aligned to the weight each zone delivers.
  const zoneLabel = (weight, label, color) => {
    const zx = meterX + ((weight - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * meterW;
    text(ctx, label, zx, meterY + 74, 12.5, color, 800, 'center');
  };
  zoneLabel(182, 'GUARD', '#8ab6ff');
  zoneLabel(240, 'DRAW', '#7fe0a8');
  zoneLabel(338, 'TAKE-OUT', '#ffb199');

  // Curl direction buttons (also A / D).
  state.uiButtons = state.uiButtons.filter((b) => !b.id.startsWith('curl'));
  const buttons = [
    { id: 'curl-left', label: '◀ Curl left (A)', curl: -1, x: 36 },
    { id: 'curl-right', label: 'Curl right (D) ▶', curl: 1, x: 212 },
  ];
  for (const button of buttons) {
    const active = aim.curl === button.curl;
    ctx.fillStyle = active ? '#f0b429' : 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(button.x, 452, 168, 44, 10);
    ctx.fill();
    text(ctx, button.label, button.x + 84, 475, 15.5, active ? '#173a5e' : '#eaf4fc', 800, 'center');
    state.uiButtons.push({ ...button, y: 452, w: 168, h: 44 });
  }

  if (state.sweeping) {
    ctx.fillStyle = '#e04b3a';
    ctx.beginPath();
    ctx.roundRect(36, 522, 344, 54, 12);
    ctx.fill();
    text(ctx, 'SWEEP! SWEEP! SWEEP!', 208, 550, 24, '#ffffff', 800, 'center');
  } else if (match.phase === 'sliding') {
    text(ctx, 'Hold SPACE to sweep the stone', 36, 550, 17, '#f0b429', 700);
  } else if (match.phase === 'aim' && match.turnTeam === 'red') {
    // The skip's call: the decision and its stakes, in one line.
    ctx.fillStyle = 'rgba(240,180,41,0.14)';
    ctx.beginPath();
    ctx.roundRect(36, 516, 344, 62, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,180,41,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const call = state.skipCall || 'Your stone — aim, charge, release';
    text(ctx, call, 208, 547, call.length > 42 ? 14.5 : 16.5, '#f0b429', 800, 'center');
  } else if (match.phase === 'aim') {
    text(ctx, 'Blue is reading the ice…', 36, 550, 17, '#8ab6ff', 700);
  }

  text(ctx, 'Closest to the button scores.', 36, 600, 15.5, '#cfe6f7', 600);
  text(ctx, 'Free guard zone: on your first 2 stones,', 36, 626, 15, '#f0b429', 700);
  text(ctx, 'a guard in front of the house cannot be', 36, 650, 15, '#cfe6f7', 600);
  text(ctx, 'knocked out — draw around it. C: house cam', 36, 674, 15, '#cfe6f7', 600);
}

// Compact strip shown instead of the help panel in house-cam view: the one
// decision that matters right now, big enough to read over the ice.
export function drawHouseCamBar(ctx, state) {
  const match = state.match;
  panel(ctx, 28, 632, 824, 68);
  let line = match.message || '';
  if (state.sweeping) line = 'SWEEP! SWEEP! SWEEP!';
  else if (match.phase === 'aim' && match.turnTeam === 'red') {
    line = state.skipCall || 'Your stone — aim, charge, release';
  } else if (match.phase === 'sliding') line = 'Hold SPACE to sweep the stone home';
  text(ctx, line, 440, 666, 23, state.sweeping ? '#ff8a7a' : '#f0b429', 800, 'center');
}

// The big moment banner: take-outs, end scores and hammer deciders get one
// unmissable beat over the sheet, animated in and fading out (Game Designer
// feedback loop + UI hierarchy — the moment outranks everything else).
export function drawMomentBanner(ctx, state) {
  const moment = state.moment;
  if (!moment) return;
  const age = state.time - moment.startedAt;
  if (age < 0 || age > moment.duration) return;
  const rise = Math.min(1, age / 0.22);
  const fade = age > moment.duration - 0.45
    ? Math.max(0, (moment.duration - age) / 0.45)
    : 1;
  const scale = 0.82 + 0.18 * (1 - (1 - rise) * (1 - rise));
  const team = moment.team ? TEAMS[moment.team] : null;
  const wide = state.cameraMode === 'house';
  const halfW = wide ? 300 : 212;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(state.camera.screenX ?? 640, 596);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(8,22,38,0.88)';
  ctx.beginPath();
  ctx.roundRect(-halfW, -52, halfW * 2, 104, 18);
  ctx.fill();
  ctx.strokeStyle = team ? team.main : '#f0b429';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = team ? team.main : '#f0b429';
  ctx.beginPath();
  ctx.roundRect(-halfW, -52, halfW * 2, 12, 6);
  ctx.fill();
  text(ctx, moment.title, 0, -14, wide ? 42 : 34, '#ffffff', 800, 'center');
  if (moment.subtitle) {
    text(ctx, moment.subtitle, 0, 26, wide ? 19 : 16, '#cfe6f7', 700, 'center');
  }
  ctx.restore();
}

function overlayBox(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(8,22,38,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 150, 600, 420);
  text(ctx, title, 640, 216, 44, '#ffffff', 800, 'center');
  lines.forEach((line, i) => {
    text(ctx, line.text, 640, 282 + i * 38, line.size || 21, line.color || '#cfe6f7', line.weight || 600, 'center');
  });
  if (footer) text(ctx, footer, 640, 522, 18, '#f0b429', 800, 'center');
}

export function drawMenu(ctx, state) {
  overlayBox(ctx, 'GLACIER HOUSE', [
    { text: 'A curling duel on fresh ice', size: 22 },
    { text: 'You are Red. The CPU skip is Blue.', size: 19 },
    { text: `${MATCH.ends} ends · ${MATCH.stonesPerTeam} stones each · hammer throws last`, size: 19 },
    { text: 'Draw, guard, take out — and sweep!', size: 19, color: '#f0b429', weight: 800 },
  ], '');
  state.uiButtons = state.uiButtons.filter((b) => !b.id.startsWith('difficulty'));
  const levels = [
    { id: 'difficulty-rookie', label: 'ROOKIE', tagline: 'a gentle first game', difficulty: 'rookie' },
    { id: 'difficulty-club', label: 'CLUB', tagline: 'a fair fight', difficulty: 'club' },
    { id: 'difficulty-champion', label: 'CHAMPION', tagline: 'reads the ice cold', difficulty: 'champion' },
  ];
  levels.forEach((level, i) => {
    const x = 402 + i * 168;
    const selected = state.match.difficulty === level.difficulty;
    ctx.fillStyle = selected ? '#f0b429' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, 452, 152, 50, 12);
    ctx.fill();
    text(ctx, level.label, x + 76, 469, 18, selected ? '#173a5e' : '#ffffff', 800, 'center');
    text(ctx, level.tagline, x + 76, 489, 11.5, selected ? '#4a5a3a' : '#9fc6e8', 600, 'center');
    state.uiButtons.push({ ...level, x, y: 452, w: 152, h: 50 });
  });
  text(ctx, 'Click a level — or press 1, 2, 3 — to start', 640, 540, 17, '#9fc6e8', 700, 'center');
}

export function drawEndResult(ctx, state) {
  const summary = state.match.lastEndSummary;
  if (!summary) return;
  const headline = summary.team
    ? `${TEAMS[summary.team].name} scores ${summary.points}`
    : 'Blank end — no score';
  overlayBox(ctx, `END ${summary.end} COMPLETE`, [
    { text: headline, size: 30, color: summary.team ? TEAMS[summary.team].light : '#ffffff', weight: 800 },
    { text: `Red ${state.match.scores.red} — ${state.match.scores.blue} Blue`, size: 26, weight: 800 },
    {
      text: summary.team
        ? `Hammer passes to ${TEAMS[state.match.hammerTeam].name}`
        : `${TEAMS[state.match.hammerTeam].name} keeps the hammer`,
      size: 19,
    },
  ], 'Click or press Enter for the next end');
}

export function drawMatchResult(ctx, state) {
  const winner = state.match.winner;
  overlayBox(ctx, winner === 'red' ? 'YOU WIN THE BONSPIEL!' : 'BLUE TAKES THE BONSPIEL', [
    { text: `Final score — Red ${state.match.scores.red} · Blue ${state.match.scores.blue}`, size: 26, weight: 800 },
    { text: winner === 'red' ? 'The Glacier House trophy is yours.' : 'The CPU skip reads the ice better today.', size: 19 },
    { text: 'Good curling!', size: 21, color: '#f0b429', weight: 800 },
  ], 'Click or press R to play again');
}

export function drawPaused(ctx) {
  overlayBox(ctx, 'PAUSED', [{ text: 'The ice will wait.', size: 20 }], 'Press P to resume');
}
