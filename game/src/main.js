// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and end.
//
// ?seed=N fixes the scene's decoration. ?shot=cover|title|mid|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { FIELD } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createWorld, SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const audio = createAudio();
const api = createWorld(seed);
const world = api.world;

let elapsed = 0;
let lastPaint = 0;
let lastDialogue = '';

function announce() {
  const s = api.snapshot();
  statusEl.textContent = [
    `Gull Rock. ${s.screen}.`,
    `Quest ${s.steps} of 3. Oil ${s.oil} of 3. Clues ${s.clues} of 6. Score ${s.score}.`,
    `Dawn in ${Math.ceil(s.timeLeft)} seconds.`,
    `${s.dialogue.speaker}: ${s.dialogue.text}`,
  ].join(' ');
}

const input = createInput(canvas, {
  onPointerDown(pick, point) {
    audio.unlock();
    if (world.screen === SCREEN_TITLE) {
      api.startGame();
      audio.chime();
      announce();
      return;
    }
    if (world.screen === SCREEN_END) return;
    if (world.screen === SCREEN_PAUSED) {
      world.screen = SCREEN_PLAY;
      return;
    }
    audio.click();
    api.clickAt(pick, point);
    announce();
  },
  onHotspotKey(id) {
    audio.unlock();
    if (world.screen === SCREEN_TITLE) {
      api.startGame();
      announce();
      return;
    }
    if (world.screen !== SCREEN_PLAY) return;
    // Walk to the hotspot's stand point, then use it on arrival — the
    // point argument is unused for a hotspot pick.
    api.clickAt({ kind: 'hotspot', id }, { x: 0, y: 0 });
    announce();
  },
  onAction(action) {
    if (action === ACTION_PAUSE) {
      if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSED;
      else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
      return;
    }
    if (action === ACTION_RESTART) {
      if (world.screen === SCREEN_END || world.screen === SCREEN_PAUSED) {
        api.restart();
        elapsed = 0;
        announce();
      }
      return;
    }
    if (action === ACTION_MUTE) {
      world.muted = audio.toggleMute();
    }
  },
  onSelectItem(index) {
    if (world.screen !== SCREEN_PLAY) return;
    if (index < world.inventory.length) {
      world.selectedItem = world.selectedItem === index ? -1 : index;
      audio.pick();
    }
  },
  onWalkKey(dir) {
    if (world.screen !== SCREEN_PLAY) return;
    const target = world.wren.x + dir * 120;
    world.pending = null;
    api.clickAt(null, { x: target, y: world.wren.y });
  },
});

const renderer = createRenderer(canvas, () => api.snapshot(), input);

// Shots place the mouse for a readable cursor label; stageShot uses this.
api.input = input;

function paint() {
  renderer.draw(api.snapshot(), elapsed);
}

// Shots call this directly to stage a fixed frame.
api.paint = paint;

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - lastPaint) / 1000 || 0);
  lastPaint = now;
  if (world.screen === SCREEN_PLAY) {
    elapsed += dt;
    let acc = dt;
    while (acc >= STEP) {
      api.update(STEP, audio);
      acc -= STEP;
    }
  } else if (world.screen === SCREEN_TITLE || world.screen === SCREEN_END) {
    // The scene behind the overlays still breathes.
    elapsed += dt;
  }
  paint();
  // Screen readers only hear the status line when it changes: re-announce
  // when an arrival (not a click) changes what Wren or Pip just said.
  const d = api.snapshot().dialogue.text;
  if (d !== lastDialogue) {
    lastDialogue = d;
    announce();
  }
  requestAnimationFrame(frame);
}

function boot() {
  renderer.scaleCanvas();
  window.addEventListener('resize', () => renderer.scaleCanvas());
  if (shot) {
    stageShot(api, shot);
  } else {
    world.screen = SCREEN_TITLE;
    announce();
  }
  lastPaint = performance.now();
  requestAnimationFrame(frame);
}

boot();
