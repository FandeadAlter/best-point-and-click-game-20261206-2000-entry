// The Moon Orchid Conservatory — an original point-and-click adventure.
// Mira, apprentice keeper of a moonlit glasshouse, must wake the moon orchid
// before dawn: fill her vial at the fountain, unlock the seed drawer with her
// brass key, plant the star seeds, water them, and crank the skylight open so
// moonlight can finish the spell. Painted entirely with canvas shapes; no
// images, fonts, libraries or network requests. Mouse: click to walk and use,
// click an inventory object then a hotspot to combine. Keyboard: arrows/A,D
// walk, Tab cycles hotspots, Enter interacts, 1-3 select objects, L/U/T pick
// Look/Use/Talk, R restarts.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;

// ---------- deterministic decoration ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const rand = rng(20261207);
const stars = Array.from({ length: 130 }, () => ({ x: rand() * W, y: rand() * 330, r: 0.6 + rand() * 1.7, p: rand() * 6.28 }));
const fireflies = Array.from({ length: 26 }, () => ({ x: 60 + rand() * 1160, y: 250 + rand() * 260, p: rand() * 6.28, s: 0.4 + rand() * 0.9 }));
const leaves = Array.from({ length: 90 }, () => ({ x: rand() * W, y: 300 + rand() * 230, a: rand() * 6.28, s: 8 + rand() * 22, c: rand() }));

// ---------- story state ----------
const HOTSPOTS = [
  { id: 'fountain', label: 'Moon Fountain', x: 92, y: 318, w: 215, h: 185, stand: 330 },
  { id: 'drawer', label: 'Seed Drawer', x: 408, y: 322, w: 150, h: 150, stand: 500 },
  { id: 'cat', label: 'Pip the Cat', x: 552, y: 442, w: 92, h: 66, stand: 548 },
  { id: 'orchid', label: 'Moon Orchid Pot', x: 716, y: 300, w: 170, h: 205, stand: 700 },
  { id: 'wheel', label: 'Skylight Wheel', x: 948, y: 300, w: 128, h: 175, stand: 940 },
  { id: 'scope', label: 'Brass Telescope', x: 1102, y: 262, w: 150, h: 220, stand: 1090 },
];
const ITEM_NAMES = { key: 'Brass Key', vial: 'Glass Vial', fullVial: 'Vial of Moonwater', seeds: 'Star Seeds' };

function freshState() {
  return {
    x: 672, targetX: null, pending: null, facing: 1, walkPhase: 0, moving: false,
    verb: 'use', selected: null, focus: -1, hover: null, help: false,
    inventory: ['key', 'vial'],
    vialFull: false, drawerOpen: false, planted: false, watered: false,
    skylight: false, bloomed: false, catTalks: 0, wheelTurn: 0,
    speaker: 'Mira', line: 'Dawn is coming and the moon orchid is still asleep. Water, seeds, moonlight — in that order, Mira.',
    objective: 'Objective: wake the moon orchid before dawn',
  };
}
let S = freshState();
const shot = new URLSearchParams(location.search).get('shot');
if (shot === '2') {
  Object.assign(S, { x: 338, vialFull: true, drawerOpen: true, inventory: ['key', 'fullVial', 'seeds'], selected: 'seeds',
    speaker: 'Mira', line: 'Moonwater in the vial, star seeds in my pocket. Now the orchid pot — gently does it.',
    objective: 'Objective: plant the star seeds in the moon orchid pot' });
} else if (shot === '3') {
  Object.assign(S, { x: 662, vialFull: false, drawerOpen: true, planted: true, watered: true, skylight: true, bloomed: true,
    inventory: ['key', 'vial', 'seeds'], speaker: 'Mira',
    line: 'There you are. One silver bloom, right on time — the conservatory can wake up now.',
    objective: 'The moon orchid has bloomed — you did it!' });
}
function say(speaker, line) { S.speaker = speaker; S.line = line; statusEl.textContent = speaker + ': ' + line; }
say(S.speaker, S.line);

// ---------- tiny synth chimes (user gesture only) ----------
let audio = null;
function chime(notes) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, audio.currentTime + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + i * 0.09 + 0.35);
      o.connect(g).connect(audio.destination); o.start(audio.currentTime + i * 0.09); o.stop(audio.currentTime + i * 0.09 + 0.4);
    });
  } catch (e) { /* sound is decoration only */ }
}

// ---------- puzzle logic ----------
function maybeBloom() {
  if (S.planted && S.watered && S.skylight && !S.bloomed) {
    S.bloomed = true; S.objective = 'The moon orchid has bloomed — you did it!';
    say('Mira', 'There you are. One silver bloom, right on time — the conservatory can wake up now.');
    chime([523, 659, 784, 1047]);
    return true;
  }
  return false;
}
function interact(hot) {
  const item = S.selected;
  const done = (line, notes) => { say('Mira', line); if (notes) chime(notes); S.selected = null; };
  if (hot.id === 'fountain') {
    if (item === 'vial' || (S.verb === 'use' && !item && !S.vialFull)) {
      S.vialFull = true; S.inventory = S.inventory.map(i => i === 'vial' ? 'fullVial' : i);
      S.objective = S.drawerOpen ? 'Objective: plant the star seeds in the moon orchid pot' : 'Objective: unlock the seed drawer with the brass key';
      return done('Filled to the brim. It glitters like it remembers the moon.', [659, 880]);
    }
    if (item === 'fullVial') return done('It is already full. Any more and I would be wearing it.');
    return done(S.verb === 'talk' ? 'Lovely splashing. Very conversational.' : 'The fountain catches moonlight and keeps it. Perfect for the orchid.');
  }
  if (hot.id === 'drawer') {
    if (!S.drawerOpen && (item === 'key' || (S.verb === 'use' && !item))) {
      S.drawerOpen = true; if (!S.inventory.includes('seeds')) S.inventory.push('seeds');
      S.objective = S.vialFull ? 'Objective: plant the star seeds in the moon orchid pot' : 'Objective: fill the glass vial at the moon fountain';
      return done('Click! Star seeds, still warm from last summer. Into my pocket you go.', [440, 587, 880]);
    }
    if (S.drawerOpen) return done('Empty now, apart from labels in Grandmother\u2019s handwriting: \u201cplant by moonlight.\u201d');
    return done('Locked tight. The brass key in my pocket should fit.');
  }
  if (hot.id === 'orchid') {
    if (item === 'seeds' || (S.verb === 'use' && !item && S.inventory.includes('seeds') && !S.planted)) {
      if (S.planted) return done('Already planted. Seeds dislike being buried twice.');
      S.planted = true; S.objective = S.watered ? 'Objective: crank the skylight wheel open' : 'Objective: water the seeds with moonwater';
      return done('Three star seeds, tucked in like they are going to bed. Now they need moonwater.', [523, 784]);
    }
    if (item === 'fullVial' || (S.verb === 'use' && !item && S.vialFull && S.planted && !S.watered)) {
      if (!S.planted) return done('Water first, seeds second? No — the soil would just sulk. Plant, then water.');
      S.watered = true; S.vialFull = false; S.inventory = S.inventory.map(i => i === 'fullVial' ? 'vial' : i);
      S.objective = 'Objective: crank the skylight wheel open';
      if (!maybeBloom()) done('Drink up, little stars. Now for real moonlight — the skylight wheel.', [587, 880]);
      return;
    }
    if (S.bloomed) return done('Silver petals, gold heart. Worth every cold toe tonight.');
    return done(S.planted ? 'Planted and waiting. It needs moonwater, then moonlight.' : 'An empty pot with a nameplate: \u201cMoon Orchid — wakes for moonlight.\u201d');
  }
  if (hot.id === 'wheel') {
    if (S.verb === 'look') return done('The skylight wheel. Rusted, theatrical, and exactly as heavy as it looks.');
    if (!S.skylight) {
      S.skylight = true; S.wheelTurn = 1;
      if (!maybeBloom()) {
        S.objective = S.planted && S.watered ? S.objective : 'Objective: plant and water the star seeds';
        done('Creak… groan… open! A ribbon of moonlight, right where it should be.', [392, 523, 659]);
      }
      return;
    }
    return done('The skylight is open. The moon is doing its part beautifully.');
  }
  if (hot.id === 'cat') {
    const hints = [
      'Pip: \u201cMrrp.\u201d (Translation: the fountain first, obviously.)',
      'Pip: \u201cMiao.\u201d (Translation: your brass key fits the seed drawer.)',
      'Pip: \u201cPurr.\u201d (Translation: seeds, water, then the big wheel. I supervise.)',
      'Pip blinks slowly. In cat, that means \u201cyou have got this.\u201d',
    ];
    say('Pip', hints[Math.min(S.catTalks++, hints.length - 1)].replace(/^Pip: /, ''));
    chime([880, 740]); S.selected = null; return;
  }
  if (hot.id === 'scope') {
    return done(S.bloomed ? 'Through the telescope the moon looks pleased with itself. Fair enough.'
      : 'The moon, huge and patient. It is waiting for the skylight to open.');
  }
}
function goTo(hot) { S.targetX = hot.stand; S.pending = hot; S.facing = hot.stand >= S.x ? 1 : -1; }

// ---------- painting helpers ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function ellipse(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill(); }
function poly(points, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]); ctx.closePath(); ctx.fill(); }
function line(x1, y1, x2, y2, color, width) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function leafShape(x, y, len, angle, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0); ctx.fill(); ctx.restore();
}
function plant(x, y, scale, dark) {
  const greens = dark ? ['#123c33', '#17503f', '#1d654c'] : ['#1d6a4e', '#27855f', '#35a06f'];
  for (let i = 0; i < 9; i++) {
    const a = -2.7 + i * 0.34 + Math.sin(x + i) * 0.12;
    leafShape(x, y, (46 + (i % 4) * 16) * scale, a, greens[i % 3]);
  }
  ellipse(x, y, 10 * scale, 7 * scale, greens[1]);
}

// ---------- the painted scene ----------
function drawScene(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 540);
  sky.addColorStop(0, '#101a45'); sky.addColorStop(0.55, '#1d3468'); sky.addColorStop(1, '#2c5a6e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 545);
  for (const s of stars) { ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t / 900 + s.p); ellipse(s.x, s.y, s.r, s.r, '#eaf2ff'); }
  ctx.globalAlpha = 1;
  // moon + halo
  const halo = ctx.createRadialGradient(1052, 92, 10, 1052, 92, 190);
  halo.addColorStop(0, 'rgba(255,244,196,0.55)'); halo.addColorStop(1, 'rgba(255,244,196,0)');
  ctx.fillStyle = halo; ctx.fillRect(830, 0, 450, 330);
  ellipse(1052, 92, 52, 52, '#fdf3cf'); ellipse(1034, 78, 10, 8, '#ead9a8'); ellipse(1068, 108, 13, 10, '#ead9a8'); ellipse(1058, 70, 6, 5, '#ead9a8');
  // distant hills through glass
  poly([[0, 360], [180, 285], [360, 350], [560, 275], [780, 355], [1010, 290], [1280, 360], [1280, 545], [0, 545]], '#173d4d');
  poly([[0, 415], [260, 345], [520, 410], [820, 340], [1080, 405], [1280, 365], [1280, 545], [0, 545]], '#123332');
  // glasshouse arches
  ctx.strokeStyle = 'rgba(190,225,235,0.5)'; ctx.lineWidth = 5;
  for (const cx of [120, 400, 680, 960, 1200]) { ctx.beginPath(); ctx.arc(cx, 545, 300, Math.PI, 0); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(160,205,220,0.28)'; ctx.lineWidth = 3;
  for (const y of [150, 255, 365]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(640, y - 95, 1280, y); ctx.stroke(); }
  for (let x = 80; x < 1280; x += 160) line(x, 60 + Math.abs(x - 640) * 0.08, x, 545, 'rgba(160,205,220,0.22)', 3);
  // skylight opening + moonbeam
  if (S.skylight) {
    poly([[880, 38], [1160, 38], [900, 505], [720, 505]], 'rgba(255,242,190,0.20)');
    poly([[950, 38], [1090, 38], [860, 505], [770, 505]], 'rgba(255,248,214,0.20)');
  }
  rr(826, 22, 262, 34, 14); ctx.fillStyle = S.skylight ? '#0d1b3e' : 'rgba(120,170,200,0.35)'; ctx.fill();
  ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(S.skylight ? '✦ SKYLIGHT OPEN ✦' : 'SKYLIGHT', 957, 45);
  // hanging lanterns
  for (const [lx, ly] of [[210, 150], [520, 105], [760, 165]]) {
    line(lx, 0, lx, ly - 22, 'rgba(230,220,180,0.55)', 2);
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 62);
    g.addColorStop(0, 'rgba(255,205,110,0.75)'); g.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = g; ctx.fillRect(lx - 62, ly - 62, 124, 124);
    rr(lx - 17, ly - 22, 34, 44, 12); ctx.fillStyle = '#ffca6a'; ctx.fill();
    ctx.strokeStyle = '#7a5320'; ctx.lineWidth = 3; ctx.stroke(); line(lx - 17, ly, lx + 17, ly, '#a8742c', 2);
  }
  // stone floor with perspective tiles
  const floor = ctx.createLinearGradient(0, 470, 0, 545);
  floor.addColorStop(0, '#3d4a5c'); floor.addColorStop(1, '#232f42');
  ctx.fillStyle = floor; ctx.fillRect(0, 470, W, 75);
  ctx.strokeStyle = 'rgba(200,220,235,0.20)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(i * 128, 470); ctx.lineTo(i * 128 - 70, 545); ctx.stroke(); }
  for (const y of [492, 518]) line(0, y, W, y, 'rgba(200,220,235,0.18)', 2);
  ellipse(640, 520, 560, 26, 'rgba(255,225,160,0.07)');
  // back plants
  plant(70, 478, 1.25, true); plant(360, 486, 1.0, true); plant(640, 480, 1.15, true);
  plant(900, 488, 0.95, true); plant(1225, 480, 1.3, true);
  for (const l of leaves) if (l.y > 430) leafShape(l.x, l.y, l.s, l.a, l.c > 0.5 ? 'rgba(35,120,85,0.5)' : 'rgba(22,85,66,0.55)');
}
function drawFountain(t) {
  ellipse(200, 505, 118, 20, 'rgba(0,0,0,0.35)');
  poly([[105, 452], [295, 452], [272, 508], [128, 508]], '#5d7186');
  ellipse(200, 452, 96, 20, '#7e97ad'); ellipse(200, 450, 84, 16, '#57b6c9');
  ctx.strokeStyle = 'rgba(220,250,255,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(200, 450, 24 + i * 22 + Math.sin(t / 500 + i) * 3, 5 + i * 4, 0, 0, 6.29); ctx.stroke(); }
  rr(188, 368, 24, 82, 9); ctx.fillStyle = '#6d8499'; ctx.fill();
  ellipse(200, 368, 48, 13, '#7e97ad'); ellipse(200, 366, 38, 10, '#57b6c9');
  ellipse(200, 330, 15, 20, '#8fa9bd'); ellipse(200, 318, 9, 9, '#a9c2d4');
  ctx.strokeStyle = 'rgba(190,240,255,0.9)'; ctx.lineWidth = 3;
  for (const dx of [-34, -16, 16, 34]) { ctx.beginPath(); ctx.moveTo(200, 336); ctx.quadraticCurveTo(200 + dx, 392, 200 + dx * 1.25, 446); ctx.stroke(); }
  for (let i = 0; i < 7; i++) ellipse(160 + i * 14, 438 + Math.sin(t / 240 + i * 2) * 4, 2.4, 2.4, '#dff7ff');
  plant(96, 492, 0.8, false); plant(308, 494, 0.75, false);
}
function drawDrawer() {
  ellipse(483, 500, 92, 15, 'rgba(0,0,0,0.35)');
  rr(410, 352, 146, 142, 10); ctx.fillStyle = '#6b4630'; ctx.fill(); ctx.strokeStyle = '#3f2818'; ctx.lineWidth = 4; ctx.stroke();
  rr(410, 330, 146, 30, 9); ctx.fillStyle = '#7d5438'; ctx.fill(); ctx.stroke();
  for (let r = 0; r < 3; r++) {
    const y = 372 + r * 40, open = S.drawerOpen && r === 1;
    rr(424, y + (open ? 10 : 0), 118, 32, 6); ctx.fillStyle = open ? '#2e1d12' : '#7d5438'; ctx.fill();
    ctx.strokeStyle = '#3f2818'; ctx.lineWidth = 3; ctx.stroke();
    if (open) { for (let i = 0; i < 6; i++) ellipse(448 + i * 15, y + 16, 5, 4, '#ffe28a'); }
    ellipse(483, y + 16 + (open ? 10 : 0), 7, 7, '#d9b96a');
    rr(446, y + 6, 74, 10, 4); ctx.fillStyle = 'rgba(245,230,200,0.85)'; ctx.fill();
  }
  plant(483, 332, 0.62, false); ellipse(483, 330, 26, 12, '#9a5a44');
  ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('SEEDS', 483, 351);
}
function drawOrchid(t) {
  ellipse(800, 512, 96, 16, 'rgba(0,0,0,0.38)');
  poly([[742, 438], [858, 438], [838, 510], [762, 510]], '#a85f45');
  rr(734, 420, 132, 30, 10); ctx.fillStyle = '#c17355'; ctx.fill(); ctx.strokeStyle = '#6e3a28'; ctx.lineWidth = 3; ctx.stroke();
  ellipse(800, 426, 56, 11, '#3a2a20');
  rr(750, 468, 100, 24, 6); ctx.fillStyle = '#f2dfae'; ctx.fill(); ctx.strokeStyle = '#8a6a34'; ctx.stroke();
  ctx.fillStyle = '#5a4020'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('MOON ORCHID', 800, 484);
  // leaves / sprout / bloom by stage
  leafShape(800, 424, 74, -2.75, '#27855f'); leafShape(800, 424, 82, -0.4, '#1d6a4e');
  leafShape(800, 424, 58, -1.95, '#35a06f'); leafShape(800, 424, 58, -1.2, '#2b8a63');
  if (S.planted && !S.bloomed) {
    line(800, 424, 800, 372, '#35a06f', 6);
    leafShape(800, 392, 34, -2.5, '#57c184'); leafShape(800, 382, 34, -0.65, '#57c184');
    ellipse(800, 362, 13, 18, S.watered ? '#cfd8ff' : '#8fa58f');
    if (S.watered) for (let i = 0; i < 5; i++) ellipse(772 + i * 14, 340 + Math.sin(t / 400 + i) * 5, 2.5, 2.5, '#fff3b0');
  }
  if (S.bloomed) {
    line(800, 424, 800, 330, '#35a06f', 7);
    const g = ctx.createRadialGradient(800, 308, 4, 800, 308, 120);
    g.addColorStop(0, 'rgba(255,246,200,0.85)'); g.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = g; ctx.fillRect(680, 188, 240, 240);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.sin(t / 1400) * 0.05;
      ctx.save(); ctx.translate(800, 308); ctx.rotate(a);
      ctx.fillStyle = i % 2 ? '#eef1ff' : '#dbe4ff';
      ctx.beginPath(); ctx.ellipse(42, 0, 46, 19, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#9db4e8'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    ellipse(800, 308, 20, 20, '#ffd76a'); ellipse(800, 308, 10, 10, '#ffae3d');
    for (let i = 0; i < 12; i++) ellipse(730 + (i * 37) % 150, 250 + ((i * 53 + t / 28) % 130), 3, 3, 'rgba(255,240,180,0.9)');
  }
}
function drawWheelScopeCat(t) {
  // skylight wheel
  ellipse(1012, 505, 66, 13, 'rgba(0,0,0,0.35)');
  poly([[994, 410], [1030, 410], [1042, 505], [982, 505]], '#54677c');
  ctx.save(); ctx.translate(1012, 372); ctx.rotate(S.skylight ? 1.15 : 0.15 + Math.sin(t / 2000) * 0.02);
  ctx.strokeStyle = '#c99b4a'; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(0, 0, 52, 0, 6.29); ctx.stroke();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; line(0, 0, Math.cos(a) * 52, Math.sin(a) * 52, '#c99b4a', 8); ellipse(Math.cos(a) * 58, Math.sin(a) * 58, 9, 9, '#e3bc68'); }
  ctx.restore(); ellipse(1012, 372, 15, 15, '#7a5a26'); ellipse(1012, 372, 7, 7, '#e3bc68');
  // telescope
  line(1148, 402, 1112, 505, '#6b4a2c', 9); line(1148, 402, 1188, 505, '#6b4a2c', 9); line(1148, 402, 1148, 505, '#54381f', 8);
  ctx.save(); ctx.translate(1148, 382); ctx.rotate(-0.58);
  rr(-18, -24, 128, 48, 20); ctx.fillStyle = '#b8893f'; ctx.fill(); ctx.strokeStyle = '#6e4f1e'; ctx.lineWidth = 4; ctx.stroke();
  rr(86, -29, 36, 58, 12); ctx.fillStyle = '#8a6428'; ctx.fill(); ctx.stroke();
  ellipse(120, 0, 8, 24, '#bfe6ff'); rr(-46, -13, 34, 26, 9); ctx.fillStyle = '#6e4f1e'; ctx.fill(); ctx.restore();
  // Pip the cat on a cushion
  ellipse(596, 505, 58, 14, 'rgba(0,0,0,0.35)'); ellipse(596, 492, 56, 17, '#7c3f63'); ellipse(596, 487, 50, 14, '#96507a');
  ellipse(592, 470, 40, 22, '#e8914f'); ellipse(630, 452, 21, 19, '#f0a05c');
  poly([[616, 440], [620, 420], [630, 438]], '#e8914f'); poly([[634, 438], [646, 422], [648, 442]], '#e8914f');
  poly([[619, 437], [621, 427], [627, 437]], '#f6c6c6'); poly([[638, 436], [644, 428], [645, 439]], '#f6c6c6');
  ellipse(624, 452, 3.2, 4.5, '#26303a'); ellipse(638, 452, 3.2, 4.5, '#26303a');
  poly([[629, 459], [634, 459], [631, 463]], '#b84a5a');
  ctx.strokeStyle = '#c96f35'; ctx.lineWidth = 4;
  for (const dx of [-22, -6, 10]) { ctx.beginPath(); ctx.arc(592 + dx, 466, 12, 3.4, 5.6); ctx.stroke(); }
  ctx.strokeStyle = '#e8914f'; ctx.lineWidth = 10; ctx.beginPath();
  ctx.moveTo(556, 478); ctx.quadraticCurveTo(522, 470 + Math.sin(t / 500) * 7, 530, 438 + Math.sin(t / 500) * 6); ctx.stroke();
  ellipse(614, 488, 14, 7, '#f6c48a'); ellipse(580, 490, 14, 7, '#f6c48a');
}

function drawMira(t) {
  const bob = S.moving ? Math.abs(Math.sin(S.walkPhase)) * 6 : Math.sin(t / 700) * 1.6;
  const x = S.x, feet = 528 - bob, f = S.facing;
  ellipse(x, 532, 46, 10, 'rgba(0,0,0,0.42)');
  const swing = S.moving ? Math.sin(S.walkPhase) * 17 : 0;
  // legs + boots
  line(x - 4, feet - 58, x - 12 + swing, feet - 8, '#33415e', 15);
  line(x + 8, feet - 58, x + 16 - swing, feet - 8, '#3d4d6e', 15);
  ellipse(x - 10 + swing, feet - 4, 15, 7, '#5a3a26'); ellipse(x + 20 - swing, feet - 4, 15, 7, '#5a3a26');
  // teal coat dress
  poly([[x - 27, feet - 142], [x + 29, feet - 142], [x + 42, feet - 52], [x - 40, feet - 52]], '#177e7a');
  poly([[x - 27, feet - 142], [x + 2, feet - 142], [x - 2, feet - 52], [x - 40, feet - 52]], '#1b948c');
  rr(x - 30, feet - 96, 62, 13, 6); ctx.fillStyle = '#7a4a2a'; ctx.fill(); ellipse(x + 2, feet - 89, 8, 7, '#e3bc68');
  // satchel
  rr(x - 44 * f - 4, feet - 92, 30, 34, 8); ctx.fillStyle = '#a86a3c'; ctx.fill(); ctx.strokeStyle = '#6e4423'; ctx.lineWidth = 3; ctx.stroke();
  line(x + 18 * f, feet - 140, x - 30 * f, feet - 88, '#6e4423', 6);
  // arms
  const armSwing = S.moving ? Math.sin(S.walkPhase) * 12 : Math.sin(t / 700) * 3;
  line(x - 24, feet - 134, x - 40, feet - 78 + armSwing, '#14665f', 14);
  line(x + 26, feet - 134, x + 42, feet - 80 - armSwing, '#177e7a', 14);
  ellipse(x - 41, feet - 74 + armSwing, 8, 8, '#f2c49b'); ellipse(x + 43, feet - 76 - armSwing, 8, 8, '#f2c49b');
  // scarf, head, hair bun
  rr(x - 24, feet - 158, 50, 18, 9); ctx.fillStyle = '#e8b64c'; ctx.fill();
  poly([[x + 12 * f, feet - 146], [x + 34 * f, feet - 142], [x + 24 * f, feet - 108], [x + 6 * f, feet - 114]], '#d99f35');
  ellipse(x + 3 * f, feet - 178, 27, 30, '#f2c49b');
  ctx.fillStyle = '#4a2c20'; ctx.beginPath(); ctx.arc(x - 2 * f, feet - 190, 28, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ellipse(x - 24 * f, feet - 208, 15, 15, '#4a2c20'); ellipse(x - 24 * f, feet - 208, 6, 6, '#e8b64c');
  poly([[x - 27, feet - 190], [x - 18, feet - 190], [x - 20, feet - 148], [x - 30, feet - 152]], '#4a2c20');
  ellipse(x + 14 * f, feet - 178, 3.4, 5, '#26303a'); ellipse(x + 24 * f, feet - 166, 6, 4, 'rgba(240,140,120,0.65)');
  ctx.strokeStyle = '#9a5a44'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + 15 * f, feet - 166, 8, 0.25, 1.25); ctx.stroke();
  // watering-can hairpin sparkle
  ellipse(x - 8 * f, feet - 200, 4, 4, '#ffe28a');
}
function drawHotspotTags(t) {
  HOTSPOTS.forEach((h, i) => {
    const active = S.hover === h || S.focus === i;
    if (active) { rr(h.x, h.y, h.w, h.h, 18); ctx.strokeStyle = 'rgba(255,226,138,0.95)'; ctx.lineWidth = 4; ctx.setLineDash([10, 7]); ctx.stroke(); ctx.setLineDash([]); }
    const cx = h.x + h.w / 2, cy = h.y - 14 + Math.sin(t / 600 + i) * 2;
    ctx.font = 'bold 16px Georgia, serif';
    const w = ctx.measureText(h.label).width + 34;
    rr(cx - w / 2, cy - 17, w, 32, 16);
    ctx.fillStyle = active ? 'rgba(255,214,106,0.96)' : 'rgba(16,28,58,0.82)'; ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(255,226,138,0.75)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = active ? '#3a2a10' : '#ffe9b0'; ctx.textAlign = 'center';
    ctx.fillText('✦ ' + h.label, cx, cy + 5);
  });
}
function drawItemIcon(id, cx, cy, scale) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  if (id === 'key') {
    ctx.strokeStyle = '#e3bc68'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(-14, -8, 13, 0, 6.29); ctx.stroke();
    line(-4, 2, 26, 26, '#e3bc68', 8); line(16, 16, 26, 8, '#e3bc68', 7); line(24, 24, 34, 16, '#e3bc68', 7);
    ellipse(-14, -8, 5, 5, '#fff0bc');
  } else if (id === 'seeds') {
    poly([[-24, -18], [24, -18], [18, 28], [-18, 28]], '#c98d54');
    rr(-24, -28, 48, 16, 6); ctx.fillStyle = '#a86a3c'; ctx.fill();
    for (const [dx, dy] of [[-11, 2], [0, -4], [11, 2], [-6, 15], [7, 15]]) ellipse(dx, dy, 6, 8, '#ffe28a');
    ctx.fillStyle = '#5a3a1a'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('STAR', 0, 26);
  } else {
    const full = id === 'fullVial';
    rr(-9, -32, 18, 12, 4); ctx.fillStyle = '#a86a3c'; ctx.fill();
    poly([[-8, -20], [8, -20], [20, 8], [16, 30], [-16, 30], [-20, 8]], 'rgba(190,235,255,0.5)');
    ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = 3; ctx.stroke();
    if (full) { poly([[-16, 2], [16, 2], [14, 28], [-14, 28]], '#57b6c9'); ellipse(-5, 12, 3, 3, '#eaffff'); ellipse(7, 19, 2.4, 2.4, '#eaffff'); }
    line(-11, -8, -13, 20, 'rgba(255,255,255,0.85)', 4);
  }
  ctx.restore();
}
function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(' '); let row = '', rows = 0;
  for (const word of words) {
    const test = row ? row + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && row) { ctx.fillText(row, x, y + rows * lineHeight); row = word; rows++; }
    else row = test;
  }
  if (row) ctx.fillText(row, x, y + rows * lineHeight);
  return rows + 1;
}
function drawUI(t) {
  // title + objective ribbon
  rr(22, 18, 470, 74, 18); ctx.fillStyle = 'rgba(10,18,44,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,138,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('The Moon Orchid Conservatory', 42, 52);
  ctx.fillStyle = '#cfe6ff'; ctx.font = '17px Georgia, serif'; ctx.fillText(S.objective, 42, 78);
  // dialogue panel
  const panel = ctx.createLinearGradient(0, 545, 0, 720);
  panel.addColorStop(0, '#1a2447'); panel.addColorStop(1, '#101832');
  ctx.fillStyle = panel; ctx.fillRect(0, 545, W, 175);
  line(0, 545, W, 545, '#d9b96a', 4);
  rr(26, 556, 760, 74, 16); ctx.fillStyle = 'rgba(255,248,225,0.97)'; ctx.fill();
  ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 3; ctx.stroke();
  poly([[120, 626], [150, 626], [128, 646]], 'rgba(255,248,225,0.97)');
  ctx.textAlign = 'left'; ctx.fillStyle = '#8a5a1e'; ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(S.speaker.toUpperCase(), 48, 580);
  ctx.fillStyle = '#26304a'; ctx.font = '20px Georgia, serif';
  wrapText(S.line, 48, 604, 716, 23);
  // verb buttons
  ['look', 'use', 'talk'].forEach((verb, i) => {
    const x = 812 + i * 104, active = S.verb === verb;
    rr(x, 560, 94, 44, 14); ctx.fillStyle = active ? '#ffca6a' : 'rgba(255,255,255,0.12)'; ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(255,226,138,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = active ? '#3a2a10' : '#ffe9b0'; ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(verb[0].toUpperCase() + verb.slice(1), x + 47, 589);
  });
  ctx.fillStyle = '#cfe6ff'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(S.selected ? 'Using: ' + ITEM_NAMES[S.selected] + ' → click a hotspot' : 'Tip: pick an object, then a hotspot. H = help, Tab+Enter works too.', 812, 626);
  // inventory strip
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 17px Georgia, serif'; ctx.fillText('INVENTORY', 28, 668);
  S.inventory.forEach((id, i) => {
    const x = 150 + i * 205, active = S.selected === id;
    rr(x, 640, 190, 66, 16);
    ctx.fillStyle = active ? 'rgba(255,202,106,0.95)' : 'rgba(255,255,255,0.10)'; ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(255,226,138,0.6)'; ctx.lineWidth = active ? 4 : 2; ctx.stroke();
    drawItemIcon(id, x + 42, 673, 0.82);
    ctx.fillStyle = active ? '#3a2a10' : '#fff3d0'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'left';
    wrapText(ITEM_NAMES[id], x + 78, 670, 108, 19);
    ctx.fillStyle = active ? '#7a5320' : 'rgba(207,230,255,0.8)'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText('key ' + (i + 1), x + 178, 656);
  });
  for (let i = S.inventory.length; i < 4; i++) {
    const x = 150 + i * 205; rr(x, 640, 190, 66, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(207,230,255,0.35)'; ctx.font = 'italic 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('empty satchel pocket', x + 95, 678);
  }
  if (S.bloomed) {
    rr(390, 108, 500, 58, 20); ctx.fillStyle = 'rgba(255,214,106,0.94)'; ctx.fill();
    ctx.strokeStyle = '#fff8dc'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#4a3410'; ctx.font = 'bold 28px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('✦ THE MOON ORCHID BLOOMS ✦', 640, 146);
  }
  if (S.help) {
    rr(330, 150, 620, 300, 24); ctx.fillStyle = 'rgba(10,18,44,0.94)'; ctx.fill();
    ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 28px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('How to play', 640, 198);
    ctx.fillStyle = '#eaf2ff'; ctx.font = '20px Georgia, serif'; ctx.textAlign = 'left';
    const rows = ['Click a glowing hotspot — Mira walks over and uses it.',
      'Click an inventory object, then a hotspot, to combine them.',
      'Look / Use / Talk change what a click means. Pip gives hints.',
      'Keyboard: ← → or A/D walk · Tab cycles · Enter interacts',
      '1–3 select objects · L/U/T verbs · R restart · H closes this.'];
    rows.forEach((row, i) => ctx.fillText(row, 375, 242 + i * 40));
  }
}
function draw(t) {
  ctx.clearRect(0, 0, W, H);
  drawScene(t); drawFountain(t); drawDrawer(); drawOrchid(t); drawWheelScopeCat(t);
  for (const f of fireflies) {
    const fx = f.x + Math.sin(t / 1300 * f.s + f.p) * 22, fy = f.y + Math.cos(t / 1100 * f.s + f.p) * 13;
    ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t / 700 + f.p)); ellipse(fx, fy, 3, 3, '#ffe98a');
  }
  ctx.globalAlpha = 1;
  drawMira(t); drawHotspotTags(t); drawUI(t);
}

// ---------- input: mouse + keyboard ----------
function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
}
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px'; canvas.style.height = Math.floor(H * scale) + 'px';
  canvas.style.left = Math.floor((innerWidth - W * scale) / 2) + 'px';
  canvas.style.top = Math.floor((innerHeight - H * scale) / 2) + 'px';
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas); fitCanvas();
function hotspotAt(p) { return HOTSPOTS.find(h => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y - 34 && p.y <= h.y + h.h) || null; }
canvas.addEventListener('pointermove', event => {
  S.hover = hotspotAt(toGame(event));
  canvas.style.cursor = S.hover ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', event => {
  const p = toGame(event); chime([740]);
  // verb buttons
  ['look', 'use', 'talk'].forEach((verb, i) => {
    if (p.x >= 812 + i * 104 && p.x <= 906 + i * 104 && p.y >= 560 && p.y <= 604) { S.verb = verb; say('Mira', verb === 'look' ? 'Eyes open. What am I missing?' : verb === 'talk' ? 'Right. Words first.' : 'Hands ready. Let us fix this.'); }
  });
  // inventory slots
  S.inventory.forEach((id, i) => {
    const x = 150 + i * 205;
    if (p.x >= x && p.x <= x + 190 && p.y >= 640 && p.y <= 706) {
      S.selected = S.selected === id ? null : id;
      say('Mira', S.selected ? ITEM_NAMES[id] + ' in hand. Where should it go?' : 'Back in the satchel it goes.');
    }
  });
  const hot = hotspotAt(p);
  if (hot) { S.focus = HOTSPOTS.indexOf(hot); goTo(hot); return; }
  if (p.y > 470 && p.y < 545) { S.targetX = Math.max(70, Math.min(1210, p.x)); S.pending = null; S.facing = S.targetX >= S.x ? 1 : -1; }
});
const keys = new Set();
addEventListener('keydown', event => {
  const k = event.key.toLowerCase();
  if (k === 'tab') { event.preventDefault(); S.focus = (S.focus + (event.shiftKey ? HOTSPOTS.length - 1 : 1)) % HOTSPOTS.length; say('Mira', HOTSPOTS[S.focus].label + '. Enter to go there.'); return; }
  if ((k === 'enter' || k === ' ') && S.focus >= 0) { event.preventDefault(); goTo(HOTSPOTS[S.focus]); return; }
  if (k >= '1' && k <= '3') { const id = S.inventory[Number(k) - 1]; if (id) { S.selected = S.selected === id ? null : id; say('Mira', S.selected ? ITEM_NAMES[id] + ' in hand.' : 'Satchel closed.'); } return; }
  if (k === 'l') S.verb = 'look'; if (k === 'u') S.verb = 'use'; if (k === 't') S.verb = 'talk';
  if (k === 'h') S.help = !S.help;
  if (k === 'r') { const keepShot = shot; S = freshState(); say(S.speaker, S.line); if (keepShot) location.search = ''; }
  keys.add(k);
});
addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  let vx = 0;
  if (keys.has('arrowleft') || keys.has('a')) vx -= 0.34;
  if (keys.has('arrowright') || keys.has('d')) vx += 0.34;
  if (vx) { S.targetX = null; S.pending = null; S.x = Math.max(60, Math.min(1220, S.x + vx * dt)); S.facing = vx > 0 ? 1 : -1; S.moving = true; S.walkPhase += dt / 95; }
  else if (S.targetX !== null) {
    const dx = S.targetX - S.x, step = 0.42 * dt;
    if (Math.abs(dx) <= step) {
      S.x = S.targetX; S.targetX = null; S.moving = false;
      if (S.pending) { const hot = S.pending; S.pending = null; interact(hot); }
    } else { S.x += Math.sign(dx) * step; S.facing = dx > 0 ? 1 : -1; S.moving = true; S.walkPhase += dt / 95; }
  } else S.moving = false;
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
