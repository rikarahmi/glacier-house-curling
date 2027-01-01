// Stone physics: ice friction, the curl that grows as a stone slows down,
// sweeping that stretches the slide and straightens the line, and elastic
// stone-to-stone collisions for take-outs, raises and guards.
import { SHEET, STONE_RADIUS, clamp, isInHouse } from './sheet-geometry.js';

export const ICE = {
  friction: 54, // px/s^2 of deceleration on unswept ice
  sweptFriction: 39, // sweeping warms the ice, so the stone runs farther
  stopSpeed: 4,
  restitution: 0.94,
};

// Delivery weight is expressed as a launch speed. A draw to the house needs
// roughly 235 px/s from the hack; a firm take-out is well above 330.
export const WEIGHT = { min: 150, draw: 238, max: 430 };

export function launchStone(stone, aimAngle, speed, curlDirection) {
  stone.vx = Math.sin(aimAngle) * speed;
  stone.vy = -Math.cos(aimAngle) * speed;
  stone.spin = curlDirection;
  stone.moving = true;
  stone.delivered = true;
  stone.touchedStone = false;
  stone.crossedHogLine = false;
  stone.trail = [];
}

function curlAcceleration(speed, spin, sweeping) {
  // The lateral curl is gentle at delivery speed and bites as the stone
  // slows, which is what makes a draw bend late into the house.
  const strength = clamp(2500 / (speed + 85), 3.5, 25);
  return spin * strength * (sweeping ? 0.32 : 1);
}

export function stepPhysics(stones, dt, options = {}) {
  const sweepingStone = options.sweepingStone || null;
  const events = { collisions: [] };

  for (const stone of stones) {
    if (stone.removed || !stone.moving) continue;
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed <= ICE.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      continue;
    }
    const sweeping = stone === sweepingStone;
    // As a stone dies it settles: friction ramps up at walking pace so it
    // eases to rest instead of stopping with a visible step.
    const settle = speed < 42 ? 1 + (42 - speed) / 42 : 1;
    const friction = (sweeping ? ICE.sweptFriction : ICE.friction) * settle;
    const decel = Math.min(friction * dt, speed);
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    stone.vx -= ux * decel;
    stone.vy -= uy * decel;

    // Curl acts across the direction of travel, signed by the rotation.
    const curl = curlAcceleration(speed, stone.spin, sweeping);
    stone.vx += -uy * curl * dt;
    stone.vy += ux * curl * dt;

    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * (0.6 + speed / 260);

    if (stone.delivered && stone.y < SHEET.hogLineY) stone.crossedHogLine = true;

    // Stones that leave the sheet are out of play.
    if (stone.x < SHEET.left - 6 || stone.x > SHEET.right + 6 || stone.y < SHEET.top - 10) {
      stone.removed = true;
      stone.moving = false;
      stone.vx = 0;
      stone.vy = 0;
    }
  }

  resolveStoneCollisions(stones, events);
  return events;
}

export function resolveStoneCollisions(stones, events = { collisions: [] }) {
  const live = stones.filter((s) => !s.removed);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never sink into each other.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const relative = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relative <= 0) continue;
      const impulse = relative * ICE.restitution;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = Math.hypot(a.vx, a.vy) > ICE.stopSpeed;
      b.moving = Math.hypot(b.vx, b.vy) > ICE.stopSpeed;
      // A struck stone keeps a little of the striker's rotation.
      b.spin = clamp(b.spin + a.spin * 0.35, -1, 1);
      if (a.delivered) a.touchedStone = true;
      if (b.delivered) b.touchedStone = true;
      events.collisions.push({ a, b, strength: relative });
    }
  }
  return events;
}

export function anyStoneMoving(stones) {
  return stones.some((s) => !s.removed && s.moving);
}

// Hog-line rule, simplified for the game: a delivered stone that stops short
// of the far hog line without touching another stone is taken off.
export function applyHogLineRule(deliveredStone) {
  if (!deliveredStone || deliveredStone.removed) return false;
  if (!deliveredStone.crossedHogLine && !deliveredStone.touchedStone) {
    deliveredStone.removed = true;
    return true;
  }
  return false;
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

// Free-guard zone, the real curling rule scaled to four stones a team: while
// a team is delivering one of its first two stones, an opponent guard sitting
// between the hog line and the tee line (outside the house) may be moved but
// may not be removed from play. Knock one out anyway and the guard is put
// back where it was, every displaced stone is restored, and the delivered
// stone is taken off — exactly the price the real rule charges. This is what
// makes the opening stones a plan instead of a take-out contest.
export function isInFreeGuardZone(stone) {
  return !stone.removed
    && stone.y > SHEET.teeLineY
    && stone.y < SHEET.hogLineY
    && !isInHouse(stone);
}

export function freeGuardZoneApplies(thrownBeforeDelivery) {
  return thrownBeforeDelivery < 2;
}

export function snapshotStones(stones) {
  return stones.map((s) => ({ id: s.id, x: s.x, y: s.y, removed: s.removed }));
}

// Returns true when the delivery broke the free-guard-zone rule (and has
// been undone). `snapshot` is the stone layout before the delivery.
export function applyFreeGuardZoneRule(stones, deliveredStone, thrownBeforeDelivery, snapshot) {
  if (!deliveredStone || !freeGuardZoneApplies(thrownBeforeDelivery) || !snapshot) {
    return false;
  }
  const before = new Map(snapshot.map((s) => [s.id, s]));
  const guardKnockedOut = stones.some((stone) => {
    if (stone.team === deliveredStone.team || stone.id === deliveredStone.id) return false;
    const was = before.get(stone.id);
    if (!was || was.removed) return false;
    const wasGuard = was.y > SHEET.teeLineY && was.y < SHEET.hogLineY
      && Math.hypot(was.x - SHEET.houseX, was.y - SHEET.houseY)
        > SHEET.houseRadius + STONE_RADIUS * 0.55;
    return wasGuard && stone.removed;
  });
  if (!guardKnockedOut) return false;
  // Restore every stone the delivery displaced; remove the delivered stone.
  for (const stone of stones) {
    const was = before.get(stone.id);
    if (was) {
      stone.x = was.x;
      stone.y = was.y;
      stone.removed = was.removed;
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    }
  }
  deliveredStone.removed = true;
  deliveredStone.moving = false;
  deliveredStone.vx = 0;
  deliveredStone.vy = 0;
  return true;
}

// Runs a whole delivery on cloned stones. The AI uses this to weigh draws,
// guards and take-outs; the aim preview uses it to draw the ghost line. The
// free-guard-zone rule is enforced inside the simulation (pass how many
// stones the delivering team has already thrown), so the CPU skip can never
// "choose" a take-out the rules would undo, and the player's ghost line
// shows the same restored result they would actually get.
export function simulateShot(stones, teamId, aimAngle, speed, curlDirection, makeStoneFn, thrownBeforeDelivery = 99) {
  const sim = cloneStones(stones);
  const snapshot = snapshotStones(sim);
  const delivered = makeStoneFn(teamId, SHEET.centerX, SHEET.hackY);
  launchStone(delivered, aimAngle, speed, curlDirection);
  sim.push(delivered);
  const path = [{ x: delivered.x, y: delivered.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 14; step++) {
    stepPhysics(sim, dt, {});
    if (step % 4 === 0 && !delivered.removed) path.push({ x: delivered.x, y: delivered.y });
    if (!anyStoneMoving(sim)) break;
  }
  const freeGuardViolation = applyFreeGuardZoneRule(
    sim, delivered, thrownBeforeDelivery, snapshot,
  );
  if (!freeGuardViolation) applyHogLineRule(delivered);
  return { stones: sim, delivered, path, freeGuardViolation };
}
