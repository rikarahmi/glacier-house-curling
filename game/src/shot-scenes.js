// Deterministic staged scenes for the entry screenshots (?shot=1..4). Each
// scene is a real game state rendered by the normal renderer — nothing is
// composited or edited afterwards. The cover is the deciding moment of the
// match in house-cam view: final end, one point in it, the red hammer stone
// being swept toward the button with stones from both teams in the house,
// brush trail behind it, and the scoreboard showing end, hammer and score.
import { SHEET } from './sheet-geometry.js';
import { makeStone } from './match-state.js';
import { houseCamera } from './render-sheet.js';

function placedStone(teamId, x, y, angle = 0.4) {
  const stone = makeStone(teamId, x, y);
  stone.delivered = true;
  stone.crossedHogLine = true;
  stone.angle = angle;
  return stone;
}

function curvedTrail(fromX, fromY, toY, bend) {
  const points = [];
  const steps = 90;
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
    // The deciding stone of the match, house-cam: end 4 of 4, Blue leads
    // 6–5 and counts one in the house; Red's hammer stone is being swept
    // home — score one to tie, two to win the bonspiel.
    match.endNumber = 4;
    match.scores = { red: 5, blue: 6 };
    match.endScores = [
      { end: 1, red: 2, blue: 0 },
      { end: 2, red: 1, blue: 3 },
      { end: 3, red: 2, blue: 3 },
    ];
    match.hammerTeam = 'red';
    match.turnTeam = 'red';
    match.thrown = { red: 4, blue: 4 };
    match.phase = 'sliding';
    match.message = 'Hammer stone — for the win!';
    match.stones = houseStones();
    const active = placedStone('red', SHEET.centerX - 16, 348, 0.9);
    active.vx = 14;
    active.vy = -158;
    active.spin = 1;
    active.moving = true;
    active.trail = curvedTrail(active.x, active.y, SHEET.hackY - 6, -46);
    match.stones.push(active);
    state.activeStone = active;
    state.sweeping = true;
    state.aim.speed = 244;
    state.cameraMode = 'house';
    state.camera = houseCamera(278);
  } else if (shotNumber === 2) {
    // Opening stones with the free-guard zone live: Blue's guard in front
    // of the house cannot be knocked out yet, so Red draws around it.
    match.endNumber = 1;
    match.scores = { red: 0, blue: 0 };
    match.endScores = [];
    match.hammerTeam = 'red';
    match.turnTeam = 'red';
    match.thrown = { red: 1, blue: 2 };
    match.phase = 'aim';
    match.message = 'Red to throw — draw around the guard';
    match.stones = [
      placedStone('blue', SHEET.houseX + 4, SHEET.houseY - 8, 0.7),
      placedStone('red', SHEET.houseX - 52, SHEET.houseY + 34, -0.9),
      placedStone('blue', SHEET.houseX - 12, 278, 1.4),
    ];
    state.aim.angle = 0.1;
    state.aim.speed = 238;
    state.aim.curl = -1;
    state.skipCall = 'Skip calls: free guard zone — draw around it';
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
    // The moment banner mid-animation, as it appears in play.
    state.moment = {
      title: 'HAMMER STONE',
      subtitle: 'Blue sweeps for the bonspiel',
      team: 'blue',
      startedAt: state.time - 0.35,
      duration: 2.6,
    };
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
    state.moment = {
      title: 'RED SCORES 2',
      subtitle: 'End 3 — hammer passes to Blue',
      team: 'red',
      startedAt: state.time - 0.35,
      duration: 2.6,
    };
  }
}
