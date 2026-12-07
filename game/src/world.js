// The game itself: state, the three-step puzzle, Pip's memory, the five
// clues, the storm clock, and the win/lose endings. Nothing here paints;
// render.js reads this state and draws it. Every rule the player can meet
// is one small function below, so the puzzle reads as a list, not a maze.
//
// The chain, in story order:
//   1. UNLOCK THE CHEST — the brass key fits the sea chest; inside is the oil can.
//   2. FILL THE LAMP — three pours of oil into the great lamp.
//   3. STRIKE A MATCH — fire, only once the lamp holds oil.
// Pip the gull remembers each step and his lines change with it. Examining
// the lamp, the chest, the logbook, the telescope and the sea finds the
// five clues. The lamp must be lit before the squall arrives.

import {
  CLUES_TOTAL, DAWN_SECONDS, EXAMINABLES, FIELD, GULL_TRUST_MAX,
  HOTSPOTS, OIL_POURS_NEEDED, SCORE, START_ITEMS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

// Pip's lines, in the order he says them. He is the game's memory: what
// he says depends on what Wren has already done, and he never repeats a
// line he has already used. Talk to him three times and his trust is full.
const PIP_LINES = [
  {
    when: (w) => !w.flags.chestOpen,
    text: '“Kraa! The chest, keeper. The oil can sleeps in the chest, and the chest sleeps locked. You know where the key lives.”',
  },
  {
    when: (w) => w.flags.chestOpen && w.flags.oilPours < OIL_POURS_NEEDED,
    text: '“Oil first, keeper. Three good pours — the lamp drinks slow, like me with a stolen chip.”',
  },
  {
    when: (w) => w.flags.oilPours >= OIL_POURS_NEEDED && !w.flags.lampLit,
    text: '“Full! Now fire, keeper — strike the match before the wind changes its mind. The fleet is out there, waiting on you.”',
  },
  {
    when: (w) => w.flags.lampLit,
    text: '“Kraa! Look at her burn! I told the other gulls this keeper would do it. I told them twice.”',
  },
];

const PIP_IDLE = '“Kraa. Same sky, same sea. But you — you I remember, keeper.”';

// When Pip would repeat himself, he says so — out loud. That is the
// memory showing: he knows he already told you.
const PIP_NUDGE = '“Kraa. I said it already, keeper — the chest, the oil, the fire. I remember. Do you?”';

export function createWorld(seed) {
  const world = {
    seed,
    screen: SCREEN_TITLE,
    time: 0, // seconds since play began (title time does not count)
    timeLeft: DAWN_SECONDS,
    score: 0,
    flags: {
      chestOpen: false,
      oilPours: 0,
      lampLit: false,
      pipTalks: 0,
      gullTrust: 0,
      lastPipLine: -1,
      cluesFound: {},
      started: false,
    },
    // Wren's walk: position, target, facing, and the action queued for
    // arrival, so walking and using answer at once.
    wren: { x: 640, y: 575, targetX: 640, facing: 1, walking: false, speed: 190 },
    pending: null, // { kind: 'hotspot'|'examinable', id } to run on arrival
    selectedItem: 0, // index into inventory, or -1 for "hands"
    inventory: START_ITEMS.map((i) => ({ ...i })),
    dialogue: {
      speaker: 'Wren',
      text: 'Last night of the lamp. The fleet comes home before dawn — and the light is dark.',
    },
    log: 'The squall is coming. The lamp is dark.',
    endReason: '',
    muted: false,
  };

  function cluesFoundCount() {
    return Object.keys(world.flags.cluesFound).length;
  }

  function stepsDone() {
    let n = 0;
    if (world.flags.chestOpen) n += 1;
    if (world.flags.oilPours >= OIL_POURS_NEEDED) n += 1;
    if (world.flags.lampLit) n += 1;
    return n;
  }

  function addScore(n) { world.score += n; }

  function say(speaker, text) {
    world.dialogue = { speaker, text };
  }

  function findClue(id, text) {
    if (world.flags.cluesFound[id]) return false;
    world.flags.cluesFound[id] = true;
    addScore(SCORE.clue);
    return true;
  }

  function startGame() {
    if (world.flags.started) return;
    world.flags.started = true;
    world.screen = SCREEN_PLAY;
    say('Wren', 'Right. Oil first, then fire. The chest first — the key is in my pocket, where it has lived for thirty years.');
  }

  function walkTo(x) {
    world.wren.targetX = Math.max(120, Math.min(FIELD.width - 120, x));
    world.wren.walking = true;
  }

  // The player clicked somewhere: walk there, and if it was a thing, run
  // it when Wren arrives instead of instantly — the walk IS the answer.
  function clickAt(pick, point) {
    if (world.screen !== SCREEN_PLAY) return;
    if (!pick) {
      world.pending = null;
      walkTo(point.x);
      return;
    }
    const target = pick.kind === 'hotspot'
      ? HOTSPOTS[pick.id]
      : EXAMINABLES[pick.id];
    world.pending = pick;
    walkTo(target.standX ?? target.x);
  }

  function selectedItem() {
    if (world.selectedItem < 0) return null;
    return world.inventory[world.selectedItem] ?? null;
  }

  function useHotspot(id) {
    const item = selectedItem();
    if (id === 'lamp') return useLamp(item);
    if (id === 'chest') return useChest(item);
    return talkToPip();
  }

  function useLamp(item) {
    if (world.flags.lampLit) {
      say('Wren', 'She burns steady now. A road of gold across the water, all the way home.');
      return;
    }
    if (item && item.id === 'matches') {
      if (world.flags.oilPours < OIL_POURS_NEEDED) {
        say('Wren', 'No oil yet — the wick would only smoke. Oil first. Then fire. Never fire first.');
        world.log = 'The match went out. The lamp needs oil first.';
        return;
      }
      world.flags.lampLit = true;
      addScore(SCORE.lightLamp);
      addScore(Math.round(world.timeLeft) * SCORE.dawnBonusPerSecond);
      world.endReason = 'win';
      world.screen = SCREEN_END;
      say('Wren', 'Light! Oh — look at her burn. Come home, fleet. Come home.');
      world.log = 'The lamp is lit. Dawn is coming, and the fleet can see the way.';
      return;
    }
    if (item && item.id === 'oilcan') {
      if (world.flags.oilPours >= OIL_POURS_NEEDED) {
        say('Wren', 'Full to the brim. Three measures, the way the logbook says.');
        return;
      }
      world.flags.oilPours += 1;
      addScore(SCORE.pourOil);
      if (world.flags.oilPours >= OIL_POURS_NEEDED) {
        say('Wren', `Three measures in. The lamp is full — now a match, and she burns.`);
        world.log = 'The lamp is full of oil. It is ready for fire.';
      } else {
        say('Wren', `One measure in — ${world.flags.oilPours} of ${OIL_POURS_NEEDED}. Slow and steady; the lamp drinks slow.`);
        world.log = `Oil ${world.flags.oilPours}/${OIL_POURS_NEEDED} in the lamp.`;
      }
      return;
    }
    // Hands, or the key: examine the lamp (and find a clue the first time).
    if (findClue('lamp', HOTSPOTS.lamp.blurb)) {
      say('Wren', HOTSPOTS.lamp.blurb);
      world.log = 'Clue found: the lamp needs oil before fire.';
    } else {
      say('Wren', world.flags.oilPours > 0
        ? `Oil ${world.flags.oilPours}/${OIL_POURS_NEEDED}. ${OIL_POURS_NEEDED - world.flags.oilPours} more pour${OIL_POURS_NEEDED - world.flags.oilPours === 1 ? '' : 's'}, then fire.`
        : 'The great lamp. Cold brass, dark glass — it needs oil before fire.');
    }
  }

  function useChest(item) {
    if (!world.flags.chestOpen) {
      if (item && item.id === 'key') {
        world.flags.chestOpen = true;
        addScore(SCORE.unlockChest);
        // The key stays in the lock, where it belongs: the inventory keeps
        // exactly two objects, and the player can see the key still there.
        world.inventory = [
          { id: 'oilcan', name: 'Oil Can', count: 1 },
          { id: 'matches', name: 'Matches', count: 3 },
        ];
        world.selectedItem = 0;
        say('Wren', 'There she is — the oil can, wrapped in sailcloth. Still half full, still smelling of last winter.');
        world.log = 'The chest is open. The oil can is yours.';
        return;
      }
      if (findClue('chest', HOTSPOTS.chest.blurb)) {
        say('Wren', HOTSPOTS.chest.blurb);
        world.log = 'Clue found: the chest is locked, and the brass key should fit.';
      } else {
        say('Wren', 'Locked tight. The brass key should fit — it has fit for thirty years.');
      }
      return;
    }
    say('Wren', 'Empty now, save for the smell of old rope and the ghost of every winter I kept in it.');
  }

  function talkToPip() {
    const lineIdx = PIP_LINES.findIndex((l) => l.when(world));
    const line = lineIdx >= 0 ? PIP_LINES[lineIdx] : null;
    world.flags.pipTalks += 1;
    if (world.flags.gullTrust < GULL_TRUST_MAX) {
      world.flags.gullTrust += 1;
      addScore(SCORE.talk);
    }
    findClue('gull', 'Pip remembers.');
    if (line && lineIdx === world.flags.lastPipLine) {
      say('Pip', PIP_NUDGE);
    } else {
      world.flags.lastPipLine = lineIdx;
      say('Pip', line ? line.text : PIP_IDLE);
    }
    world.log = `Pip trusts you ${world.flags.gullTrust}/${GULL_TRUST_MAX}. He remembers everything.`;
  }

  function examine(id) {
    const e = EXAMINABLES[id];
    if (!e) return;
    // Score only the first look: staring at the sea must not farm points.
    if (findClue(id, e.text)) addScore(SCORE.examine);
    say('Wren', e.text);
    world.log = `Clue: ${e.name}.`;
  }

  // One fixed step of simulation: the walk, the clock, and arrival.
  function update(dt, audio) {
    if (world.screen !== SCREEN_PLAY) return;
    world.time += dt;
    world.timeLeft = Math.max(0, DAWN_SECONDS - world.time);
    if (world.timeLeft <= 0 && !world.flags.lampLit) {
      world.endReason = 'storm';
      world.screen = SCREEN_END;
      say('Wren', 'The squall is here — and the light stayed dark. The fleet is out there, blind.');
      world.log = 'The squall arrived before the lamp was lit.';
      return;
    }
    const w = world.wren;
    if (w.walking) {
      const dx = w.targetX - w.x;
      const step = w.speed * dt;
      if (Math.abs(dx) <= step) {
        w.x = w.targetX;
        w.walking = false;
        if (audio) audio.step();
        const pending = world.pending;
        world.pending = null;
        if (pending) {
          if (pending.kind === 'hotspot') useHotspot(pending.id);
          else examine(pending.id);
        }
      } else {
        w.x += Math.sign(dx) * step;
        w.facing = Math.sign(dx);
      }
    }
  }

  function restart() {
    const fresh = createWorld(world.seed);
    // fresh is the API object; its .world is the fresh state. Copy the
    // state onto this same object so the renderer keeps its reference.
    Object.keys(world).forEach((k) => delete world[k]);
    Object.assign(world, fresh.world);
  }

  return {
    world,
    startGame,
    clickAt,
    useHotspot,
    examine,
    update,
    restart,
    selectedItem,
    cluesFoundCount,
    stepsDone,
    // Readable snapshot for the renderer and the HUD.
    snapshot() {
      return {
        screen: world.screen,
        timeLeft: world.timeLeft,
        score: world.score,
        steps: stepsDone(),
        oil: world.flags.oilPours,
        trust: world.flags.gullTrust,
        clues: cluesFoundCount(),
        cluesTotal: CLUES_TOTAL,
        lampLit: world.flags.lampLit,
        chestOpen: world.flags.chestOpen,
        endReason: world.endReason,
        wren: { ...world.wren },
        inventory: world.inventory.map((i) => ({ ...i })),
        selectedItem: world.selectedItem,
        dialogue: { ...world.dialogue },
        log: world.log,
        muted: world.muted,
      };
    },
  };
}
