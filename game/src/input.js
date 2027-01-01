// Mouse and keyboard input, translated into logical 1280x720 coordinates so
// the game logic never cares how large the browser window is.
import { VIEW } from './sheet-geometry.js';

export function attachInput(canvas, handlers) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  let lastMove = null;
  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event);
    const now = performance.now();
    let speed = 0;
    if (lastMove) {
      const dt = Math.max(1, now - lastMove.time) / 1000;
      speed = Math.hypot(point.x - lastMove.x, point.y - lastMove.y) / dt;
    }
    lastMove = { ...point, time: now };
    handlers.onPointerMove(point, speed);
  });
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    handlers.onPointerDown(toLogical(event));
  });
  canvas.addEventListener('pointerup', (event) => {
    handlers.onPointerUp(toLogical(event));
  });

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) handlers.onKeyDown(event.code);
  });
  window.addEventListener('keyup', (event) => handlers.onKeyUp(event.code));
}

export function buttonAt(buttons, point) {
  return buttons.find(
    (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h,
  ) || null;
}
