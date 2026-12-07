// Mouse and keyboard input, translated into game coordinates.
// The canvas is a fixed 1280x720 logical field scaled to the window, so
// every pointer position is mapped back through the same scale the
// renderer uses. Hovering a hotspot or examinable reports what it is;
// clicking the floor walks Wren there; Tab cycles the hotspots so the
// whole game is playable from the keyboard alone.

import { EXAMINABLES, FIELD, HOTSPOTS } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const HOTSPOT_ORDER = ['lamp', 'chest', 'gull'];

export function createInput(canvas, hooks) {
  const state = {
    mouseX: FIELD.width / 2,
    mouseY: FIELD.height / 2,
    hover: null, // { kind: 'hotspot'|'examinable', id } or null
    focusIndex: -1, // keyboard focus into HOTSPOT_ORDER, -1 = none
    mouseDown: false,
  };

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  // Nearest pickable thing under the point, hotspots first (they are the
  // things the game is about), examinables second.
  function pickAt(x, y) {
    for (const id of HOTSPOT_ORDER) {
      const h = HOTSPOTS[id];
      const dx = x - h.x, dy = y - h.y;
      if (dx * dx + dy * dy <= h.r * h.r) return { kind: 'hotspot', id };
    }
    for (const id of Object.keys(EXAMINABLES)) {
      const e = EXAMINABLES[id];
      const dx = x - e.x, dy = y - e.y;
      if (dx * dx + dy * dy <= e.r * e.r) return { kind: 'examinable', id };
    }
    return null;
  }

  function refreshHover() {
    state.hover = pickAt(state.mouseX, state.mouseY);
    updateCursor();
  }

  function updateCursor() {
    if (state.focusIndex >= 0) { canvas.style.cursor = 'pointer'; return; }
    canvas.style.cursor = state.hover ? 'pointer' : 'default';
  }

  // The floating label the renderer draws beside the cursor: the verb for
  // the thing under the mouse, or the selected item's name when the player
  // is carrying one to use.
  function hoverLabel(selectedItem) {
    if (state.focusIndex >= 0) {
      const h = HOTSPOTS[HOTSPOT_ORDER[state.focusIndex]];
      return selectedItem ? `Use ${selectedItem.name} on ${h.name}` : h.verb;
    }
    if (!state.hover) return selectedItem ? `Use ${selectedItem.name}…` : '';
    if (state.hover.kind === 'hotspot') {
      const h = HOTSPOTS[state.hover.id];
      return selectedItem ? `Use ${selectedItem.name} on ${h.name}` : h.verb;
    }
    return `Look at ${EXAMINABLES[state.hover.id].name}`;
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event.clientX, event.clientY);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.focusIndex = -1;
    refreshHover();
  });

  canvas.addEventListener('pointerdown', (event) => {
    state.mouseDown = true;
    const p = toGame(event.clientX, event.clientY);
    state.mouseX = p.x;
    state.mouseY = p.y;
    hooks.onPointerDown(pickAt(p.x, p.y), p);
  });

  canvas.addEventListener('pointerup', () => { state.mouseDown = false; });

  canvas.addEventListener('pointerleave', () => {
    state.hover = null;
    updateCursor();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      state.focusIndex = (state.focusIndex + 1) % HOTSPOT_ORDER.length;
      updateCursor();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (state.focusIndex >= 0) {
        hooks.onHotspotKey(HOTSPOT_ORDER[state.focusIndex]);
      } else {
        hooks.onAction(ACTION_CONFIRM);
      }
      return;
    }
    if (event.key === 'Escape') { hooks.onAction(ACTION_PAUSE); return; }
    if (event.key === 'r' || event.key === 'R') { hooks.onAction(ACTION_RESTART); return; }
    if (event.key === 'm' || event.key === 'M') { hooks.onAction(ACTION_MUTE); return; }
    if (event.key === '1') { hooks.onSelectItem(0); return; }
    if (event.key === '2') { hooks.onSelectItem(1); return; }
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      hooks.onWalkKey(-1);
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      hooks.onWalkKey(1);
      return;
    }
  });

  return {
    state,
    hoverLabel,
    refreshHover,
    clearFocus() { state.focusIndex = -1; updateCursor(); },
  };
}
