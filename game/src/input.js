// Input: keyboard (WASD/arrows, Shift, E, Space, M, F, N, Esc, Enter),
// mouse (click to swing toward the cursor, wheel to zoom, click a lit shrine
// on the map to fast-travel), and touch (left-half joystick, right buttons).
// Produces one plain input object per frame for the engine.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    moveX: 0, moveY: 0, sprint: false,
    interactPressed: false, attackPressed: false, attackDir: null,
    mapPressed: false, whistlePressed: false, confirmPressed: false,
    zoomDelta: 0,
  };
  const touch = {
    active: false, joyId: null, joyBaseX: 0, joyBaseY: 0, joyX: 0, joyY: 0,
  };

  const GAME_KEYS = new Set([
    'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ',
  ]);

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (GAME_KEYS.has(key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(key);
    if (key === 'e') input.interactPressed = true;
    if (key === ' ') input.attackPressed = true;
    if (key === 'm') input.mapPressed = true;
    if (key === 'escape') hooks.onEscape();
    if (key === 'f') input.whistlePressed = true;
    if (key === 'n') hooks.onMute();
    if (key === 'enter') input.confirmPressed = true;
    hooks.onAnyGesture();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    hooks.onAnyGesture();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (hooks.onClick(x, y)) return; // title start, map fast-travel, etc.
    input.attackPressed = true;
    input.attackDir = hooks.screenToWorldAngle(x, y);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.zoomDelta += e.deltaY < 0 ? 1 : -1;
  }, { passive: false });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    hooks.onAnyGesture();
    touch.active = true;
    const rect = canvas.getBoundingClientRect();
    for (const t of e.changedTouches) {
      const x = t.clientX - rect.left, y = t.clientY - rect.top;
      if (hooks.onClick(x, y)) continue;
      if (x < rect.width * 0.45 && touch.joyId === null) {
        touch.joyId = t.identifier;
        touch.joyBaseX = x; touch.joyBaseY = y;
        touch.joyX = 0; touch.joyY = 0;
      } else if (x > rect.width - 130 && y > rect.height - 240 && y < rect.height - 150) {
        input.mapPressed = true;
      } else if (x > rect.width - 130 && y >= rect.height - 150) {
        input.attackPressed = true;
      } else if (x > rect.width - 220 && y > rect.height - 130) {
        input.interactPressed = true;
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    for (const t of e.changedTouches) {
      if (t.identifier !== touch.joyId) continue;
      const dx = (t.clientX - rect.left - touch.joyBaseX) / 52;
      const dy = (t.clientY - rect.top - touch.joyBaseY) / 52;
      const len = Math.hypot(dx, dy);
      const k = len > 1 ? 1 / len : 1;
      touch.joyX = dx * k;
      touch.joyY = dy * k;
    }
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.joyId) {
        touch.joyId = null;
        touch.joyX = 0; touch.joyY = 0;
      }
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  return {
    touch,
    /** Fold held keys and the joystick into the frame's input, then clear edges. */
    poll() {
      let mx = 0, my = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (touch.joyId !== null) { mx += touch.joyX; my += touch.joyY; }
      input.moveX = mx;
      input.moveY = my;
      input.sprint = keys.has('shift');
      const frame = { ...input };
      input.interactPressed = false;
      input.attackPressed = false;
      input.attackDir = null;
      input.mapPressed = false;
      input.whistlePressed = false;
      input.confirmPressed = false;
      input.zoomDelta = 0;
      return frame;
    },
  };
}
