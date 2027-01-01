// The CPU skip. It does not follow a script: for every turn it simulates a
// spread of candidate deliveries — draws to different parts of the house,
// guards in front of it and take-outs on the player's counting stones — and
// plays the one whose simulated result leaves Blue best placed. Difficulty
// is the size of the delivery error added afterwards.
import { SHEET, distanceToButton, isInHouse } from './sheet-geometry.js';
import { makeStone, scoreEnd } from './match-state.js';
import { simulateShot } from './physics.js';

export const DIFFICULTIES = {
  rookie: { id: 'rookie', name: 'Rookie', aimError: 0.016, weightError: 16 },
  club: { id: 'club', name: 'Club', aimError: 0.007, weightError: 8 },
  champion: { id: 'champion', name: 'Champion', aimError: 0.0028, weightError: 3.5 },
};

function aimAngleAt(targetX) {
  // Angle from straight up the sheet, positive toward the right.
  return Math.atan2(targetX - SHEET.centerX, SHEET.hackY - SHEET.houseY);
}

function evaluatePosition(stones, teamId) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === teamId) value += 30 + result.points * 22;
  if (result.team && result.team !== teamId) value -= 30 + result.points * 22;
  for (const stone of stones) {
    if (stone.removed) continue;
    const dist = distanceToButton(stone);
    if (isInHouse(stone)) {
      value += stone.team === teamId ? Math.max(0, 18 - dist / 8) : -Math.max(0, 18 - dist / 8);
    } else if (stone.y > SHEET.houseY && stone.y < SHEET.hogLineY + 90) {
      // A guard sitting in front of the house is worth something.
      value += stone.team === teamId ? 3.5 : -3.5;
    }
  }
  return value;
}

function candidateShots(match) {
  const candidates = [];
  // Draws: finish on the button, either side of it, or deep in the house.
  const drawTargets = [
    { x: SHEET.houseX, speed: 238, kind: 'draw' },
    { x: SHEET.houseX - 44, speed: 244, kind: 'draw' },
    { x: SHEET.houseX + 44, speed: 244, kind: 'draw' },
    { x: SHEET.houseX - 20, speed: 256, kind: 'draw' },
    { x: SHEET.houseX + 20, speed: 256, kind: 'draw' },
    { x: SHEET.houseX, speed: 224, kind: 'draw' },
  ];
  // Guards: stop in front of the house to protect a counting stone.
  const guardTargets = [
    { x: SHEET.houseX, speed: 196, kind: 'guard' },
    { x: SHEET.houseX - 38, speed: 202, kind: 'guard' },
    { x: SHEET.houseX + 38, speed: 202, kind: 'guard' },
  ];
  for (const target of [...drawTargets, ...guardTargets]) {
    for (const curl of [-1, 1]) {
      // Aim off to the side the stone will curl away from.
      candidates.push({
        kind: target.kind,
        aimAngle: aimAngleAt(target.x - curl * 34),
        speed: target.speed,
        curl,
      });
    }
  }
  // Take-outs and raises on every red stone that matters.
  for (const stone of match.stones) {
    if (stone.removed || stone.team !== 'red') continue;
    if (!isInHouse(stone) && stone.y > SHEET.hogLineY) continue;
    for (const speed of [318, 352, 392]) {
      for (const curl of [-1, 1]) {
        candidates.push({
          kind: 'takeout',
          aimAngle: Math.atan2(stone.x - curl * 10 - SHEET.centerX, SHEET.hackY - stone.y),
          speed,
          curl,
        });
      }
    }
  }
  return candidates;
}

export function chooseAiShot(match, random = Math.random) {
  const difficulty = DIFFICULTIES[match.difficulty] || DIFFICULTIES.club;
  let best = null;
  for (const candidate of candidateShots(match)) {
    const sim = simulateShot(
      match.stones, 'blue', candidate.aimAngle, candidate.speed, candidate.curl, makeStone,
    );
    const value = evaluatePosition(sim.stones, 'blue') + random() * 1.5;
    if (!best || value > best.value) best = { ...candidate, value };
  }
  // Delivery error: the skip is human, more so on the lower settings.
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  return {
    kind: best.kind,
    aimAngle: best.aimAngle + gauss() * difficulty.aimError,
    speed: best.speed + gauss() * difficulty.weightError,
    curl: best.curl,
  };
}

export function describeAiIntent(kind) {
  if (kind === 'takeout') return 'Blue calls the take-out…';
  if (kind === 'guard') return 'Blue puts up a guard…';
  return 'Blue draws toward the house…';
}
