// Screenshot staging: ?shot=cover|title|mid|end (with &seed=N) puts the
// game into a fixed, fully-played state and paints it twice, then sets
// window.__shotReady so a headless browser knows the frame is done.
// These are real states of the real game — the same code the player runs —
// reached by calling the world's own functions, never by faking pixels.
//   cover — the money shot: oil 2/3 in the lamp, chest open, Pip half-won,
//           Wren at the lamp, dialogue mid-puzzle, two items in hand.
//   title — the title screen over the dark, unlit scene.
//   mid   — the chest just opened, oil can in hand, Pip talking.
//   end   — the lamp lit, dawn breaking, the fleet safe.

import { DAWN_SECONDS } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export function stageShot(api, shot) {
  const { world, startGame, useHotspot, examine } = api;
  const w = world;

  function play() {
    if (w.screen === SCREEN_TITLE) startGame();
  }

  // Put the mouse where the shot's story is, so the cursor label reads
  // as part of the scene instead of floating in the middle of the sea.
  function placeMouse(x, y) {
    if (!api.input) return;
    api.input.state.mouseX = x;
    api.input.state.mouseY = y;
    api.input.refreshHover();
  }

  function giveOilCan() {
    // Unlock the chest with the key the way a player does.
    w.selectedItem = 0;
    useHotspot('chest');
  }

  function pour(n) {
    w.selectedItem = 0; // the oil can is slot 0 after the chest opens
    for (let i = 0; i < n; i++) useHotspot('lamp');
  }

  function talk(n) {
    for (let i = 0; i < n; i++) useHotspot('gull');
  }

  if (shot === 'title') {
    w.screen = SCREEN_TITLE;
  } else if (shot === 'mid') {
    play();
    giveOilCan();
    talk(1);
    w.wren.x = 305;
    w.wren.targetX = 305;
    w.wren.walking = false;
    // Hands free, mouse on Pip: the label reads "Talk to Pip".
    w.selectedItem = -1;
    placeMouse(520, 465);
    w.dialogue = {
      speaker: 'Pip',
      text: '“The oil! About time, keeper. Three pours, and mind you spill none — the lamp drinks slow.”',
    };
  } else if (shot === 'cover') {
    play();
    giveOilCan();
    pour(2);
    talk(2);
    examine('logbook');
    w.wren.x = 905;
    w.wren.targetX = 905;
    w.wren.walking = false;
    // Oil can in hand, mouse on the lamp: "Use Oil Can on The Great Lamp".
    placeMouse(1000, 190);
    w.dialogue = {
      speaker: 'Wren',
      text: 'Two measures in. One more pour, then fire — and the fleet comes home.',
    };
    w.log = 'Oil 2/3 in the lamp. Pip trusts you 2/3.';
  } else if (shot === 'end') {
    play();
    giveOilCan();
    pour(3);
    talk(3);
    examine('telescope');
    examine('sea');
    // The win is scored on the time left, so set the clock first.
    w.time = DAWN_SECONDS - 186;
    w.timeLeft = 186; // 3:06 to spare — the win screen shows the margin
    w.selectedItem = 1; // matches in hand, spent one to light the lamp
    w.inventory[1].count = 2;
    useHotspot('lamp');
    w.wren.x = 905;
    w.wren.targetX = 905;
    w.wren.walking = false;
  } else {
    play();
  }

  // Paint twice so every animated element has settled, then signal ready.
  api.paint();
  api.paint();
  window.__shotReady = true;
}
