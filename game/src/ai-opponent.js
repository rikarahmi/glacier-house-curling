// The CPU skip. It does not follow a script: for every turn it simulates a
// spread of candidate deliveries — draws to different parts of the house,
// guards in front of it and take-outs on the player's counting stones — and
// plays the one whose simulated result leaves Blue best placed. Difficulty
// is the size of the delivery error added afterwards.
import { SHEET, distanceToButton, isInHouse } from './sheet-geometry.js';
import { makeStone, scoreEnd } from './match-state.js';
import { freeGuardZoneApplies, isInFreeGuardZone, simulateShot } from './physics.js';

// Difficulty is three human failings, tuned by simulating full matches
// against a modelled player (see KANDIDAT-REPO.md): delivery error, how
// noisily the skip judges which candidate is best, and how often a take-out
// is even spotted. Rookie must be beatable by a first-time player, Club a
// fair fight, Champion strong but never metronome-perfect.
export const DIFFICULTIES = {
  rookie: {
    id: 'rookie', name: 'Rookie', tagline: 'a gentle first game',
    aimError: 0.042, weightError: 30, judgementNoise: 26, takeoutVision: 0.35,
  },
  club: {
    id: 'club', name: 'Club', tagline: 'a fair fight',
    aimError: 0.015, weightError: 13, judgementNoise: 7, takeoutVision: 0.8,
  },
  champion: {
    id: 'champion', name: 'Champion', tagline: 'reads the ice cold',
    aimError: 0.005, weightError: 5, judgementNoise: 1.5, takeoutVision: 1,
  },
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
    // A weaker skip sometimes simply does not see the take-out.
    if (candidate.kind === 'takeout' && random() > difficulty.takeoutVision) continue;
    const sim = simulateShot(
      match.stones, 'blue', candidate.aimAngle, candidate.speed, candidate.curl, makeStone,
      match.thrown.blue,
    );
    const value = evaluatePosition(sim.stones, 'blue') + random() * difficulty.judgementNoise;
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

// The player's skip call: one readable suggestion before each red stone, so
// the decision (and its stakes) is always legible. It advises, never aims.
export function suggestPlayerShot(match) {
  const live = scoreEnd(match.stones);
  const redLeft = 4 - match.thrown.red;
  const lastStone = redLeft === 1;
  // Free-guard zone: a blue guard in front of the house is untouchable for
  // Red's first two stones, so the honest call is to draw around it.
  if (freeGuardZoneApplies(match.thrown.red)
    && match.stones.some((s) => s.team === 'blue' && isInFreeGuardZone(s))) {
    return 'Skip calls: free guard zone — draw around it';
  }
  if (!live.team) {
    return lastStone
      ? 'Skip calls: draw to the button — last stone'
      : 'Skip calls: draw into the house';
  }
  if (live.team === 'blue') {
    if (live.points >= 2) return 'Skip calls: take out the counting stone';
    return lastStone
      ? 'Skip calls: draw closer than Blue, or hit it out'
      : 'Skip calls: draw around the guard';
  }
  // Red is counting: protect it, or build on it with the hammer.
  if (match.hammerTeam === 'red' && lastStone) {
    return `Skip calls: counting ${live.points} — draw for one more`;
  }
  return live.points >= 2
    ? 'Skip calls: guard the house, protect the count'
    : 'Skip calls: guard in front of your stone';
}
