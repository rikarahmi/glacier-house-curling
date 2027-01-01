// Sheet geometry and shared constants for Glacier House.
// The whole game is drawn on one 1280x720 canvas: a top-down curling sheet in
// the middle, a help panel on the left and the scoreboard on the right.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 430,
  right: 850,
  top: 16,
  bottom: 704,
  centerX: 640,
  houseX: 640,
  houseY: 152,
  houseRadius: 112,
  hackY: 648,
  hogLineY: 292,
  backLineY: 34,
  teeLineY: 152,
};

export const STONE_RADIUS = 16;

export const TEAMS = {
  red: { id: 'red', name: 'Red', label: 'YOU', main: '#d63a2f', dark: '#8f1f16', light: '#ff8a7a' },
  blue: { id: 'blue', name: 'Blue', label: 'CPU', main: '#2563c9', dark: '#143a7d', light: '#8ab6ff' },
};

export const MATCH = {
  ends: 4,
  stonesPerTeam: 4,
};

export function otherTeam(teamId) {
  return teamId === 'red' ? 'blue' : 'red';
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function isInHouse(stone) {
  return distanceToButton(stone) <= SHEET.houseRadius + STONE_RADIUS * 0.55;
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
