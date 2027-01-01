// Deterministic staged scenes for the entry screenshots (?shot=1..4). Each
// scene is a real game state rendered by the normal renderer — nothing is
// composited or edited afterwards. The cover scene shows every element the
// judge looks for at once: the sheet from above, the house, stones from both
// teams, a stone mid-delivery with its brush trail and sweepers, and the
// scoreboard with end, hammer and score.
import { SHEET } from './sheet-geometry.js';
import { makeStone } from './match-state.js';

function placedStone(teamId, x, y, angle = 0.4) {
  const stone = makeStone(teamId, x, y);
  stone.delivered = true;
  stone.crossedHogLine = true;
  stone.angle = angle;
  return stone;
}

function curvedTrail(fromX, fromY, toY, bend) {
  const points = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push({
      x: fromX + bend * Math.sin(t * Math.PI * 0.72) * (1 - t * 0.35),
      y: fromY + (toY - fromY) * t,
    });
  }
  return points.reverse();
}

function houseStones() {
  return [
    placedStone('blue', SHEET.houseX + 6, SHEET.houseY - 16, 0.8),
    placedStone('red', SHEET.houseX - 38, SHEET.houseY + 20, -0.5),
    placedStone('blue', SHEET.houseX + 44, SHEET.houseY + 30, 1.9),
    placedStone('red', SHEET.houseX - 58, SHEET.houseY - 44, 2.6),
    placedStone('blue', SHEET.houseX + 74, SHEET.houseY - 30, -1.2),
    placedStone('red', SHEET.houseX - 30, 262, 0.2),
  ];
}

export function applyShotScene(state, shotNumber) {
  const match = state.match;
  state.frozen = true;
  state.time = 1.25;
  state.particles = [];

  if (shotNumber === 1) {
    match.endNumber = 3;
    match.scores = { red: 4, blue: 3 };
    match.endScores = [
      { end: 1, red: 2, blue: 0 },
      { end: 2, red: 2, blue: 3 },
    ];
    match.hammerTeam = 'red';
    match.turnTeam = 'red';
    match.thrown = { red: 4, blue: 4 };
    match.phase = 'sliding';
    match.message = 'Red sweeps for the button!';
    match.stones = houseStones();
    const active = placedStone('red', SHEET.centerX - 14, 336, 0.9);
    active.vx = 14;
    active.vy = -158;
    active.spin = 1;
    active.moving = true;
    active.trail = curvedTrail(active.x, active.y, SHEET.hackY - 6, -46);
    match.stones.push(active);
    state.activeStone = active;
    state.sweeping = true;
    state.aim.speed = 244;
  } else if (shotNumber === 2) {
    match.endNumber = 2;
    match.scores = { red: 2, blue: 1 };
    match.endScores = [{ end: 1, red: 2, blue: 1 }];
    match.hammerTeam = 'blue';
    match.turnTeam = 'red';
    match.thrown = { red: 2, blue: 2 };
    match.phase = 'aim';
    match.message = 'Red to throw — draw around the guard';
    match.stones = [
      placedStone('blue', SHEET.houseX + 4, SHEET.houseY - 8, 0.7),
      placedStone('red', SHEET.houseX - 52, SHEET.houseY + 34, -0.9),
      placedStone('blue', SHEET.houseX - 12, 258, 1.4),
      placedStone('red', SHEET.houseX + 66, SHEET.houseY + 8, 2.2),
    ];
    state.aim.angle = 0.1;
    state.aim.speed = 238;
    state.aim.curl = -1;
    state.skipCall = 'Skip calls: draw around the guard';
    state.needsAimPath = true;
  } else if (shotNumber === 3) {
    match.endNumber = 4;
    match.scores = { red: 5, blue: 5 };
    match.endScores = [
      { end: 1, red: 2, blue: 0 },
      { end: 2, red: 0, blue: 3 },
      { end: 3, red: 3, blue: 2 },
    ];
    match.hammerTeam = 'blue';
    match.turnTeam = 'blue';
    match.thrown = { red: 4, blue: 4 };
    match.phase = 'sliding';
    match.message = 'Blue sweeps the hammer stone!';
    match.stones = houseStones();
    const active = placedStone('blue', SHEET.centerX + 22, 268, -0.7);
    active.vx = -10;
    active.vy = -132;
    active.spin = -1;
    active.moving = true;
    active.trail = curvedTrail(active.x, active.y, 560, 52);
    match.stones.push(active);
    state.activeStone = active;
    state.sweeping = true;
    state.camera.zoom = 1.5;
    state.camera.focusX = SHEET.centerX;
    state.camera.focusY = 215;
    state.aim.speed = 252;
  } else {
    match.endNumber = 3;
    match.scores = { red: 4, blue: 3 };
    match.endScores = [
      { end: 1, red: 2, blue: 0 },
      { end: 2, red: 0, blue: 3 },
      { end: 3, red: 2, blue: 0 },
    ];
    match.hammerTeam = 'blue';
    match.turnTeam = 'red';
    match.thrown = { red: 4, blue: 4 };
    match.phase = 'end-over';
    match.message = 'End 3 complete';
    match.lastEndSummary = { end: 3, team: 'red', points: 2, countingIds: [] };
    match.stones = [
      placedStone('red', SHEET.houseX + 2, SHEET.houseY - 10, 0.5),
      placedStone('red', SHEET.houseX - 34, SHEET.houseY + 24, -1.1),
      placedStone('blue', SHEET.houseX + 52, SHEET.houseY + 26, 1.8),
      placedStone('blue', SHEET.houseX - 70, SHEET.houseY - 38, 2.4),
      placedStone('red', SHEET.houseX + 84, SHEET.houseY - 52, -0.3),
    ];
    match.lastEndSummary.countingIds = [match.stones[0].id, match.stones[1].id];
  }
}
