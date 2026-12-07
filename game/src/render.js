// Every pixel the player sees, painted on one canvas with code alone —
// no image files, no fonts to fetch, no network. The scene is one room:
// the lantern gallery of Gull Rock at dusk, the sea and the fleet beyond
// it, the tower with its great lamp, Wren in the yellow coat, and Pip on
// the rail. The HUD is the winner's grammar made visible: big progression
// numbers, six panels that all hold numbers, a named threat, a one-line
// rule, and a system-census footer — all in one frame, at a glance.

import { createRandom } from './random.js';
import {
  CLUES_TOTAL, DAWN_SECONDS, EXAMINABLES, FIELD, GULL_TRUST_MAX,
  HOTSPOTS, OIL_POURS_NEEDED, PALETTE,
} from './config.js';
import { SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const TAU = Math.PI * 2;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas, getSnap, input) {
  const ctx = canvas.getContext('2d');
  const seedRand = createRandom(20261206);
  // Fixed decorations, drawn the same on every run with the same seed.
  const stars = Array.from({ length: 90 }, () => ({
    x: seedRand() * FIELD.width,
    y: 70 + seedRand() * 200,
    r: 0.6 + seedRand() * 1.4,
    tw: seedRand() * TAU,
  }));
  const speckles = Array.from({ length: 260 }, () => ({
    x: seedRand() * FIELD.width,
    y: 500 + seedRand() * 96,
    r: 0.5 + seedRand() * 1.1,
  }));
  const fleet = Array.from({ length: 12 }, (_, i) => ({
    x: 90 + i * 96 + seedRand() * 30,
    y: 402 + seedRand() * 26,
  }));
  const rain = Array.from({ length: 70 }, () => ({
    x: seedRand() * FIELD.width,
    y: seedRand() * FIELD.height,
    len: 12 + seedRand() * 14,
    speed: 420 + seedRand() * 160,
  }));
  let litAt = -1; // world time when the lamp was first seen lit (dawn blend)

  function scaleCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function chip(x, y, text, opts = {}) {
    ctx.font = opts.font || 'bold 13px Georgia, serif';
    const pad = 8;
    const w = ctx.measureText(text).width + pad * 2;
    ctx.fillStyle = opts.bg || 'rgba(12, 18, 34, 0.85)';
    rr(x, y, w, opts.h || 24, 6);
    ctx.fill();
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = opts.fg || PALETTE.textMain;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + pad, y + (opts.h || 24) / 2 + 0.5);
    return w;
  }

  // ---- scene ---------------------------------------------------------
  function drawSky(snap, t) {
    let dawn = 0;
    if (snap.lampLit) {
      if (litAt < 0) litAt = t;
      dawn = Math.min(1, (t - litAt) / 8);
    }
    const g = ctx.createLinearGradient(0, 0, 0, 340);
    if (dawn <= 0) {
      g.addColorStop(0, PALETTE.skyTop);
      g.addColorStop(0.55, PALETTE.skyMid);
      g.addColorStop(1, PALETTE.skyLow);
    } else {
      g.addColorStop(0, '#2a3a6e');
      g.addColorStop(0.55, '#c97e4e');
      g.addColorStop(1, '#ffd98a');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, 340);
    // Stars fade as dawn comes.
    ctx.fillStyle = `rgba(242, 237, 226, ${0.9 * (1 - dawn)})`;
    for (const s of stars) {
      const a = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.7 + s.tw));
      ctx.globalAlpha = a * (1 - dawn);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The moon, low over the water.
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    ctx.arc(180, 150, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 234, 210, 0.25)';
    ctx.beginPath();
    ctx.arc(180, 150, 40, 0, TAU);
    ctx.fill();
  }

  function drawSea(snap, t) {
    const g = ctx.createLinearGradient(0, 340, 0, 500);
    g.addColorStop(0, PALETTE.seaLight);
    g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 340, FIELD.width, 160);
    // Wave crests, three slow sine rows.
    ctx.strokeStyle = 'rgba(180, 210, 230, 0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
      ctx.beginPath();
      const y0 = 372 + row * 38;
      for (let x = 0; x <= FIELD.width; x += 16) {
        const y = y0 + Math.sin(x * 0.012 + t * (0.9 + row * 0.25) + row * 2) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // The fleet's twelve lanterns, coming home in the dark.
    for (const f of fleet) {
      const flick = 0.6 + 0.4 * Math.sin(t * 2.2 + f.x);
      ctx.fillStyle = `rgba(255, 201, 94, ${flick})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 201, 94, 0.18)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 8, 0, TAU);
      ctx.fill();
    }
    // The lamp's road of gold, once it burns.
    if (snap.lampLit) {
      const beam = ctx.createLinearGradient(1000, 420, 1000, 500);
      beam.addColorStop(0, 'rgba(255, 201, 94, 0.5)');
      beam.addColorStop(1, 'rgba(255, 201, 94, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(940, 420);
      ctx.lineTo(1060, 420);
      ctx.lineTo(1180, 500);
      ctx.lineTo(820, 500);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawRocks() {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.lineTo(140, 462);
    ctx.lineTo(300, 492);
    ctx.lineTo(430, 458);
    ctx.lineTo(560, 496);
    ctx.lineTo(700, 470);
    ctx.lineTo(860, 498);
    ctx.lineTo(1000, 462);
    ctx.lineTo(1150, 494);
    ctx.lineTo(1280, 466);
    ctx.lineTo(1280, 520);
    ctx.lineTo(0, 520);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockLight;
    ctx.beginPath();
    ctx.moveTo(140, 462);
    ctx.lineTo(300, 492);
    ctx.lineTo(260, 500);
    ctx.lineTo(150, 492);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(700, 470);
    ctx.lineTo(860, 498);
    ctx.lineTo(800, 502);
    ctx.lineTo(720, 492);
    ctx.closePath();
    ctx.fill();
  }

  function drawDeck() {
    const g = ctx.createLinearGradient(0, 500, 0, 600);
    g.addColorStop(0, '#3a3230');
    g.addColorStop(1, '#241f1e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 500, FIELD.width, 100);
    // Deck planks.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 40; x < FIELD.width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 500);
      ctx.lineTo(x - 14, 600);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(242, 237, 226, 0.08)';
    for (const s of speckles) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    // The rail between the deck and the sea.
    ctx.strokeStyle = '#14100e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 505);
    ctx.lineTo(860, 505);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1140, 505);
    ctx.lineTo(1280, 505);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let x = 30; x < 1280; x += 46) {
      if (x > 850 && x < 1150) continue; // the tower stands there instead
      ctx.beginPath();
      ctx.moveTo(x, 505);
      ctx.lineTo(x, 540);
      ctx.stroke();
    }
  }

  function drawTower(snap, t) {
    // Stone tower, right side, from the deck up into the lantern room.
    ctx.fillStyle = PALETTE.towerStone;
    ctx.fillRect(890, 260, 220, 240);
    ctx.fillStyle = PALETTE.towerDark;
    for (let y = 280; y < 500; y += 34) {
      ctx.fillRect(890, y, 220, 3);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(890, 260, 14, 240);
    // The tower door.
    ctx.fillStyle = '#3a2a18';
    rr(960, 420, 80, 80, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(1028, 462, 4, 0, TAU);
    ctx.fill();
    // Lantern room: brass frame, glass panes, the great lamp inside.
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(878, 108, 244, 156);
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(878, 108, 244, 10);
    ctx.fillRect(878, 254, 244, 10);
    const lit = snap.lampLit;
    const glow = lit ? 0.55 + 0.2 * Math.sin(t * 3) : 0;
    if (lit) {
      const halo = ctx.createRadialGradient(1000, 190, 10, 1000, 190, 220);
      halo.addColorStop(0, 'rgba(255, 201, 94, 0.55)');
      halo.addColorStop(1, 'rgba(255, 201, 94, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(760, -40, 480, 460);
    }
    // Glass.
    ctx.fillStyle = lit ? 'rgba(255, 243, 196, 0.95)' : 'rgba(70, 90, 120, 0.55)';
    ctx.fillRect(892, 122, 216, 128);
    // Fresnel rings of the great lamp.
    ctx.strokeStyle = lit ? '#8a6414' : '#3a3f4a';
    ctx.lineWidth = 3;
    for (let r = 12; r <= 52; r += 13) {
      ctx.beginPath();
      ctx.arc(1000, 190, r, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = lit ? PALETTE.lampHot : '#20242e';
    ctx.beginPath();
    ctx.arc(1000, 190, 14, 0, TAU);
    ctx.fill();
    // Brass mullions.
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(996, 122, 8, 128);
    ctx.fillRect(892, 186, 216, 8);
    // The rotating beam, once the lamp burns.
    if (lit) {
      const ang = -0.5 + 0.35 * Math.sin(t * 0.45);
      ctx.save();
      ctx.translate(1000, 190);
      ctx.rotate(ang);
      const beam = ctx.createLinearGradient(0, 0, -760, 0);
      beam.addColorStop(0, 'rgba(255, 220, 120, 0.4)');
      beam.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(-760, -90);
      ctx.lineTo(-760, 90);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Oil gauge on the lamp base: three measures, filled as poured.
    ctx.fillStyle = 'rgba(12, 18, 34, 0.85)';
    rr(906, 268, 188, 20, 5);
    ctx.fill();
    for (let i = 0; i < OIL_POURS_NEEDED; i++) {
      ctx.fillStyle = i < snap.oil ? PALETTE.lampGlow : '#2c3a55';
      rr(912 + i * 61, 272, 55, 12, 3);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`OIL ${snap.oil}/${OIL_POURS_NEEDED}`, 912, 306);
  }

  function drawChest(snap) {
    const open = snap.chestOpen;
    ctx.fillStyle = PALETTE.chestWood;
    rr(150, 540, 110, 46, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.chestWoodDark;
    if (open) {
      // Lid thrown right back, standing open behind the chest.
      ctx.save();
      ctx.translate(205, 528);
      ctx.rotate(-0.1);
      rr(-56, -30, 112, 16, 6);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#120c06';
      ctx.fillRect(158, 540, 94, 34);
      ctx.fillStyle = 'rgba(255, 201, 94, 0.25)';
      ctx.fillRect(170, 552, 70, 6);
    } else {
      rr(150, 524, 110, 20, 8);
      ctx.fill();
    }
    // Brass bands and keyhole.
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(172, 524, 8, 62);
    ctx.fillRect(230, 524, 8, 62);
    ctx.fillStyle = '#1a1208';
    ctx.beginPath();
    ctx.arc(205, 556, 5, 0, TAU);
    ctx.fill();
    // The key stays in the lock once the chest is open.
    if (open) {
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(205, 556);
      ctx.lineTo(205, 574);
      ctx.moveTo(205, 570);
      ctx.lineTo(212, 570);
      ctx.stroke();
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath();
      ctx.arc(205, 554, 6, 0, TAU);
      ctx.fill();
    }
  }

  function drawTelescope() {
    ctx.strokeStyle = '#4a3820';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(330, 500);
    ctx.lineTo(306, 548);
    ctx.moveTo(330, 500);
    ctx.lineTo(354, 548);
    ctx.moveTo(330, 500);
    ctx.lineTo(330, 548);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(296, 470);
    ctx.lineTo(368, 442);
    ctx.stroke();
    ctx.fillStyle = PALETTE.brassDark;
    ctx.beginPath();
    ctx.arc(296, 470, 7, 0, TAU);
    ctx.fill();
  }

  function drawLogbook() {
    ctx.fillStyle = '#5d4630';
    ctx.fillRect(724, 520, 62, 8);
    ctx.fillRect(730, 528, 6, 34);
    ctx.fillRect(774, 528, 6, 34);
    ctx.fillStyle = '#e8dcc0';
    ctx.save();
    ctx.translate(755, 518);
    ctx.rotate(-0.08);
    ctx.fillRect(-22, -12, 44, 24);
    ctx.strokeStyle = '#7a6a4a';
    ctx.lineWidth = 1;
    for (let i = -6; i <= 6; i += 6) {
      ctx.beginPath();
      ctx.moveTo(-16, i);
      ctx.lineTo(16, i);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPip(t) {
    const bob = Math.sin(t * 2.1) * 2;
    const x = 520, y = 462 + bob;
    // Perched on the rail: white body, grey wing, orange beak.
    ctx.fillStyle = PALETTE.gullWhite;
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 17, -0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.gullGrey;
    ctx.beginPath();
    ctx.ellipse(x - 4, y - 4, 18, 9, -0.35, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.gullWhite;
    ctx.beginPath();
    ctx.arc(x + 20, y - 16, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8862e';
    ctx.beginPath();
    ctx.moveTo(x + 28, y - 18);
    ctx.lineTo(x + 40, y - 14);
    ctx.lineTo(x + 28, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14100e';
    ctx.beginPath();
    ctx.arc(x + 22, y - 18, 2.2, 0, TAU);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = PALETTE.gullGrey;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 22, y + 4);
    ctx.lineTo(x - 38, y + 12);
    ctx.stroke();
  }

  function drawWren(snap, t) {
    const w = snap.wren;
    const walking = w.walking;
    const swing = walking ? Math.sin(t * 11) * 9 : 0;
    const bob = walking ? Math.abs(Math.sin(t * 11)) * 2 : Math.sin(t * 1.4) * 1;
    const x = w.x, y = w.y - bob;
    const f = w.facing >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(f, 1);
    // Legs.
    ctx.strokeStyle = '#2c2620';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-6 + swing, 0);
    ctx.moveTo(0, -34);
    ctx.lineTo(6 - swing, 0);
    ctx.stroke();
    // The yellow oilskin coat — Wren reads by silhouette.
    ctx.fillStyle = PALETTE.coatYellow;
    ctx.beginPath();
    ctx.moveTo(-14, -72);
    ctx.lineTo(14, -72);
    ctx.lineTo(20, -30);
    ctx.lineTo(-20, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(-14, -52, 28, 4);
    // Red scarf, fluttering.
    ctx.fillStyle = PALETTE.scarfRed;
    ctx.fillRect(-8, -76, 18, 7);
    ctx.beginPath();
    ctx.moveTo(8, -72);
    ctx.lineTo(22 + Math.sin(t * 3) * 3, -66);
    ctx.lineTo(20, -60);
    ctx.lineTo(6, -68);
    ctx.closePath();
    ctx.fill();
    // Head and sou'wester hat.
    ctx.fillStyle = '#e8b98d';
    ctx.beginPath();
    ctx.arc(2, -84, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.coatYellow;
    ctx.beginPath();
    ctx.arc(2, -88, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-10, -90, 24, 5);
    ctx.restore();
    // Soft shadow on the deck.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 2, 26, 5, 0, 0, TAU);
    ctx.fill();
  }

  function drawHotspotTags(snap, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    for (const id of ['lamp', 'chest', 'gull']) {
      const h = HOTSPOTS[id];
      const hovered = input.state.hover && input.state.hover.kind === 'hotspot' && input.state.hover.id === id;
      const focused = input.state.focusIndex >= 0 && ['lamp', 'chest', 'gull'][input.state.focusIndex] === id;
      const active = hovered || focused;
      ctx.save();
      ctx.strokeStyle = active ? PALETTE.lampGlow : `rgba(255, 201, 94, ${0.35 + 0.35 * pulse})`;
      ctx.lineWidth = active ? 3 : 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r * 0.82, 0, TAU);
      ctx.stroke();
      ctx.restore();
      const label = active ? `${h.name} — ${h.verb}` : h.name;
      ctx.font = 'bold 12px Georgia, serif';
      const w = ctx.measureText(label).width + 16;
      const lx = Math.max(8, Math.min(FIELD.width - w - 8, h.x - w / 2));
      const ly = h.y - h.r - 30;
      ctx.fillStyle = active ? 'rgba(60, 40, 8, 0.92)' : 'rgba(12, 18, 34, 0.85)';
      rr(lx, ly, w, 22, 6);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.lampGlow : PALETTE.hudLine;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = active ? '#ffe9ad' : PALETTE.textMain;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx + 8, ly + 11.5);
    }
  }

  // ---- HUD -----------------------------------------------------------
  function panel(x, y, w, label, value, accent) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    rr(x, y, w, 40, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x + 8, y + 14);
    ctx.fillStyle = accent || PALETTE.textMain;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(value, x + 8, y + 34);
  }

  function drawHUD(snap) {
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.hudLine;
    ctx.fillRect(0, 64, FIELD.width, 1);
    // Title + clock.
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('GULL ROCK', 16, 24);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '12px Georgia, serif';
    ctx.fillText('NIGHT 1 OF 1 · THE LAST LIGHT', 16, 44);
    const urgent = snap.timeLeft < 60 && snap.screen === SCREEN_PLAY;
    ctx.fillStyle = urgent ? '#ff7a5c' : PALETTE.accent;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(`DAWN IN ${fmtClock(snap.timeLeft)}`, 16, 60 - 2);
    // The five number panels.
    const px = 330;
    panel(px, 12, 108, 'QUEST STEPS', `${snap.steps}/3`, PALETTE.accent);
    panel(px + 116, 12, 92, 'OIL', `${snap.oil}/${OIL_POURS_NEEDED}`);
    panel(px + 216, 12, 104, 'GULL TRUST', `${snap.trust}/${GULL_TRUST_MAX}`);
    panel(px + 328, 12, 96, 'CLUES', `${snap.clues}/${CLUES_TOTAL}`);
    panel(px + 432, 12, 118, 'SCORE', `${snap.score}`);
    // Nearest threat, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff9a7a';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText('⚠ SQUALL INCOMING', FIELD.width - 16, 22);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '12px Georgia, serif';
    ctx.fillText('FLEET 11 MIN OUT · ROCKS 40 M BELOW · WIND NE 28 KT', FIELD.width - 16, 42);
    ctx.fillText('12 LANTERNS ON THE WATER', FIELD.width - 16, 58);
    ctx.textAlign = 'left';
    // The one-line rule, under the bar.
    ctx.fillStyle = 'rgba(12, 18, 34, 0.7)';
    ctx.fillRect(0, 65, FIELD.width, 22);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('RULE OF THE LAMP — OIL FIRST. THEN FIRE. NEVER FIRE FIRST.', FIELD.width / 2, 80);
    ctx.textAlign = 'left';
  }

  // ---- bottom panel --------------------------------------------------
  function drawItemIcon(item, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    if (item.id === 'key') {
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -8, 9, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(0, 20);
      ctx.moveTo(0, 14);
      ctx.lineTo(8, 14);
      ctx.moveTo(0, 20);
      ctx.lineTo(8, 20);
      ctx.stroke();
    } else if (item.id === 'matches') {
      ctx.fillStyle = '#8a5a2e';
      ctx.fillRect(-12, -14, 24, 30);
      ctx.fillStyle = '#e8dcc0';
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(i * 7 - 1.5, -20, 3, 12);
        ctx.fillStyle = i === 0 ? '#b3402e' : '#e8b98d';
        ctx.beginPath();
        ctx.arc(i * 7, -21, 3, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#e8dcc0';
      }
    } else if (item.id === 'oilcan') {
      ctx.fillStyle = '#5d6b7a';
      rr(-14, -10, 28, 26, 4);
      ctx.fill();
      ctx.strokeStyle = '#3a4654';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, -6);
      ctx.lineTo(20, -16);
      ctx.stroke();
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath();
      ctx.arc(-14, -14, 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBottom(snap, t) {
    ctx.fillStyle = 'rgba(10, 14, 26, 0.94)';
    ctx.fillRect(0, 600, FIELD.width, 120);
    ctx.fillStyle = PALETTE.hudLine;
    ctx.fillRect(0, 600, FIELD.width, 1);
    // Dialogue.
    const d = snap.dialogue;
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${d.speaker}:`, 20, 626);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = PALETTE.textMain;
    const lines = wrapText(ctx, d.text, 780);
    lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, 20, 648 + i * 20));
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = 'italic 12px Georgia, serif';
    ctx.fillText(snap.log, 20, 692);
    // Inventory: two slots, always two objects.
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('INVENTORY  [1] [2] to choose', 856, 622);
    snap.inventory.forEach((item, i) => {
      const x = 856 + i * 148;
      const selected = snap.selectedItem === i;
      ctx.fillStyle = selected ? 'rgba(255, 201, 94, 0.18)' : 'rgba(255, 255, 255, 0.05)';
      rr(x, 630, 136, 56, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.lampGlow : PALETTE.hudLine;
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.stroke();
      drawItemIcon(item, x + 30, 658, 40);
      ctx.fillStyle = PALETTE.textMain;
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText(item.name, x + 56, 652);
      ctx.fillStyle = PALETTE.textDim;
      ctx.font = '12px Georgia, serif';
      ctx.fillText(item.count > 1 ? `× ${item.count}` : '× 1', x + 56, 672);
      if (selected) {
        ctx.fillStyle = PALETTE.accent;
        ctx.font = 'bold 10px Georgia, serif';
        ctx.fillText('IN HAND', x + 56, 684 - 4);
      }
    });
    // System census footer.
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `1 LANTERN ROOM × 3 HOTSPOTS · 3 PUZZLE STEPS · ${CLUES_TOTAL} CLUES · 2 ITEMS · 1 GULL WHO REMEMBERS · ${fmtClock(snap.timeLeft)} TO DAWN`,
      FIELD.width / 2, 712,
    );
    ctx.textAlign = 'left';
  }

  function drawCursorLabel(snap) {
    if (snap.screen !== SCREEN_PLAY) return;
    const item = snap.selectedItem >= 0 ? snap.inventory[snap.selectedItem] : null;
    const label = input.hoverLabel(item);
    if (!label) return;
    const { mouseX, mouseY } = input.state;
    ctx.font = 'bold 12px Georgia, serif';
    const w = ctx.measureText(label).width + 16;
    const x = Math.max(8, Math.min(FIELD.width - w - 8, mouseX + 16));
    const y = Math.max(92, mouseY - 30);
    ctx.fillStyle = 'rgba(60, 40, 8, 0.95)';
    rr(x, y, w, 22, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.lampGlow;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffe9ad';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + 11.5);
  }

  function drawRain(t) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1;
    for (const r of rain) {
      const y = ((r.y + t * r.speed) % FIELD.height);
      ctx.beginPath();
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x - 4, y + r.len);
      ctx.stroke();
    }
  }

  // ---- overlays ------------------------------------------------------
  function drawTitle(snap) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('A POINT & CLICK TALE IN ONE ROOM', FIELD.width / 2, 150);
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('THE LAST LIGHT', FIELD.width / 2, 216);
    ctx.fillText('OF GULL ROCK', FIELD.width / 2, 276);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '17px Georgia, serif';
    ctx.fillText('The fleet comes home before dawn — and the lamp is dark.', FIELD.width / 2, 316);
    ctx.fillText('Three puzzles. One gull who remembers. Seven minutes to the squall.', FIELD.width / 2, 344);
    ctx.fillStyle = PALETTE.lampGlow;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('— Click to begin —', FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '13px Georgia, serif';
    ctx.fillText('Click to walk & use · Tab cycles hotspots · 1 / 2 choose an item · Esc pauses · M mutes', FIELD.width / 2, 470);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Esc to resume · R to restart · M to mute', FIELD.width / 2, 372);
    ctx.textAlign = 'left';
  }

  function drawEnd(snap) {
    const win = snap.endReason === 'win';
    ctx.fillStyle = win ? 'rgba(40, 28, 8, 0.45)' : 'rgba(8, 12, 24, 0.68)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? PALETTE.lampGlow : '#ff8a6a';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText(win ? 'THE FLEET IS SAFE' : 'THE LIGHT STAYED DARK', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = '17px Georgia, serif';
    ctx.fillText(
      win
        ? 'Twelve lanterns answer the lamp, one by one, all the way home.'
        : 'The squall took the fleet’s road home. The lamp never burned.',
      FIELD.width / 2, 292,
    );
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '15px Georgia, serif';
    const stats = `SCORE ${snap.score}   ·   CLUES ${snap.clues}/${CLUES_TOTAL}   ·   GULL TRUST ${snap.trust}/${GULL_TRUST_MAX}   ·   DAWN ${win ? `WITH ${fmtClock(snap.timeLeft)} TO SPARE` : 'MISSED'}`;
    ctx.fillText(stats, FIELD.width / 2, 336);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('Press R to play again', FIELD.width / 2, 396);
    ctx.textAlign = 'left';
  }

  // ---- frame ---------------------------------------------------------
  function draw(snap, t) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawSky(snap, t);
    drawSea(snap, t);
    drawRocks();
    drawDeck();
    drawTelescope();
    drawLogbook();
    drawChest(snap);
    drawTower(snap, t);
    drawPip(t);
    if (snap.screen !== SCREEN_TITLE) drawWren(snap, t);
    if (snap.screen === SCREEN_PLAY || snap.screen === SCREEN_PAUSED) {
      drawHotspotTags(snap, t);
    }
    drawHUD(snap);
    drawBottom(snap, t);
    if (snap.screen === SCREEN_PLAY && snap.timeLeft < 60) drawRain(t);
    if (snap.screen === SCREEN_TITLE) drawTitle(snap);
    if (snap.screen === SCREEN_PAUSED) drawPaused();
    if (snap.screen === SCREEN_END) drawEnd(snap);
    drawCursorLabel(snap);
  }

  return { draw, scaleCanvas };
}
