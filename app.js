// Interactive 3D bouquet: scene, camera and animation. Drawing lives in render.js.

import {
  TAU, GOLDEN, CFG, PALETTE, DOME_CENTER, MeshBuilder,
  rad, clamp, smoothstep, mix3, norm3, cross3, flowerFrame, interp1, makeRng,
  arrangeBouquet, buildPaper, buildRibbon, buildLeaves,
} from "./geometry.js";
import { SPECIES_BY_ID, getTemplate } from "./flowers.js";
import { Renderer } from "./render.js";
import { setupUI } from "./ui.js";

const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export const WRAPS = [
  { name: "Rose paper", light: [246, 164, 184], dark: [150, 62, 92], rim: [255, 226, 232] },
  { name: "Kraft", light: [206, 160, 108], dark: [106, 72, 42], rim: [244, 214, 170] },
  { name: "Midnight", light: [84, 108, 190], dark: [20, 30, 76], rim: [180, 200, 255] },
  { name: "Sage", light: [164, 196, 160], dark: [62, 96, 74], rim: [226, 244, 220] },
  { name: "Ivory", light: [244, 236, 220], dark: [150, 138, 118], rim: [255, 252, 244] },
  { name: "Noir", light: [78, 76, 86], dark: [24, 22, 30], rim: [214, 180, 110] },
];

export const RIBBONS = [
  { name: "Pearl", light: [255, 236, 226], dark: [176, 120, 124] },
  { name: "Scarlet", light: [255, 70, 84], dark: [120, 4, 24] },
  { name: "Gold", light: [255, 214, 110], dark: [150, 96, 18] },
  { name: "Sky", light: [160, 214, 255], dark: [40, 90, 170] },
  { name: "Plum", light: [200, 140, 240], dark: [80, 30, 120] },
];

const mixOf = (...codes) => (n) => Array.from({ length: n }, (_, i) => codes[i % codes.length]);

// A code is [speciesId, colourIndex].
export const PRESETS = [
  { name: "Classic", wrap: 0, ribbon: 0, main: mixOf(["lily", 0]), filler: mixOf(["rose", 0], ["rose", 0], ["rose", 1]) },
  { name: "Spring", wrap: 3, ribbon: 3, main: mixOf(["tulip", 3], ["daffodil", 0], ["tulip", 1]), filler: mixOf(["daisy", 0], ["cherry", 0], ["daffodil", 1]) },
  { name: "Sunny", wrap: 1, ribbon: 2, main: mixOf(["sunflower", 0], ["sunflower", 1], ["sunflower", 0]), filler: mixOf(["daisy", 0], ["mum", 0], ["poppy", 1]) },
  { name: "Romance", wrap: 5, ribbon: 1, main: mixOf(["rose", 2], ["peony", 0], ["rose", 2]), filler: mixOf(["rose", 2], ["carnation", 0], ["rose", 0]) },
  { name: "Ocean", wrap: 2, ribbon: 3, main: mixOf(["hydrangea", 0], ["anemone", 1], ["lotus", 2]), filler: mixOf(["rose", 4], ["lavender", 1], ["daisy", 0]) },
  { name: "Zen", wrap: 4, ribbon: 4, main: mixOf(["lotus", 0], ["orchid", 0], ["orchid", 1]), filler: mixOf(["cherry", 0], ["lavender", 0], ["cherry", 2]) },
  { name: "Autumn", wrap: 1, ribbon: 1, main: mixOf(["dahlia", 2], ["sunflower", 1], ["dahlia", 1]), filler: mixOf(["mum", 1], ["carnation", 1], ["poppy", 0]) },
  { name: "Garden", wrap: 3, ribbon: 0, main: mixOf(["hibiscus", 0], ["dahlia", 3], ["peony", 1], ["poppy", 2], ["lily", 2]), filler: mixOf(["anemone", 0], ["hydrangea", 1], ["daisy", 2], ["lavender", 0], ["mum", 3], ["tulip", 2]) },
];

const SLOTS = arrangeBouquet();
export const MAIN_COUNT = SLOTS.lilies.length;
export const FILLER_COUNT = SLOTS.roses.length;

function at(axis, reach) {
  return [DOME_CENTER[0] + axis[0] * reach, DOME_CENTER[1] + axis[1] * reach, DOME_CENTER[2] + axis[2] * reach];
}

// Expand one bouquet slot into the flower heads that fill it.
function headsFor(slot, speciesId, colorIndex) {
  const species = SPECIES_BY_ID.get(speciesId);
  const isMain = slot < MAIN_COUNT;
  const axis = isMain ? SLOTS.lilies[slot] : SLOTS.roses[slot - MAIN_COUNT];
  const rng = makeRng(100 + slot);
  const size = (isMain ? rng.uniform(0.95, 1.06) : 0.66) * (species.scale ?? 1);
  const origin = at(axis, isMain ? 1.8 : 1.88);
  const spin = rng.uniform(0, TAU);
    const cluster = species.cluster;

  if (!cluster) {
    return [{ origin, frame: flowerFrame(axis, spin), size, template: getTemplate(speciesId, colorIndex, true) }];
  }

  // Cluster species: many tiny heads sharing a coarser template.
  const small = cluster.size * (isMain ? 1 : 0.62);
  const count = Math.round(cluster.count * (isMain ? 1 : 0.55));
  const template = getTemplate(speciesId, colorIndex, false);
  const base = flowerFrame(axis, spin);
  const heads = [];
  for (let i = 0; i < count; i++) {
    const q = (i + 0.5) / count;
    const a = GOLDEN * i;
    let local;
    let normal;
    if (cluster.kind === "spike") {
      const r = (0.2 * (1 - q) + 0.04) * size;
      local = [r * Math.cos(a), (0.95 * q - 0.05) * size, r * Math.sin(a)];
      normal = norm3([Math.cos(a), 0.7, Math.sin(a)]);
    } else {
      const wide = cluster.kind === "ball" ? 0.92 : 1;
      const h = 1 - q * wide;
      const ringR = Math.sqrt(Math.max(0, 1 - h * h));
      normal = [ringR * Math.cos(a), h, ringR * Math.sin(a)];
      const R = (cluster.kind === "ball" ? 0.58 : 0.55) * size;
      local = [normal[0] * R, normal[1] * R * 0.65, normal[2] * R];
    }
    const pos = [0, 1, 2].map((k) => origin[k] + local[0] * base[0][k] + local[1] * base[1][k] + local[2] * base[2][k]);
    const dir = [0, 1, 2].map((k) => normal[0] * base[0][k] + normal[1] * base[1][k] + normal[2] * base[2][k]);
    heads.push({ origin: pos, frame: flowerFrame(norm3(dir), a), size: small, template });
  }
  return heads;
}

// --- Morpho Butterfly ---
function buildWing() {
  const half = CFG.butterflySpan / 2;
  const foreAng = [-12, 2, 22, 42, 58, 72];
  const foreLim = [0.4, 0.74, 0.96, 1.08, 0.8, 0.0];
  const hindAng = [-84, -70, -48, -28, -8, 6];
  const hindLim = [0.0, 0.55, 0.8, 0.8, 0.66, 0.0];
  const points = [];
  const colors = [];
  const rows = 80;
  const cols = 28;
  for (let r = 0; r < rows; r++) {
    const ang = -84 + (156 * r) / (rows - 1);
    const limit = Math.max(interp1(ang, foreAng, foreLim), interp1(ang, hindAng, hindLim));
    for (let c = 0; c < cols; c++) {
      const q = c / (cols - 1);
      const x = Math.cos(rad(ang)) * limit * q * half;
      points.push([x, 0, Math.sin(rad(ang)) * limit * q * half]);
      let col = mix3(PALETTE.morphoLight, PALETTE.morphoBlue, smoothstep(0.1, 0.62, q));
      col = mix3(col, PALETTE.morphoEdge, smoothstep(0.8, 0.88, q));
      const spot = Math.sin(ang * 0.42) > 0.75 ? 1 : 0;
      colors.push(mix3(col, [230, 240, 255], smoothstep(0.9, 0.93, q) * spot));
    }
  }
  const wing = new MeshBuilder();
  wing.grid(points, colors, rows, cols);

  const body = new MeshBuilder();
  const dark = [92, 70, 62];
  body.sphere([0, 0, 0], [0.05, 0.05, 0.36], dark, 10);
  for (const sign of [-1, 1]) {
    const tip = [sign * 0.24 * half, 0.16 * half, 0.8 * half];
    body.tube([[0, 0.02, 0.42 * half], [sign * 0.12 * half, 0.12 * half, 0.62 * half], tip], [0.009], dark, 5);
    body.sphere(tip, [0.022, 0.022, 0.022], dark, 6);
  }
  return { wing: wing.build(), body: body.build() };
}

function flightPath(seconds) {
  const phase = (TAU * seconds) / CFG.loopSeconds;
  const early = seconds < 0 ? -seconds / CFG.introSeconds : 0;
  const orbit = phase - TAU * 1.3 * Math.pow(early, 1.6);
  const height = 2.15 + 0.28 * Math.sin(2 * phase + 0.6) + 0.1 * Math.sin(5 * phase);
  return [
    2.3 * Math.sin(orbit) - 5.0 * Math.pow(early, 7),
    height - 6.6 * Math.pow(early, 1.4),
    (1.9 + 0.5 * early) * Math.cos(orbit),
  ];
}

function flightPose(seconds) {
  const beat = Math.sin((CFG.butterflyFlaps * TAU * seconds) / CFG.loopSeconds);
  const p0 = flightPath(seconds - 0.04);
  const p1 = flightPath(seconds + 0.04);
  const ahead = norm3([p1[0] - p0[0], (p1[1] - p0[1]) * 0.6, p1[2] - p0[2]]);
  const side = norm3(cross3([-0.15, 1, 0.75], ahead));
  const base = flightPath(seconds);
  return {
    frame: [side, cross3(ahead, side), ahead],
    where: [base[0], base[1] - 0.05 * beat, base[2]],
    flap: rad(24 + 40 * beat),
  };
}

// --- Scene ---
export class FlowerScene {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.fx = document.getElementById("fx");
    this.ctx = this.fx.getContext("2d");
    this.renderer = new Renderer(canvas);
    this.state = state;

    this.butterfly = buildWing();
    this.slots = new Array(MAIN_COUNT + FILLER_COUNT);
    this.particles = [];
    this.hover = -1;
    this.insetRight = 0;
    this.insetBottom = 0;

    this.seconds = 0;
    this.clock = 0; // always advances, used for petals and regrowth
    this.paused = false;
    this.autoCamera = true;
    this.userYaw = rad(CFG.startAngle);
    this.userTilt = rad(CFG.cameraTilt);
    this.userZoom = 1.0;
    this.yawOffset = 0; // how far dragging has turned the spinning bouquet
    this.spinYaw = this.userYaw;

    this.buildWrapping();
    this.buildFlowers();
    this.resize();
  }

  // Paper, ribbon and leaves only change when the wrapping colours change.
  buildWrapping() {
    const wrap = WRAPS[this.state.wrap];
    const ribbon = RIBBONS[this.state.ribbon];
    Object.assign(PALETTE, {
      paperLight: wrap.light, paperDark: wrap.dark, paperRim: wrap.rim,
      ribbonLight: ribbon.light, ribbonDark: ribbon.dark,
    });
    const mesh = new MeshBuilder();
    buildPaper(mesh);
    buildRibbon(mesh);
    buildLeaves(mesh, makeRng(CFG.seed + 1), SLOTS.lilies);
    if (this.wrapping) this.renderer.release(this.wrapping);
    this.wrapping = mesh.build();
  }

  codeFor(slot) {
    return slot < MAIN_COUNT ? this.state.main[slot] : this.state.filler[slot - MAIN_COUNT];
  }

  buildSlot(slot, animate) {
    const [id, colorIndex] = this.codeFor(slot);
    const heads = headsFor(slot, id, colorIndex);
    for (const head of heads) head.model = head.frame.flat();
    this.slots[slot] = { heads, species: SPECIES_BY_ID.get(id), color: colorIndex, born: animate ? this.clock : -100 };
  }

  buildFlowers(animate = false) {
    for (let slot = 0; slot < this.slots.length; slot++) this.buildSlot(slot, animate);
  }

  replay() {
    this.seconds = 0;
    this.paused = false;
  }

  resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(320, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = w;
    this.viewH = h;
    for (const canvas of [this.canvas, this.fx]) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
  }

  // Centre the bouquet in the area that the side panel leaves free.
  layout() {
    const w = this.viewW - this.insetRight;
    const h = this.viewH - this.insetBottom;
    this.cx = w / 2;
    this.cy = h / 2;
    this.focal = Math.min(w / CFG.viewWidth, h / 7.9) * CFG.cameraDistance;
  }

  // Which flower slot is under the pointer (or -1).
  pick(x, y) {
    let best = -1;
    let bestScore = Infinity;
    this.slots.forEach((slot, i) => {
      const s = this.screenSlots?.[i];
      if (!s || !s.visible) return;
      const d = Math.hypot(x - s.x, y - s.y) / s.r;
      if (d > 1) return;
      const score = d + s.depth * 0.6;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  }

  burst(x, y, slotIndex) {
    const slot = this.slots[slotIndex] ?? this.slots[Math.floor(Math.random() * this.slots.length)];
    const col = slot.species.colors[slot.color] || slot.species.colors[0];
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * TAU;
      const v = 40 + Math.random() * 170;
      this.addParticle(x, y, Math.cos(a) * v, Math.sin(a) * v - 90, i % 2 ? col.body : col.tip, 2.2);
    }
  }

  addParticle(x, y, vx, vy, color, life) {
    if (this.particles.length > 420) return;
    this.particles.push({ x, y, vx, vy, life, max: life, spin: Math.random() * TAU, color });
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    if (this.state.petals && Math.random() < dt * 7 * Math.min(1, this.viewW / 1200)) {
      const slot = this.slots[Math.floor(Math.random() * this.slots.length)];
      const col = slot.species.colors[slot.color] || slot.species.colors[0];
      this.addParticle(Math.random() * this.viewW, -12, -12 + Math.random() * 24, 30 + Math.random() * 30, col.tip, 24);
    }
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.spin += dt * 2.4;
      p.vy += (p.max < 5 ? 190 : 0) * dt;
      p.vx *= p.max < 5 ? 1 - dt : 1;
      p.x += (p.vx + Math.sin(p.spin) * 26) * dt;
      p.y += p.vy * dt;
      if (p.life <= 0 || p.y > this.viewH + 20) return false;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.spin * 0.7)));
      ctx.globalAlpha = clamp(p.life, 0, 0.9);
      ctx.fillStyle = `rgb(${p.color[0] | 0},${p.color[1] | 0},${p.color[2] | 0})`;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.bezierCurveTo(-4, -7, 7, -6, 8, 0);
      ctx.bezierCurveTo(7, 6, -4, 7, -8, 0);
      ctx.fill();
      ctx.restore();
      return true;
    });
  }

  renderFrame(dt = 0) {
    const phase = TAU * ((((this.seconds - CFG.introSeconds) / CFG.loopSeconds) % 1 + 1) % 1);
    const t = this.seconds / CFG.introSeconds;
    const forming = t < 1;
    const animSeconds = forming ? (t - 1) * CFG.introSeconds : (phase * CFG.loopSeconds) / TAU;

    this.spinYaw = phase + CFG.closeupSlowdown * Math.sin(phase) + rad(CFG.startAngle);
    if (this.autoCamera) this.userYaw = this.spinYaw + this.yawOffset;
    const yaw = this.userYaw;
    const tilt = this.userTilt;
    let close = 0;
    if (this.autoCamera && !forming && this.state.closeups) {
      const [begin, full, leave, end] = CFG.closeupTimes;
      const u = phase / TAU;
      close = smoothstep(begin, full, u) * smoothstep(end, leave, u);
    }
    const zoom = this.userZoom * Math.pow(CFG.closeupZoom, close);
    const cy = Math.cos(yaw);
    const sy = -Math.sin(yaw); // negated to match the camera in flower.py
    const cx = Math.cos(tilt);
    const sx = -Math.sin(tilt);
    const t00 = cy, t01 = sx * sy, t02 = cx * sy;
    const t10 = 0, t11 = cx, t12 = -sx;
    const t20 = -sy, t21 = sx * cy, t22 = cx * cy;
    const rot = (x, y, z) => [x * t00 + y * t10 + z * t20, x * t01 + y * t11 + z * t21, x * t02 + y * t12 + z * t22];

    const hero = this.slots[CFG.closeupLily].heads[0];
    const [hx, hy] = rot(...[0, 1, 2].map((k) => hero.origin[k] + hero.frame[1][k] * 0.45));
    const shift = close > 0 ? (1 - 1 / Math.pow(CFG.closeupZoom, close)) / (1 - 1 / CFG.closeupZoom) : 0;
    const panX = hx * shift;
    const panY = -CFG.centerHeight * (1 - shift) + hy * shift;

    const focalZoom = this.focal * zoom;
    const camZ = CFG.cameraDistance;
    this.renderer.begin({
      rot: [t00, t01, t02, t10, t11, t12, t20, t21, t22],
      panX, panY, cx: this.cx, cy: this.cy, width: this.viewW, height: this.viewH, scale: focalZoom, camZ,
    });

    // 1. Paper, ribbon, leaves. They unfurl from the bottom during the intro.
    const reveal = forming ? -5.4 + 8.4 * smoothstep(0, 0.75, t) : 100;
    this.renderer.drawSolid(this.wrapping, { model: IDENTITY, origin: [0, 0, 0], reveal, shine: 0.07 });

    // 2. Flower heads
    let bloomSum = 0;
    this.screenSlots = [];
    for (let si = 0; si < this.slots.length; si++) {
      const slot = this.slots[si];
      const isMain = si < MAIN_COUNT;
      const order = isMain ? 0.3 * (1 - si / (MAIN_COUNT - 1)) : ((si * 0.618) % 1) * 0.3;
      const intro = smoothstep(0, 1, ((t - CFG.bloomStart) / (CFG.bloomEnd - CFG.bloomStart)) * 1.3 - order);
      const regrow = smoothstep(0, 1, (this.clock - slot.born) / 1.6);
      const breath = 1 - CFG.breath * (0.5 + 0.5 * Math.sin(2 * phase + si * 2.4));
      const bloom = intro * regrow * breath * this.state.bloom;
      bloomSum += bloom / breath;

      // Screen footprint used for hovering and clicking.
      const axis = isMain ? SLOTS.lilies[si] : SLOTS.roses[si - MAIN_COUNT];
      const mid = rot(...at(axis, isMain ? 2.2 : 2.05));
      const facing = rot(...axis)[2];
      const midScale = focalZoom / (camZ - mid[2]);
      this.screenSlots.push({
        x: this.cx + midScale * (mid[0] - panX),
        y: this.cy - midScale * (mid[1] - panY),
        r: midScale * (isMain ? 0.72 : 0.4),
        depth: -mid[2],
        visible: facing > -0.05,
      });

      const appear = smoothstep(0, 1, t * 1.7 - 0.35 - order);
      for (const head of slot.heads) {
        const tpl = head.template;
        const size = head.size * (0.55 + 0.45 * Math.min(regrow, 1)) * appear;
        if (size <= 0) continue;
        const boost = si === this.hover ? 1.3 : 1;
        this.renderer.drawPetals(tpl.petals, tpl.species, bloom, {
          model: head.model.map((v) => v * size), origin: head.origin, boost, veins: 0.16,
        });
        const open = size * (0.35 + 0.65 * Math.min(bloom, 1));
        this.renderer.drawSolid(tpl.centre, { model: head.model.map((v) => v * open), origin: head.origin, boost });
      }
    }

    // 3. Butterflies
    const flies = this.state.butterflies;
    for (let n = 0; n < flies; n++) {
      const offset = forming ? -n * 0.25 : (n * CFG.loopSeconds) / flies;
      const { frame: bf, where, flap } = flightPose(animSeconds + offset);
      const [side, up, ahead] = bf;
      const shift = [0, n % 2 ? -0.7 : 0, 0];
      // Butterflies ignore the camera's yaw: express them in unrotated-world terms.
      const unyaw = (v) => [v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw), v[1], v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw)];
      const origin = unyaw([where[0], where[1] + shift[1], where[2]]);
      const s = unyaw(side), u = unyaw(up), a = unyaw(ahead);
      const c = Math.cos(flap);
      const sn = Math.sin(flap);
      for (const sign of [1, -1]) {
        const x = [0, 1, 2].map((k) => sign * c * s[k] + sn * u[k]);
        const y = [0, 1, 2].map((k) => -sign * sn * s[k] + c * u[k]);
        this.renderer.drawSolid(this.butterfly.wing, { model: [...x, ...y, ...a], origin, shine: 0.3 });
      }
      this.renderer.drawSolid(this.butterfly.body, { model: [...s, ...u, ...a], origin });
    }

    this.drawParticles(dt);

    return {
      angle: (((yaw * 180) / Math.PI) % 360 + 360) % 360,
      bloom: bloomSum / this.slots.length,
    };
  }
}

setupUI(FlowerScene);
