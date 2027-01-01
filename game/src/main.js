// Glacier House — boot, game loop and turn flow.
// Red (you) against Blue (the CPU skip) over four ends. Aim with the mouse,
// charge the weight, release, then sweep the stone home.
import { SHEET, VIEW, clamp } from './sheet-geometry.js';
import {
  advanceTurn, createMatch, finishEnd, isEndFinished, isMatchFinished,
  makeStone, matchWinner, scoreEnd, startEnd,
} from './match-state.js';
import {
  WEIGHT, anyStoneMoving, applyHogLineRule, launchStone, simulateShot, stepPhysics,
} from './physics.js';
import { DIFFICULTIES, chooseAiShot, describeAiIntent, suggestPlayerShot } from './ai-opponent.js';
import { drawSheet, makeCamera } from './render-sheet.js';
import {
  drawControlsPanel, drawEndResult, drawMatchResult, drawMenu, drawPaused, drawScoreboard,
} from './render-hud.js';
import { attachInput, buttonAt } from './input.js';
import { RinkAudio } from './audio.js';
import { applyShotScene } from './shot-scenes.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const state = {
  match: createMatch('club'),
  difficultyName: DIFFICULTIES.club.name,
  camera: makeCamera(),
  aim: { angle: 0, speed: WEIGHT.draw, curl: 1 },
  aimPath: null,
  needsAimPath: false,
  readyStone: null,
  activeStone: null,
  charging: false,
  chargeSpeed: WEIGHT.min,
  chargeDirection: 1,
  sweeping: false,
  sweepHeld: false,
  mouseSweepUntil: 0,
  particles: [],
  uiButtons: [],
  audio: new RinkAudio(),
  time: 0,
  paused: false,
  frozen: false,
  screen: 'menu',
  aiTimer: 0,
  aiPlan: null,
  liveScore: null,
  countingIds: [],
  skipCall: '',
  stonesBeforeDelivery: 0,
};

function announce(message) {
  state.match.message = message;
  if (statusLine) statusLine.textContent = message;
}

function prepareReadyStone() {
  state.skipCall = state.match.turnTeam === 'red' ? suggestPlayerShot(state.match) : '';
  state.readyStone = makeStone(state.match.turnTeam, SHEET.centerX, SHEET.hackY);
  state.aim.angle = 0;
  state.aim.speed = WEIGHT.draw;
  refreshAimPath();
}

function refreshAimPath() {
  if (state.match.phase !== 'aim' || state.match.turnTeam !== 'red') {
    state.aimPath = null;
    return;
  }
  const speed = state.charging ? state.chargeSpeed : state.aim.speed;
  const sim = simulateShot(
    state.match.stones, 'red', state.aim.angle, speed, state.aim.curl, makeStone,
  );
  state.aimPath = sim.path;
}

function beginMatch(difficulty) {
  state.match = createMatch(difficulty);
  state.difficultyName = DIFFICULTIES[difficulty].name;
  state.screen = 'playing';
  state.activeStone = null;
  state.particles = [];
  startEnd(state.match);
  announce(`End 1 — Blue throws first, you hold the hammer`);
  prepareReadyStone();
  maybeStartAiTurn();
}

function deliverStone(teamId, aimAngle, speed, curl) {
  state.opponentStonesBefore = state.match.stones.filter(
    (s) => !s.removed && s.team !== teamId,
  ).length;
  const stone = makeStone(teamId, SHEET.centerX, SHEET.hackY);
  launchStone(stone, aimAngle, speed, curl);
  state.match.stones.push(stone);
  state.match.thrown[teamId] += 1;
  state.activeStone = stone;
  state.readyStone = null;
  state.aimPath = null;
  state.match.phase = 'sliding';
  state.audio.releaseWhoosh();
}

function maybeStartAiTurn() {
  const match = state.match;
  if (state.screen !== 'playing' || match.phase !== 'aim' || match.turnTeam !== 'blue') return;
  state.aiPlan = chooseAiShot(match);
  state.aiTimer = 1.15;
  announce(describeAiIntent(state.aiPlan.kind));
  // Show Blue's intended line briefly before the delivery.
  const sim = simulateShot(match.stones, 'blue', state.aiPlan.aimAngle, state.aiPlan.speed, state.aiPlan.curl, makeStone);
  state.aimPath = sim.path;
  state.aim.curl = state.aiPlan.curl;
  state.aim.speed = state.aiPlan.speed;
  state.readyStone = makeStone('blue', SHEET.centerX, SHEET.hackY);
}

function settleAfterDelivery() {
  const match = state.match;
  const delivered = state.activeStone;
  const hogged = applyHogLineRule(delivered);
  if (hogged) {
    announce('Short of the hog line — stone removed');
  } else if (delivered && delivered.team === 'red') {
    // Immediate, honest feedback on the shot just played.
    const live = scoreEnd(match.stones);
    const blueLeft = match.stones.filter((s) => !s.removed && s.team === 'blue').length;
    if (delivered.touchedStone && blueLeft < state.opponentStonesBefore) {
      announce('Take-out made — Blue stone removed!');
    } else if (live.team === 'red') {
      announce(`Counting ${live.points} — nice weight`);
    } else if (live.team === 'blue') {
      announce('Blue still counts — answer with the next stone');
    } else {
      announce('House empty — draw one in');
    }
  }
  // The pad warms as the match tightens: late ends, close score.
  const closeness = 1 - Math.min(1, Math.abs(match.scores.red - match.scores.blue) / 4);
  const lateness = Math.min(1, match.endNumber / match.totalEnds);
  state.audio.setTension(closeness * lateness);
  state.activeStone = null;
  state.sweeping = false;
  state.audio.setIceLevel(0, false);

  if (isEndFinished(match)) {
    const result = finishEnd(match);
    state.countingIds = match.lastEndSummary.countingIds;
    if (result.team) state.audio.scoreChime(result.team);
    if (isMatchFinished(match)) {
      match.winner = matchWinner(match);
      match.phase = 'match-over';
      announce(match.winner === 'red' ? 'You win the bonspiel!' : 'Blue takes the bonspiel');
    } else {
      match.phase = 'end-over';
      announce(result.team
        ? `${result.team === 'red' ? 'Red' : 'Blue'} scores ${result.points} in end ${match.endNumber}`
        : `Blank end ${match.endNumber}`);
    }
    return;
  }
  advanceTurn(match);
  match.phase = 'aim';
  // Keep the shot feedback on screen; only announce Blue's turn plainly.
  if (match.turnTeam === 'blue') announce('Blue to throw');
  prepareReadyStone();
  maybeStartAiTurn();
}

function nextEnd() {
  const match = state.match;
  match.endNumber += 1;
  if (match.endNumber > match.totalEnds) match.totalEnds = match.endNumber;
  state.countingIds = [];
  startEnd(match);
  announce(`End ${match.endNumber} — ${match.turnTeam === 'red' ? 'you throw' : 'Blue throws'} first`);
  prepareReadyStone();
  maybeStartAiTurn();
}

function spawnSnowSpray(stone, dt) {
  if (!state.sweeping || !stone || stone.removed) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 30) return;
  const count = Math.round(dt * 90);
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: stone.x + (Math.random() - 0.5) * 44,
      y: stone.y - 26 + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 60,
      vy: -30 - Math.random() * 70,
      life: 0.55 + Math.random() * 0.4,
      size: 1.4 + Math.random() * 2.2,
    });
  }
}

function update(dt) {
  state.time += dt;
  const match = state.match;

  if (state.charging) {
    state.chargeSpeed += state.chargeDirection * dt * 235;
    if (state.chargeSpeed >= WEIGHT.max) {
      state.chargeSpeed = WEIGHT.max;
      state.chargeDirection = -1;
    }
    if (state.chargeSpeed <= WEIGHT.min) {
      state.chargeSpeed = WEIGHT.min;
      state.chargeDirection = 1;
    }
    refreshAimPath();
  }

  if (match.phase === 'aim' && match.turnTeam === 'blue' && state.aiPlan) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const plan = state.aiPlan;
      state.aiPlan = null;
      deliverStone('blue', plan.aimAngle, plan.speed, plan.curl);
    }
  }

  if (match.phase === 'sliding') {
    const active = state.activeStone;
    const playerSweeping = active && active.team === 'red'
      && (state.sweepHeld || performance.now() < state.mouseSweepUntil);
    // The CPU sweeps its own stone while it is still travelling well.
    const aiSweeping = active && active.team === 'blue'
      && Math.hypot(active.vx, active.vy) > 95 && active.y > SHEET.houseY + 40;
    state.sweeping = Boolean(playerSweeping || aiSweeping);

    // Fixed substeps keep the physics stable through collisions.
    const substeps = 3;
    for (let i = 0; i < substeps; i++) {
      const events = stepPhysics(match.stones, dt / substeps, {
        sweepingStone: state.sweeping ? active : null,
      });
      for (const hit of events.collisions) {
        if (hit.strength > 26) state.audio.clack(hit.strength);
      }
    }
    if (active && !active.removed && state.sweeping) {
      active.trail.push({ x: active.x, y: active.y - 24 });
      if (active.trail.length > 90) active.trail.shift();
      spawnSnowSpray(active, dt);
    }
    const speed = active && !active.removed ? Math.hypot(active.vx, active.vy) : 0;
    state.audio.setIceLevel(speed, state.sweeping);
    if (!anyStoneMoving(match.stones)) settleAfterDelivery();
  }

  state.particles = state.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.life > 0;
  });

  state.liveScore = scoreEnd(match.stones);
  if (match.phase !== 'end-over' && match.phase !== 'match-over') {
    state.countingIds = state.liveScore.counting.map((s) => s.id);
  }
}

function render() {
  ctx.fillStyle = '#0b1e33';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const backdrop = ctx.createRadialGradient(640, 330, 120, 640, 360, 820);
  backdrop.addColorStop(0, '#16324f');
  backdrop.addColorStop(1, '#081728');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawSheet(ctx, state);
  drawControlsPanel(ctx, state);
  drawScoreboard(ctx, state);

  if (state.screen === 'menu') drawMenu(ctx, state);
  else if (state.match.phase === 'end-over') drawEndResult(ctx, state);
  else if (state.match.phase === 'match-over') drawMatchResult(ctx, state);
  if (state.paused) drawPaused(ctx);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (!state.paused && !state.frozen && state.screen === 'playing') update(dt);
  if (state.needsAimPath) {
    state.needsAimPath = false;
    refreshAimPath();
  }
  if (state.frozen) {
    state.liveScore = scoreEnd(state.match.stones);
    if (state.match.phase !== 'end-over') {
      state.countingIds = state.liveScore.counting.map((s) => s.id);
    }
  }
  render();
  requestAnimationFrame(frame);
}

function handleButton(button) {
  if (!button) return false;
  if (button.id.startsWith('difficulty')) {
    state.audio.ensureStarted();
    beginMatch(button.difficulty);
    return true;
  }
  if (button.id.startsWith('curl')) {
    state.aim.curl = button.curl;
    refreshAimPath();
    return true;
  }
  return false;
}

attachInput(canvas, {
  onPointerMove(point, speed) {
    const match = state.match;
    if (match.phase === 'sliding' && speed > 650) {
      // Scrubbing the mouse fast in front of the stone also sweeps.
      state.mouseSweepUntil = performance.now() + 180;
    }
    if (state.screen !== 'playing' || match.phase !== 'aim' || match.turnTeam !== 'red') return;
    if (point.x > SHEET.left - 30 && point.x < SHEET.right + 30 && point.y < SHEET.hackY) {
      state.aim.angle = clamp(
        Math.atan2(point.x - SHEET.centerX, SHEET.hackY - point.y),
        -0.24,
        0.24,
      );
      refreshAimPath();
    }
  },
  onPointerDown(point) {
    state.audio.ensureStarted();
    if (handleButton(buttonAt(state.uiButtons, point))) return;
    const match = state.match;
    if (state.screen === 'menu') return;
    if (match.phase === 'end-over') { nextEnd(); return; }
    if (match.phase === 'match-over') { beginMatch(match.difficulty); return; }
    if (match.phase === 'sliding') { state.sweepHeld = true; return; }
    if (match.phase === 'aim' && match.turnTeam === 'red') {
      state.charging = true;
      state.chargeSpeed = WEIGHT.min;
      state.chargeDirection = 1;
    }
  },
  onPointerUp() {
    const match = state.match;
    state.sweepHeld = false;
    if (state.charging && match.phase === 'aim' && match.turnTeam === 'red') {
      state.charging = false;
      state.aim.speed = state.chargeSpeed;
      deliverStone('red', state.aim.angle, state.chargeSpeed, state.aim.curl);
    }
  },
  onKeyDown(code) {
    state.audio.ensureStarted();
    const match = state.match;
    if (code === 'KeyM') { state.audio.toggleMute(); return; }
    if (code === 'KeyP' && state.screen === 'playing') { state.paused = !state.paused; return; }
    if (state.screen === 'menu') {
      if (code === 'Digit1') beginMatch('rookie');
      if (code === 'Digit2') beginMatch('club');
      if (code === 'Digit3') beginMatch('champion');
      return;
    }
    if (code === 'KeyR') { beginMatch(match.difficulty); return; }
    if (match.phase === 'end-over' && code === 'Enter') { nextEnd(); return; }
    if (code === 'Space') state.sweepHeld = true;
    if (match.phase !== 'aim' || match.turnTeam !== 'red') return;
    if (code === 'KeyA') { state.aim.curl = -1; refreshAimPath(); }
    if (code === 'KeyD') { state.aim.curl = 1; refreshAimPath(); }
    if (code === 'ArrowLeft') { state.aim.angle = clamp(state.aim.angle - 0.008, -0.24, 0.24); refreshAimPath(); }
    if (code === 'ArrowRight') { state.aim.angle = clamp(state.aim.angle + 0.008, -0.24, 0.24); refreshAimPath(); }
    if (code === 'ArrowUp') { state.aim.speed = clamp(state.aim.speed + 7, WEIGHT.min, WEIGHT.max); refreshAimPath(); }
    if (code === 'ArrowDown') { state.aim.speed = clamp(state.aim.speed - 7, WEIGHT.min, WEIGHT.max); refreshAimPath(); }
    if (code === 'Enter') deliverStone('red', state.aim.angle, state.aim.speed, state.aim.curl);
  },
  onKeyUp(code) {
    if (code === 'Space') state.sweepHeld = false;
  },
});

// Screenshot scenes for the entry, and a normal menu otherwise.
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  state.screen = 'playing';
  applyShotScene(state, Number(shotParam));
  if (state.match.phase === 'aim') {
    state.readyStone = makeStone(state.match.turnTeam, SHEET.centerX, SHEET.hackY);
  }
} else {
  startEnd(state.match);
  prepareReadyStone();
}
requestAnimationFrame(frame);
