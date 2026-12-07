// THE LAST LIGHT OF GULL ROCK — tuning, palette and scene geometry.
// One file holds every number the other files use, so a balance change
// never means hunting through the renderer or the puzzle logic.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, floorY: 500, groundY: 575 };

// The storm clock: 7 real minutes from the first click until the squall
// hits. Lighting the lamp before it ends is the win; the clock is pressure,
// not a punishment — a first-time player finishes the chain in about 3.
export const DAWN_SECONDS = 7 * 60;

// Points the player earns. Examining is worth a little, solving is worth
// a lot, and finishing with time to spare pays for the time left.
export const SCORE = {
  examine: 10,
  clue: 25,
  talk: 20,
  unlockChest: 100,
  pourOil: 60,
  lightLamp: 400,
  dawnBonusPerSecond: 2,
};

// The painted palette: dusk teal and navy against one warm amber light,
// with Wren's yellow oilskin as the single loud colour on the character.
export const PALETTE = {
  skyTop: '#1b2b52',
  skyMid: '#3a4a7d',
  skyLow: '#c96f3f',
  seaDeep: '#16283e',
  seaLight: '#2e5a72',
  rockDark: '#23202a',
  rockLight: '#4a4454',
  towerStone: '#8a7f74',
  towerDark: '#5d5348',
  brass: '#c9973f',
  brassDark: '#7d5a1e',
  lampGlow: '#ffc95e',
  lampHot: '#fff3c4',
  coatYellow: '#e8b921',
  scarfRed: '#b3402e',
  gullWhite: '#f2ede2',
  gullGrey: '#8d97a3',
  chestWood: '#6e4a26',
  chestWoodDark: '#4a2f16',
  hudBg: 'rgba(12, 18, 34, 0.82)',
  hudLine: '#3d5478',
  textMain: '#f2ede2',
  textDim: '#aab6cc',
  accent: '#ffc95e',
};

// Where the three hotspots live, where Wren stands to use them, and the
// radius the mouse may grab. Hotspot ids are stable: the input, the world
// and the renderer all name the same three.
export const HOTSPOTS = {
  lamp: {
    id: 'lamp',
    name: 'The Great Lamp',
    verb: 'Use the lamp',
    x: 1000, y: 190, r: 78,
    standX: 905, standY: 575,
    blurb: 'The great lamp. Cold brass, dark glass — it needs oil before fire.',
  },
  chest: {
    id: 'chest',
    name: 'The Sea Chest',
    verb: 'Open the chest',
    x: 205, y: 540, r: 70,
    standX: 305, standY: 575,
    blurb: 'Wren’s sea chest. Salt-swollen oak, brass bands, one keyhole.',
  },
  gull: {
    id: 'gull',
    name: 'Pip the Gull',
    verb: 'Talk to Pip',
    x: 520, y: 465, r: 55,
    standX: 520, standY: 575,
    blurb: 'Pip, the gull who nests on the rail and judges every keeper.',
  },
};

// Things worth a second look. They are not hotspots — no ring, no label —
// but examining them finds clues and fills the CLUES panel.
export const EXAMINABLES = {
  logbook: {
    id: 'logbook', name: 'The Keeper’s Logbook',
    x: 755, y: 515, r: 45,
    text: 'Last entry, in Wren’s hand: “Oil first. Then fire. Never fire first. The wick remembers.”',
  },
  telescope: {
    id: 'telescope', name: 'The Brass Telescope',
    x: 330, y: 455, r: 42,
    text: 'Through the glass: twelve lanterns on the water. The fleet, coming home in the dark.',
  },
  sea: {
    id: 'sea', name: 'The Black Water',
    x: 640, y: 420, r: 110,
    text: 'The rocks below are forty metres down and do not forgive. The lamp is the only road home.',
  },
};

// The two objects Wren carries at the start. The inventory never holds
// more than two: when the oil can is taken, the brass key stays behind in
// the chest’s lock, where the player can see it.
export const START_ITEMS = [
  { id: 'key', name: 'Brass Key', count: 1 },
  { id: 'matches', name: 'Matches', count: 3 },
];

export const OIL_POURS_NEEDED = 3;
export const GULL_TRUST_MAX = 3;
// Six clues: the lamp, the chest, Pip, the logbook, the telescope, the sea.
export const CLUES_TOTAL = 6;
