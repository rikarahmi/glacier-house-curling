// Match state: ends, hammer, throwing order and real curling scoring.
import { MATCH, TEAMS, distanceToButton, isInHouse, otherTeam } from './sheet-geometry.js';

let nextStoneId = 1;

export function makeStone(teamId, x, y) {
  return {
    id: nextStoneId++,
    team: teamId,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
    moving: false,
    delivered: false,
    touchedStone: false,
    crossedHogLine: false,
    removed: false,
    trail: [],
  };
}

export function createMatch(difficulty) {
  return {
    difficulty,
    endNumber: 1,
    totalEnds: MATCH.ends,
    hammerTeam: 'red',
    scores: { red: 0, blue: 0 },
    endScores: [],
    stones: [],
    thrown: { red: 0, blue: 0 },
    turnTeam: 'blue',
    phase: 'aim',
    message: '',
    lastEndSummary: null,
    winner: null,
  };
}

export function startEnd(match) {
  match.stones = [];
  match.thrown = { red: 0, blue: 0 };
  // The team without the hammer throws first; the hammer team throws last.
  match.turnTeam = otherTeam(match.hammerTeam);
  match.phase = 'aim';
  match.message = `End ${match.endNumber} — ${TEAMS[match.turnTeam].name} to throw`;
}

export function stonesRemaining(match, teamId) {
  return MATCH.stonesPerTeam - match.thrown[teamId];
}

export function isEndFinished(match) {
  return match.thrown.red >= MATCH.stonesPerTeam && match.thrown.blue >= MATCH.stonesPerTeam;
}

export function advanceTurn(match) {
  if (isEndFinished(match)) return false;
  const next = otherTeam(match.turnTeam);
  if (stonesRemaining(match, next) > 0) {
    match.turnTeam = next;
  }
  return true;
}

// Real curling scoring: only the team with the stone closest to the button
// scores, one point for each of its stones that beats the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => !s.removed && isInHouse(s));
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const sorted = [...inHouse].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const scoringTeam = sorted[0].team;
  const counting = [];
  for (const stone of sorted) {
    if (stone.team !== scoringTeam) break;
    counting.push(stone);
  }
  return { team: scoringTeam, points: counting.length, counting };
}

export function finishEnd(match) {
  const result = scoreEnd(match.stones);
  match.endScores.push({
    end: match.endNumber,
    red: result.team === 'red' ? result.points : 0,
    blue: result.team === 'blue' ? result.points : 0,
  });
  if (result.team) {
    match.scores[result.team] += result.points;
    // Hammer passes to the team that did not score; a blank end keeps it.
    match.hammerTeam = otherTeam(result.team);
  }
  match.lastEndSummary = {
    end: match.endNumber,
    team: result.team,
    points: result.points,
    countingIds: result.counting.map((s) => s.id),
  };
  return result;
}

export function isMatchFinished(match) {
  if (match.endNumber < match.totalEnds) return false;
  if (match.endNumber === match.totalEnds && match.scores.red === match.scores.blue) {
    return false; // tied after the last end: play a deciding extra end
  }
  return true;
}

export function matchWinner(match) {
  if (match.scores.red === match.scores.blue) return null;
  return match.scores.red > match.scores.blue ? 'red' : 'blue';
}

export function describeScore(match) {
  return `Red ${match.scores.red} — ${match.scores.blue} Blue`;
}
