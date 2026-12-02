// Pointer and keyboard input, in the game's logical coordinates. main.js hit-tests the
// rectangles render.js draws; this file only reports where the player points and clicks.

export function createInput(canvas, toLogical) {
  const pointer = { x: 0, y: 0, inside: false };
  let click = null;
  const keys = new Set();

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { pointer.inside = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    click = { x: p.x, y: p.y };
    pointer.x = p.x; pointer.y = p.y; pointer.inside = true;
  });
  window.addEventListener('keydown', (event) => { keys.add(event.key); });
  window.addEventListener('keyup', (event) => { keys.delete(event.key); });

  return {
    pointer,
    /** The click since the last call, or null; each click is handed out once. */
    takeClick() { const c = click; click = null; return c; },
    /** True once per press of `key` (consumed on read, so held keys do not repeat). */
    pressed(key) {
      if (!keys.has(key)) return false;
      keys.delete(key);
      return true;
    },
  };
}
