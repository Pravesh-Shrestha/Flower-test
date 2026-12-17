// Interactive 3D ASCII/Code-Token Lily Bouquet & Morpho Butterfly
// Faithful real-time browser port of flower.py rendered on HTML5 Canvas.

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const CFG = {
  loopSeconds: 11.0,
  introSeconds: 4.0,
  introFlight: 0.22,
  introDots: 18000,
  introGlow: 0.14,
  bloomStart: 0.52,
  bloomEnd: 1.0,
  breath: 0.05,
  startAngle: 30.0,
  cameraTilt: 30.0,
  cameraDistance: 17.0,
  viewWidth: 6.7,
  centerHeight: 1.05,
  closeupLily: 1,
  closeupZoom: 2.3,
  closeupTimes: [0.16, 0.42, 0.62, 0.88],
  closeupSlowdown: 0.62,
  lilyRings: [
    [3, 27.0, 30.0],
    [6, 70.0, 0.0],
  ],
  lilyLength: 1.22,
  petalWidth: 0.33,
  sepalWidth: 0.22,
  dewPerPetal: 4,
  roseSize: 0.43,
  roseCreamRatio: 0.4,
  leafCount: 26,
  butterflySpan: 1.35,
  butterflyFlaps: 30,
  cellFill: 0.56,
  brightness: 1.22,
  outline: 0.55,
  seed: 4,
  bg: [5, 5, 5],
};

const PALETTE = {
  lilyWhite: [255, 242, 248],
  lilyPink: [250, 98, 168],
  lilyDeep: [214, 14, 100],
  lilySpot: [122, 0, 44],
  lilyThroat: [190, 216, 84],
  petalShadow: [236, 128, 184],
  filament: [224, 226, 172],
  anther: [164, 60, 16],
  stigma: [150, 70, 110],
  rosePink: [244, 150, 150],
  rosePinkDark: [128, 34, 52],
  roseCream: [250, 230, 188],
  roseCreamDark: [146, 98, 56],
  leafLight: [104, 158, 74],
  leafDark: [16, 46, 26],
  paperLight: [246, 164, 184],
  paperDark: [150, 62, 92],
  paperRim: [255, 226, 232],
  ribbonLight: [255, 236, 226],
  ribbonDark: [176, 120, 124],
  morphoLight: [120, 222, 255],
  morphoBlue: [26, 120, 246],
  morphoEdge: [22, 34, 84],
  dust: [150, 226, 255],
};

const MAT = {
  EMPTY: 0,
  LILY: 1,
  STAMEN: 2,
  ROSE: 3,
  LEAF: 4,
  PAPER: 5,
  RIBBON: 6,
  WING: 7,
  DEW: 8,
};

const TOKENS = [
  [" ", " ", " "],
  ["~;", "lily()", "bloom{}lily()"],
  ["i;", "ij", "01"],
  ["(;)", "rose()", "rose(){}"],
  [";,", "leaf;", "leaf()"],
  [":;", "wrap=", "paper[]="],
  ["=-", "bow()", "ribbon[]"],
  ["\\/", "fly()", "morpho{}"],
  ["o", "o", "@"],
];

const SHINE = [0, 0.13, 0.25, 0.04, 0.12, 0.1, 0.38, 0.3, 0.2];
const AMBIENT = [0, 0.5, 0.54, 0.46, 0.38, 0.6, 0.58, 0.66, 0.62];

const DOME_CENTER = [0, -0.45, 0];
const KEY_LIGHT = norm3([-0.5, 0.68, 0.54]);
const RIM_LIGHT = norm3([0.8, 0.35, 0.1]);

// --- Math helpers ---
function rad(deg) {
  return (deg * Math.PI) / 180;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(lo, hi, x) {
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

function mix3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function norm3(v) {
  const m = Math.hypot(v[0], v[1], v[2]) || 1e-9;
  return [v[0] / m, v[1] / m, v[2] / m];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function direction(polar, azimuth) {
  const sp = Math.sin(polar);
  return [sp * Math.sin(azimuth), Math.cos(polar), sp * Math.cos(azimuth)];
}

function flowerFrame(axis, spin) {
  const ref = Math.abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const side = norm3(cross3(ref, axis));
  const other = cross3(side, axis);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return [
    [c * side[0] + s * other[0], c * side[1] + s * other[1], c * side[2] + s * other[2]],
    axis,
    [c * other[0] - s * side[0], c * other[1] - s * side[1], c * other[2] - s * side[2]],
  ];
}

function applyFrame(lx, ly, lz, f) {
  return [
    lx * f[0][0] + ly * f[1][0] + lz * f[2][0],
    lx * f[0][1] + ly * f[1][1] + lz * f[2][1],
    lx * f[0][2] + ly * f[1][2] + lz * f[2][2],
  ];
}

function bezier3(pts, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    const u = 1 - t;
    const w0 = u * u * u;
    const w1 = 3 * t * u * u;
    const w2 = 3 * t * t * u;
    const w3 = t * t * t;
    out.push([
      w0 * pts[0][0] + w1 * pts[1][0] + w2 * pts[2][0] + w3 * pts[3][0],
      w0 * pts[0][1] + w1 * pts[1][1] + w2 * pts[2][1] + w3 * pts[3][1],
      w0 * pts[0][2] + w1 * pts[1][2] + w2 * pts[2][2] + w3 * pts[3][2],
    ]);
  }
  return out;
}

function pathLength(path) {
  let sum = 0;
  for (let i = 1; i < path.length; i++) {
    sum += Math.hypot(
      path[i][0] - path[i - 1][0],
      path[i][1] - path[i - 1][1],
      path[i][2] - path[i - 1][2]
    );
  }
  return sum;
}

function resamplePath(path, n) {
  const out = [];
  const last = path.length - 1;
  for (let i = 0; i < n; i++) {
    const pos = n === 1 ? 0 : (i / (n - 1)) * last;
    const lo = Math.floor(pos);
    const hi = Math.min(last, lo + 1);
    const f = pos - lo;
    out.push([
      path[lo][0] + (path[hi][0] - path[lo][0]) * f,
      path[lo][1] + (path[hi][1] - path[lo][1]) * f,
      path[lo][2] + (path[hi][2] - path[lo][2]) * f,
    ]);
  }
  return out;
}

function interp1(x, xp, fp) {
  if (x <= xp[0]) return fp[0];
  const last = xp.length - 1;
  if (x >= xp[last]) return fp[last];
  for (let i = 0; i < last; i++) {
    if (x <= xp[i + 1]) {
      const t = (x - xp[i]) / (xp[i + 1] - xp[i]);
      return fp[i] + (fp[i + 1] - fp[i]) * t;
    }
  }
  return fp[last];
}

function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    random: next,
    uniform: (lo, hi) => lo + (hi - lo) * next(),
    normal: () => {
      const u = Math.max(1e-7, next());
      const v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
    },
  };
}

function computeGridNormals(grid, rows, cols) {
  const nrms = new Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    const r0 = Math.max(0, r - 1);
    const r1 = Math.min(rows - 1, r + 1);
    for (let c = 0; c < cols; c++) {
      const c0 = Math.max(0, c - 1);
      const c1 = Math.min(cols - 1, c + 1);
      const pr0 = grid[r0 * cols + c];
      const pr1 = grid[r1 * cols + c];
      const pc0 = grid[r * cols + c0];
      const pc1 = grid[r * cols + c1];
      const dr = [pr1[0] - pr0[0], pr1[1] - pr0[1], pr1[2] - pr0[2]];
      const dc = [pc1[0] - pc0[0], pc1[1] - pc0[1], pc1[2] - pc0[2]];
      nrms[r * cols + c] = norm3(cross3(dr, dc));
    }
  }
  return nrms;
}

// --- Static bouquet point builder ---
class PointBuilder {
  constructor() {
    this.x = [];
    this.y = [];
    this.z = [];
    this.nx = [];
    this.ny = [];
    this.nz = [];
    this.r = [];
    this.g = [];
    this.b = [];
    this.mat = [];
  }

  push(pos, nrm, col, mat) {
    this.x.push(pos[0]);
    this.y.push(pos[1]);
    this.z.push(pos[2]);
    this.nx.push(nrm[0]);
    this.ny.push(nrm[1]);
    this.nz.push(nrm[2]);
    this.r.push(col[0]);
    this.g.push(col[1]);
    this.b.push(col[2]);
    this.mat.push(mat);
  }

  addTube(path, radii, spacing, col, mat) {
    const n = Math.max(3, Math.floor(pathLength(path) / spacing));
    const center = resamplePath(path, n);
    let maxR = 0;
    const rArr = new Float32Array(n);
    const rx = radii.map((_, i) => i / Math.max(1, radii.length - 1));
    for (let i = 0; i < n; i++) {
      const rv = radii.length === 1 ? radii[0] : interp1(i / (n - 1), rx, radii);
      rArr[i] = rv;
      if (rv > maxR) maxR = rv;
    }
    const m = Math.max(6, Math.floor((TAU * maxR) / spacing));
    for (let i = 0; i < n; i++) {
      const prev = center[Math.max(0, i - 1)];
      const next = center[Math.min(n - 1, i + 1)];
      const tan = norm3([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]);
      const side = norm3(cross3(tan, [0.31, 0.22, 0.92]));
      const up = cross3(side, tan);
      const radI = rArr[i];
      for (let j = 0; j < m; j++) {
        const a = (TAU * j) / m;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nrm = [
          side[0] * ca + up[0] * sa,
          side[1] * ca + up[1] * sa,
          side[2] * ca + up[2] * sa,
        ];
        this.push(
          [center[i][0] + nrm[0] * radI, center[i][1] + nrm[1] * radI, center[i][2] + nrm[2] * radI],
          nrm,
          col,
          mat
        );
      }
    }
  }
}

function arrangeBouquet() {
  const rng = makeRng(CFG.seed);
  const lilies = [];
  for (const [count, polar, turn] of CFG.lilyRings) {
    for (let k = 0; k < count; k++) {
      lilies.push(
        direction(
          rad(polar + rng.uniform(-3, 3)),
          (TAU * k) / count + rad(turn + rng.uniform(-4, 4))
        )
      );
    }
  }
  const minY = Math.cos(rad(93.0));
  const lilyClear = Math.cos(0.3);
  const roseClear = Math.cos(0.42);
  const roses = [];
  for (let i = 0; i < 4500; i++) {
    const spot = norm3([rng.normal(), rng.normal(), rng.normal()]);
    if (spot[1] <= minY) continue;
    let ok = true;
    for (const l of lilies) {
      if (dot3(spot, l) >= lilyClear) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    for (const r of roses) {
      if (dot3(spot, r) >= roseClear) {
        ok = false;
        break;
      }
    }
    if (ok) roses.push(spot);
  }
  return { lilies, roses };
}

function buildPaper(pts, spacing) {
  const stops = [0.0, 0.1, 0.16, 0.5, 0.78, 1.0, 1.2];
  const radii = [0.95, 0.42, 0.36, 1.34, 2.16, 2.76, 3.18];
  const heights = [-5.15, -4.42, -4.1, -2.1, -0.8, 0.02, 0.52];
  const layers = [
    [5, 0.2, 0.0],
    [6, 0.75, 0.09],
  ];
  for (let layer = 0; layer < layers.length; layer++) {
    const [corners, turn, gap] = layers[layer];
    const cols = Math.max(48, Math.floor((TAU * 2.5) / spacing));
    const rows = Math.max(36, Math.floor(6.4 / spacing));
    const grid = new Array(rows * cols);
    const toneGrid = new Float32Array(rows * cols);
    const sGrid = new Float32Array(rows * cols);
    const rGrid = new Float32Array(rows * cols);
    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const a = (TAU * c) / cols;
        const wedge = Math.abs((((a / TAU) * corners + turn) % 1.0) * 2 - 1);
        const q = s * (0.84 + (0.25 - 0.05 * layer) * Math.pow(wedge, 1.2));
        const fold =
          Math.sin(a * corners * 3 + 1.4 * layer) + 0.5 * Math.sin(a * corners * 5 + 2.0);
        let radV = interp1(q, stops, radii) + gap * smoothstep(0.2, 0.8, q);
        radV *=
          1 +
          0.04 * fold * smoothstep(0.02, 0.35, q) * (1 - 0.45 * q) +
          0.05 * fold * smoothstep(0.12, 0.0, q);
        const y = interp1(q, stops, heights) - 0.1 * layer * smoothstep(0.3, 0.9, q);
        const idx = r * cols + c;
        grid[idx] = [radV * Math.sin(a), y, radV * Math.cos(a)];
        toneGrid[idx] =
          0.62 +
          0.1 * fold +
          0.22 * smoothstep(0.35, 1.0, s) -
          0.45 * Math.exp(-Math.pow((q - 0.14) / 0.06, 2));
        sGrid[idx] = s;
        rGrid[idx] = radV;
      }
    }
    const nrms = computeGridNormals(grid, rows, cols);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const order = (r * 0.7548776662 + c * 0.569840291) % 1.0;
        if ((order * 7.0) % 1.0 >= (1.15 * rGrid[idx]) / 2.9) continue;
        let col = mix3(PALETTE.paperDark, PALETTE.paperLight, clamp(toneGrid[idx], 0, 1));
        col = mix3(col, PALETTE.paperRim, 0.75 * smoothstep(0.975, 0.99, sGrid[idx]));
        pts.push(grid[idx], nrms[idx], col, MAT.PAPER);
      }
    }
  }
}

function buildRibbon(pts, spacing) {
  const cols = Math.max(24, Math.floor((TAU * 0.5) / spacing));
  const rows = Math.max(6, Math.floor(0.34 / spacing));
  const bandGrid = new Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    const h = -1 + (2 * r) / (rows - 1);
    const rv = 0.44 + 0.03 * Math.cos(h * 2.5);
    for (let c = 0; c < cols; c++) {
      const a = (TAU * c) / cols;
      bandGrid[r * cols + c] = [rv * Math.sin(a), -4.22 + 0.17 * h, rv * Math.cos(a)];
    }
  }
  const bandNrm = computeGridNormals(bandGrid, rows, cols);
  for (let r = 0; r < rows; r++) {
    const h = -1 + (2 * r) / (rows - 1);
    const tone = clamp(0.8 + 0.2 * Math.sin(h * 9), 0, 1);
    const col = mix3(PALETTE.ribbonDark, PALETTE.ribbonLight, tone);
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      pts.push(bandGrid[idx], bandNrm[idx], col, MAT.RIBBON);
    }
  }

  const front = [0, -4.2, 0.52];
  for (const sign of [-1, 1]) {
    const loop = bezier3(
      [
        [0, 0, 0],
        [sign * 0.85, 0.8, 0.16],
        [sign * 1.45, -0.25, 0.2],
        [0, 0, 0.1],
      ],
      60
    );
    const tail = bezier3(
      [
        [0, 0, 0.05],
        [sign * 0.2, -0.35, 0.22],
        [sign * 0.28, -0.75, 0.2],
        [sign * 0.62, -1.22, 0.3],
      ],
      40
    );
    for (const [path, width, isLoop] of [
      [loop, 0.17, true],
      [tail, 0.13, false],
    ]) {
      const n = Math.max(8, Math.floor(pathLength(path) / spacing));
      const center = resamplePath(path, n);
      const nv = Math.max(6, Math.floor((2 * width) / spacing));
      const grid = new Array(n * nv);
      const tones = new Float32Array(n * nv);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const p0 = center[Math.max(0, i - 1)];
        const p1 = center[Math.min(n - 1, i + 1)];
        const tan = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const flat = norm3(cross3(tan, [0, 0, 1]));
        const across = norm3([0.75 * flat[0], 0.75 * flat[1], 0.75 * flat[2] + 0.66]);
        const pinch = isLoop ? smoothstep(1.0, 0.7, t) : 1.0;
        const w = width * (0.35 + 0.65 * smoothstep(0, 0.3, t) * pinch);
        for (let j = 0; j < nv; j++) {
          const v = -1 + (2 * j) / (nv - 1);
          const idx = i * nv + j;
          grid[idx] = [
            front[0] + center[i][0] + across[0] * w * v,
            front[1] + center[i][1] + across[1] * w * v,
            front[2] + center[i][2] + across[2] * w * v,
          ];
          tones[idx] = clamp(0.55 + 0.45 * Math.abs(v) + 0.2 * Math.sin(5 * t), 0, 1);
        }
      }
      const nrms = computeGridNormals(grid, n, nv);
      for (let i = 0; i < grid.length; i++) {
        pts.push(grid[i], nrms[i], mix3(PALETTE.ribbonDark, PALETTE.ribbonLight, tones[i]), MAT.RIBBON);
      }
    }
  }
  const rng = makeRng(1);
  for (let i = 0; i < 420; i++) {
    const d = norm3([rng.normal(), rng.normal(), rng.normal()]);
    pts.push(
      [front[0] + d[0] * 0.13, front[1] + d[1] * 0.15, front[2] + 0.08 + d[2] * 0.11],
      d,
      PALETTE.ribbonLight,
      MAT.RIBBON
    );
  }
}

function buildLeaves(pts, rng, spacing, roses, lilies) {
  const count = Math.floor((TAU * 2 * 1.56 * 1.56) / Math.pow(1.4 * spacing, 2));
  for (let i = 0; i < count; i++) {
    const h = 1 - (2 * (i + 0.5)) / count;
    if (h <= -0.37) continue;
    const turn = GOLDEN * i;
    const ring = Math.sqrt(1 - h * h);
    const d = [ring * Math.sin(turn), h, ring * Math.cos(turn)];
    let maxDot = -2;
    for (const r of roses) {
      const dp = dot3(d, r);
      if (dp > maxDot) maxDot = dp;
    }
    if (maxDot >= Math.cos(0.2)) continue;
    const az = Math.atan2(d[0], d[2]);
    const polar = Math.acos(clamp(d[1], -1, 1));
    const tone = clamp(0.28 + 0.22 * Math.sin(9 * az + 14 * polar) * Math.sin(17 * polar - 4 * az), 0, 1);
    const col = mix3(PALETTE.leafDark, PALETTE.leafLight, tone).map((c) => c * 0.6);
    pts.push(
      [DOME_CENTER[0] + d[0] * 1.56, DOME_CENTER[1] + d[1] * 1.56, DOME_CENTER[2] + d[2] * 1.56],
      d,
      col,
      MAT.LEAF
    );
  }

  const lilyCos = Math.cos(0.36);
  for (let k = 0; k < CFG.leafCount; k++) {
    const az = (TAU * (k + rng.uniform(-0.3, 0.3))) / CFG.leafCount;
    const axis = direction(rad(rng.uniform(58, 86)), az);
    let blocked = false;
    for (const l of lilies) {
      if (dot3(l, axis) > lilyCos) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    let side = norm3(cross3(axis, [0, 1, 0]));
    const up = cross3(axis, side);
    const tilt = rng.uniform(-0.5, 0.5);
    side = norm3([side[0] + tilt * up[0], side[1] + tilt * up[1], side[2] + tilt * up[2]]);
    const back = cross3(side, axis);
    const length = rng.uniform(0.95, 1.25);
    const width = rng.uniform(0.13, 0.19);
    const ns = Math.max(8, Math.floor(length / spacing));
    const nv = Math.max(5, Math.floor((2 * width) / spacing));
    const grid = new Array(ns * nv);
    const tones = new Float32Array(ns * nv);
    const jitter = rng.uniform(-0.1, 0.1);
    for (let i = 0; i < ns; i++) {
      const s = i / (ns - 1);
      const w = width * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.8);
      for (let j = 0; j < nv; j++) {
        const v = -1 + (2 * j) / (nv - 1);
        const reach = 1.45 + length * s;
        const off = w * v;
        const arch = 0.22 * s * s + 0.05 * Math.abs(v);
        const idx = i * nv + j;
        grid[idx] = [
          DOME_CENTER[0] + axis[0] * reach + side[0] * off + back[0] * arch,
          DOME_CENTER[1] + axis[1] * reach + side[1] * off + back[1] * arch,
          DOME_CENTER[2] + axis[2] * reach + side[2] * off + back[2] * arch,
        ];
        tones[idx] = clamp(0.35 + 0.45 * s - 0.35 * Math.exp(-Math.pow(v / 0.22, 2)) + jitter, 0, 1);
      }
    }
    const nrms = computeGridNormals(grid, ns, nv);
    for (let i = 0; i < grid.length; i++) {
      pts.push(grid[i], nrms[i], mix3(PALETTE.leafDark, PALETTE.leafLight, tones[i]), MAT.LEAF);
    }
  }
}

function buildRoses(pts, rng, spacing, roses, lilies) {
  const petals = 17;
  for (const axis of roses) {
    const cream = rng.random() < CFG.roseCreamRatio;
    const light = cream ? PALETTE.roseCream : PALETTE.rosePink;
    const dark = cream ? PALETTE.roseCreamDark : PALETTE.rosePinkDark;
    const frame = flowerFrame(axis, rng.uniform(0, TAU));
    const origin = [
      DOME_CENTER[0] + axis[0] * 1.6,
      DOME_CENTER[1] + axis[1] * 1.6,
      DOME_CENTER[2] + axis[2] * 1.6,
    ];
    for (let k = 0; k < petals; k++) {
      const q = k / (petals - 1);
      const reach = CFG.roseSize * (0.95 + 0.22 * q);
      const span = 1.35 - 0.5 * q;
      const ns = Math.max(5, Math.floor((0.75 * reach) / spacing));
      const nu = Math.max(6, Math.floor((2 * span * CFG.roseSize * (0.25 + 0.75 * q)) / spacing));
      const grid = new Array(ns * nu);
      const colors = new Array(ns * nu);
      const lean = rad(3 + 62 * Math.pow(q, 1.15));
      const sinLean = Math.sin(lean);
      const cosLean = Math.cos(lean);
      for (let i = 0; i < ns; i++) {
        const s = 0.25 + (0.75 * i) / (ns - 1);
        const curl = 0.55 * q * smoothstep(0.62, 1.0, s);
        for (let j = 0; j < nu; j++) {
          const u = -1 + (2 * j) / (nu - 1);
          const edge = 1.0 - 0.2 * Math.pow(Math.abs(u), 2.6);
          const radius =
            0.035 + 0.11 * q + reach * s * edge * sinLean * 0.8 + 0.11 * curl + 0.03 * u * (1 - 0.4 * q);
          const height = reach * s * edge * cosLean * (1 - 0.12 * q) - 0.09 * curl + 0.06 * (1 - q);
          const ang = GOLDEN * k + u * span;
          const world = applyFrame(radius * Math.cos(ang), height, radius * Math.sin(ang), frame);
          const pos = [origin[0] + world[0], origin[1] + world[1], origin[2] + world[2]];
          const dir = norm3([pos[0] - DOME_CENTER[0], pos[1] - DOME_CENTER[1], pos[2] - DOME_CENTER[2]]);
          let maxLily = -2;
          for (const l of lilies) {
            const dp = dot3(dir, l);
            if (dp > maxLily) maxLily = dp;
          }
          const tone = clamp(smoothstep(0.62, 1.0, s) * (0.85 + 0.15 * q) + 0.08 * Math.sin(k * 2.1), 0, 1);
          let col = mix3(dark, light, tone);
          const shade =
            (1 - 0.28 * smoothstep(Math.cos(0.5), Math.cos(0.18), maxLily)) *
            (1 - 0.45 * smoothstep(0.7, 1.22, radius / CFG.roseSize));
          col = [col[0] * shade, col[1] * shade, col[2] * shade];
          const idx = i * nu + j;
          grid[idx] = pos;
          colors[idx] = col;
        }
      }
      const nrms = computeGridNormals(grid, ns, nu);
      for (let i = 0; i < grid.length; i++) {
        pts.push(grid[i], nrms[i], colors[i], MAT.ROSE);
      }
    }
  }
}

// --- Dynamic Lilies ---
class Lilies {
  static STEPS = 120;

  constructor(axes, spacing) {
    const rng = makeRng(CFG.seed + 2);
    this.count = axes.length;
    this.frames = axes.map((a) => flowerFrame(a, rng.uniform(0, TAU)));
    this.origins = axes.map((a) => [
      DOME_CENTER[0] + a[0] * 1.8,
      DOME_CENTER[1] + a[1] * 1.8,
      DOME_CENTER[2] + a[2] * 1.8,
    ]);
    this.size = axes.map(() => rng.uniform(0.95, 1.06));
    this.offset = axes.map(() => rng.uniform(0, TAU));

    // Petal & dew points
    const pLily = [];
    const pRow = [];
    const pStep = [];
    const pCosPhi = [];
    const pSinPhi = [];
    const pAcross = [];
    const pLift = [];
    const pTiltV = [];
    const pTiltS = [];
    const pR = [];
    const pG = [];
    const pB = [];
    const pMat = [];

    const pushPetal = (lily, k, s, across, lift, tiltV, tiltS, col, mat) => {
      const phi = (TAU * k) / 6;
      pLily.push(lily);
      pRow.push(lily * 2 + (k % 2));
      pStep.push(Math.round(s * Lilies.STEPS));
      pCosPhi.push(Math.cos(phi));
      pSinPhi.push(Math.sin(phi));
      pAcross.push(across);
      pLift.push(lift);
      pTiltV.push(tiltV);
      pTiltS.push(tiltS);
      pR.push(col[0]);
      pG.push(col[1]);
      pB.push(col[2]);
      pMat.push(mat);
    };

    const surface = (s, v, width, wavePhase) => {
      const shape = Math.pow(Math.max(Math.sin(Math.PI * Math.pow(0.07 + 0.93 * s, 0.95)), 0), 0.8);
      const sv = v === 0 ? 0 : v > 0 ? 1 : -1;
      const wave = 17 * s + wavePhase + 1.2 * sv;
      let lift = (0.17 * v * v - 0.055 * Math.exp(-Math.pow(v / 0.16, 2))) * shape * (width / 0.29);
      lift += 0.05 * Math.sin(wave) * Math.pow(Math.abs(v), 2.5) * shape;
      const tiltV = -(
        0.8 * v +
        0.55 * sv * Math.exp(-Math.pow((Math.abs(v) - 0.12) / 0.14, 2)) +
        0.1 * Math.sin(v * 30) * (1 - v * v)
      );
      const tiltS = -0.48 * Math.cos(wave) * Math.pow(Math.abs(v), 2.5);
      return [shape, lift, tiltV, tiltS];
    };

    const petalColor = (s, v) => {
      const sv = v === 0 ? 0 : v > 0 ? 1 : -1;
      const edge = 0.8 + 0.06 * Math.sin(23 * s + 2 * sv) - 0.22 * smoothstep(0.55, 1.0, s);
      const blush = smoothstep(edge + 0.14, edge - 0.4, Math.abs(v)) * (0.25 + 0.75 * smoothstep(1.04, 0.62, s));
      let col = mix3(PALETTE.lilyWhite, PALETTE.lilyPink, blush);
      const heart = Math.exp(-Math.pow(v / (0.46 - 0.22 * s), 2)) * smoothstep(1.02, 0.5, s);
      col = mix3(col, PALETTE.lilyDeep, 0.8 * heart);
      const vein = 0.5 + 0.5 * Math.cos(v * 30 * (1 - 0.15 * s));
      col = mix3(col, PALETTE.lilyDeep, 0.2 * Math.pow(vein, 3) * blush);
      const rib = Math.exp(-Math.pow(v / 0.055, 2)) * smoothstep(0.95, 0.6, s);
      col = mix3(col, PALETTE.lilyWhite, 0.28 * rib);
      const nectar = smoothstep(0.3, 0.12, s) * Math.exp(-Math.pow(v / 0.3, 2));
      col = mix3(col, PALETTE.lilyWhite, 0.55 * smoothstep(0.26, 0.1, s));
      col = mix3(col, PALETTE.lilyThroat, nectar);
      const baseShade = 0.6 + 0.4 * smoothstep(0, 0.2, s);
      return [col[0] * baseShade, col[1] * baseShade, col[2] * baseShade];
    };

    for (let lily = 0; lily < this.count; lily++) {
      for (let k = 0; k < 6; k++) {
        const kind = k % 2;
        const width = kind ? CFG.sepalWidth : CFG.petalWidth;
        const wavePhase = rng.uniform(0, TAU);
        const ns = Math.max(14, Math.floor(CFG.lilyLength / spacing));
        const nv = Math.max(7, Math.floor((2 * width) / spacing));
        const freckles = [];
        const fCount = kind ? 26 : 40;
        for (let f = 0; f < fCount; f++) {
          freckles.push([
            0.16 + 0.48 * Math.pow(rng.random(), 0.9),
            rng.uniform(-0.7, 0.7),
            rng.uniform(0.01, 0.018),
          ]);
        }
        for (let i = 0; i < ns; i++) {
          const s = i / (ns - 1);
          for (let j = 0; j < nv; j++) {
            const v = -1 + (2 * j) / (nv - 1);
            let [shape, lift, tiltV, tiltS] = surface(s, v, width, wavePhase);
            let col = petalColor(s, v);
            let peak = 0;
            let bestDs = 0;
            let bestDv = 0;
            let bestSize = 1;
            for (const [fs, fv, fsize] of freckles) {
              const ds = ((s - fs) * CFG.lilyLength) / 1.5;
              const dv = (v - fv) * width;
              const b = Math.exp(-(ds * ds + dv * dv) / (fsize * fsize));
              if (b > peak) {
                peak = b;
                bestDs = ds;
                bestDv = dv;
                bestSize = fsize;
              }
            }
            if (peak > 0.02) {
              lift += 0.014 * peak;
              tiltV += (0.9 * peak * bestDv) / bestSize;
              tiltS += (0.9 * peak * bestDs) / bestSize;
              col = mix3(col, PALETTE.lilySpot, 0.92 * Math.min(1.25 * peak, 1.0));
            }
            pushPetal(lily, k, s, v * shape * width, lift, tiltV, tiltS, col, MAT.LILY);
          }
        }

        // Dew drops on petal
        const dn = Math.max(5, Math.floor((2 * 0.034) / (spacing * 0.8)));
        for (let d = 0; d < CFG.dewPerPetal; d++) {
          const atS = rng.uniform(0.34, 0.9);
          const atV = rng.uniform(-0.75, 0.75);
          const radD = rng.uniform(0.016, 0.034);
          const [shape, lift] = surface(atS, atV, width, wavePhase);
          const baseCol = petalColor(atS, atV);
          for (let ia = 0; ia < dn; ia++) {
            const a = -1 + (2 * ia) / (dn - 1);
            for (let ib = 0; ib < dn; ib++) {
              const b = -1 + (2 * ib) / (dn - 1);
              if (a * a + b * b > 1) continue;
              const dome = Math.sqrt(Math.max(1 - a * a - b * b, 0));
              const s = clamp(atS + (a * radD) / CFG.lilyLength, 0, 1);
              const across = atV * shape * width + b * radD;
              const tint = mix3(baseCol, [255, 250, 255], 0.12 + 0.5 * smoothstep(0.2, 1.0, -a));
              const f = 0.74 + 0.26 * dome;
              pushPetal(
                lily,
                k,
                s,
                across,
                lift + 0.008 + 0.75 * radD * dome,
                1.1 * b,
                1.1 * a,
                [tint[0] * f, tint[1] * f, tint[2] * f],
                MAT.DEW
              );
            }
          }
        }
      }
    }

    this.petalCount = pLily.length;
    this.pLily = Int16Array.from(pLily);
    this.pRow = Int16Array.from(pRow);
    this.pStep = Int16Array.from(pStep);
    this.pCosPhi = Float32Array.from(pCosPhi);
    this.pSinPhi = Float32Array.from(pSinPhi);
    this.pAcross = Float32Array.from(pAcross);
    this.pLift = Float32Array.from(pLift);
    this.pTiltV = Float32Array.from(pTiltV);
    this.pTiltS = Float32Array.from(pTiltS);
    this.pR = Float32Array.from(pR);
    this.pG = Float32Array.from(pG);
    this.pB = Float32Array.from(pB);
    this.pMat = Uint8Array.from(pMat);

    // Stamens template
    const stPts = new PointBuilder();
    const up = [0, 1, 0];
    const rng2 = makeRng(2);
    for (let k = 0; k < 7; k++) {
      const ang = (TAU * (k + 0.5)) / 6;
      const isPistil = k === 6;
      const out = [Math.cos(ang), 0, Math.sin(ang)];
      const reach = isPistil ? 0.9 : 0.72;
      const spread = isPistil ? 0.14 : 0.46;
      const path = bezier3(
        [
          [0, 0.05, 0],
          [out[0] * 0.17 * spread, reach * 0.4, out[2] * 0.17 * spread],
          [out[0] * 0.38 * spread, reach * 0.8, out[2] * 0.38 * spread],
          [out[0] * spread, reach, out[2] * spread],
        ],
        20
      );
      const rads = isPistil ? [0.022, 0.018, 0.02] : [0.018, 0.013, 0.009];
      stPts.addTube(path, rads, spacing * 0.9, PALETTE.filament, MAT.STAMEN);
      const tip = path[path.length - 1];
      if (isPistil) {
        for (let i = 0; i < 320; i++) {
          const b = norm3([rng2.normal(), rng2.normal(), rng2.normal()]);
          const lobes = 1 + 0.22 * Math.cos(3 * Math.atan2(b[2], b[0]));
          stPts.push(
            [tip[0] + b[0] * 0.058 * lobes, tip[1] + b[1] * 0.035 * lobes, tip[2] + b[2] * 0.058 * lobes],
            b,
            PALETTE.stigma,
            MAT.STAMEN
          );
        }
      } else {
        const tan = cross3(up, out);
        const bar = [];
        for (let j = 0; j < 12; j++) {
          const al = -1 + (2 * j) / 11;
          bar.push([
            tip[0] + 0.1 * al * tan[0],
            tip[1] - 0.03 * al * al,
            tip[2] + 0.1 * al * tan[2],
          ]);
        }
        stPts.addTube(bar, [0.016, 0.036, 0.04, 0.036, 0.016], spacing * 0.8, PALETTE.anther, MAT.STAMEN);
      }
    }
    this.stLen = stPts.x.length;
    this.stX = Float32Array.from(stPts.x);
    this.stY = Float32Array.from(stPts.y);
    this.stZ = Float32Array.from(stPts.z);
    this.stNx = Float32Array.from(stPts.nx);
    this.stNy = Float32Array.from(stPts.ny);
    this.stNz = Float32Array.from(stPts.nz);
    this.stR = Float32Array.from(stPts.r);
    this.stG = Float32Array.from(stPts.g);
    this.stB = Float32Array.from(stPts.b);

    // Curve buffers
    const totalRows = this.count * 2;
    const stride = Lilies.STEPS + 1;
    this.cSin = new Float32Array(totalRows * stride);
    this.cCos = new Float32Array(totalRows * stride);
    this.cRad = new Float32Array(totalRows * stride);
    this.cHei = new Float32Array(totalRows * stride);
  }

  computeCurves(bloom) {
    const knots = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
    const closedK = [24, 14, 4, -4, -10, -15];
    const open0K = [22, 38, 56, 76, 108, 158];
    const open1K = [26, 43, 64, 88, 124, 176];
    const stride = Lilies.STEPS + 1;
    const step = CFG.lilyLength / Lilies.STEPS;

    for (let lily = 0; lily < this.count; lily++) {
      const b = bloom[lily];
      for (let kind = 0; kind < 2; kind++) {
        const openK = kind ? open1K : open0K;
        const base = (lily * 2 + kind) * stride;
        let rAcc = 0.05;
        let hAcc = 0;
        for (let i = 0; i <= Lilies.STEPS; i++) {
          const s = i / Lilies.STEPS;
          const cl = interp1(s, knots, closedK);
          const op = interp1(s, knots, openK);
          const theta = rad(cl + (op - cl) * b);
          const sn = Math.sin(theta);
          const cs = Math.cos(theta);
          rAcc += sn * step;
          hAcc += cs * step;
          this.cSin[base + i] = sn;
          this.cCos[base + i] = cs;
          this.cRad[base + i] = Math.max(rAcc, 0.01);
          this.cHei[base + i] = hAcc;
        }
      }
    }
  }
}

// --- Morpho Butterfly ---
class Butterfly {
  constructor(spacing) {
    const half = CFG.butterflySpan / 2;
    const step = (spacing * 0.8) / half;
    const wingXZ = [];
    const wx = [];
    const wy = [];
    const wz = [];
    const wnx = [];
    const wny = [];
    const wnz = [];
    const wr = [];
    const wg = [];
    const wb = [];

    const foreAng = [-12, 2, 22, 42, 58, 72];
    const foreLim = [0.4, 0.74, 0.96, 1.08, 0.8, 0.0];
    const hindAng = [-84, -70, -48, -28, -8, 6];
    const hindLim = [0.0, 0.55, 0.8, 0.8, 0.66, 0.0];

    for (let gx = step; gx <= 1.1; gx += step) {
      for (let gz = -1.1; gz <= 1.1; gz += step) {
        const rv = Math.hypot(gx, gz);
        const ang = (Math.atan2(gz, gx) * 180) / Math.PI;
        const limit = Math.max(interp1(ang, foreAng, foreLim), interp1(ang, hindAng, hindLim));
        if (rv >= limit) continue;
        const q = rv / limit;
        let col = mix3(PALETTE.morphoLight, PALETTE.morphoBlue, smoothstep(0.1, 0.62, q));
        col = mix3(col, PALETTE.morphoEdge, smoothstep(0.8, 0.88, q));
        const spot = Math.sin(ang * 0.42) > 0.75 ? 1 : 0;
        col = mix3(col, [230, 240, 255], smoothstep(0.9, 0.93, q) * spot);
        wingXZ.push([gx * half, gz * half, col]);
      }
    }
    this.wing = wingXZ;

    const bodyPts = new PointBuilder();
    bodyPts.addTube(
      [
        [0, 0, -0.52 * half],
        [0, 0.02 * half, 0],
        [0, 0.02 * half, 0.46 * half],
      ],
      [0.02, 0.06, 0.07, 0.1, 0.07, 0.05].map((v) => v * half),
      spacing * 0.65,
      [92, 70, 62],
      MAT.WING
    );
    for (const sign of [-1, 1]) {
      bodyPts.addTube(
        [
          [0, 0.03 * half, 0.42 * half],
          [sign * 0.12 * half, 0.12 * half, 0.62 * half],
          [sign * 0.24 * half, 0.16 * half, 0.8 * half],
        ],
        [0.012],
        spacing * 0.65,
        [92, 70, 62],
        MAT.WING
      );
    }

    const nWings = wingXZ.length * 2;
    const total = nWings + bodyPts.x.length;
    this.total = total;
    this.localX = new Float32Array(total);
    this.localY = new Float32Array(total);
    this.localZ = new Float32Array(total);
    this.localNx = new Float32Array(total);
    this.localNy = new Float32Array(total);
    this.localNz = new Float32Array(total);
    this.r = new Float32Array(total);
    this.g = new Float32Array(total);
    this.b = new Float32Array(total);

    for (let i = 0; i < wingXZ.length; i++) {
      const [, , col] = wingXZ[i];
      for (const side of [0, 1]) {
        const idx = side * wingXZ.length + i;
        this.r[idx] = col[0];
        this.g[idx] = col[1];
        this.b[idx] = col[2];
      }
    }
    for (let i = 0; i < bodyPts.x.length; i++) {
      const idx = nWings + i;
      this.localX[idx] = bodyPts.x[i];
      this.localY[idx] = bodyPts.y[i];
      this.localZ[idx] = bodyPts.z[i];
      this.localNx[idx] = bodyPts.nx[i];
      this.localNy[idx] = bodyPts.ny[i];
      this.localNz[idx] = bodyPts.nz[i];
      this.r[idx] = bodyPts.r[i];
      this.g[idx] = bodyPts.g[i];
      this.b[idx] = bodyPts.b[i];
    }
  }

  static path(seconds) {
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

  updatePose(seconds) {
    const phase = (TAU * seconds) / CFG.loopSeconds;
    const beat = Math.sin(CFG.butterflyFlaps * phase);
    const flap = rad(24 + 40 * beat);
    const c = Math.cos(flap);
    const s = Math.sin(flap);
    const wn = this.wing.length;
    for (let i = 0; i < wn; i++) {
      const [x, z] = this.wing[i];
      const rx = x * c;
      const ry = x * s;
      this.localX[i] = rx;
      this.localY[i] = ry;
      this.localZ[i] = z;
      this.localNx[i] = -s;
      this.localNy[i] = c;
      this.localNz[i] = 0;

      const j = wn + i;
      this.localX[j] = -rx;
      this.localY[j] = ry;
      this.localZ[j] = z;
      this.localNx[j] = s;
      this.localNy[j] = c;
      this.localNz[j] = 0;
    }

    const p0 = Butterfly.path(seconds - 0.04);
    const p1 = Butterfly.path(seconds + 0.04);
    const ahead = norm3([p1[0] - p0[0], (p1[1] - p0[1]) * 0.6, p1[2] - p0[2]]);
    const side = norm3(cross3([-0.15, 1, 0.75], ahead));
    const up = cross3(ahead, side);
    const frame = [side, up, ahead];
    const base = Butterfly.path(seconds);
    const where = [base[0], base[1] - 0.05 * beat, base[2]];
    return { frame, where };
  }
}

// --- Glyph Atlas Renderer ---
class GlyphAtlas {
  constructor(cellW, cellH, fontSpec) {
    this.cellW = cellW;
    this.cellH = cellH;
    const unique = new Set();
    for (const grp of TOKENS) {
      for (const tok of grp) {
        for (const ch of tok) unique.add(ch);
      }
    }
    this.chars = Array.from(unique);
    this.charMap = new Map(this.chars.map((ch, idx) => [ch, idx]));

    const off = document.createElement("canvas");
    off.width = cellW;
    off.height = cellH;
    const ctx = off.getContext("2d", { willReadFrequently: true });
    ctx.font = fontSpec;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const cellPixels = cellW * cellH;
    this.masks = new Array(this.chars.length);
    for (let i = 0; i < this.chars.length; i++) {
      ctx.clearRect(0, 0, cellW, cellH);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(this.chars[i], 0, cellH * 0.54);
      const img = ctx.getImageData(0, 0, cellW, cellH).data;
      const mask = new Float32Array(cellPixels);
      for (let p = 0; p < cellPixels; p++) {
        const ink = img[p * 4 + 3] / 255;
        mask[p] = CFG.cellFill + (1 - CFG.cellFill) * ink;
      }
      this.masks[i] = mask;
    }

    this.tokenGlyphs = TOKENS.map((grp) =>
      grp.map((tok) => Array.from(tok).map((ch) => this.masks[this.charMap.get(ch)]))
    );
  }
}

// --- Main Scene & Renderer ---
class FlowerScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.gridCanvas = document.createElement("canvas");
    this.gridCtx = this.gridCanvas.getContext("2d");

    const { lilies, roses } = arrangeBouquet();
    const rng = makeRng(CFG.seed + 1);
    const pts = new PointBuilder();
    const spacing = 0.043;

    buildPaper(pts, spacing * 1.65);
    buildRibbon(pts, spacing * 1.45);
    buildLeaves(pts, rng, spacing * 1.1, roses, lilies);
    buildRoses(pts, rng, spacing * 1.25, roses, lilies);

    this.fixedCount = pts.x.length;
    this.fx = Float32Array.from(pts.x);
    this.fy = Float32Array.from(pts.y);
    this.fz = Float32Array.from(pts.z);
    this.fnx = Float32Array.from(pts.nx);
    this.fny = Float32Array.from(pts.ny);
    this.fnz = Float32Array.from(pts.nz);
    this.fr = Float32Array.from(pts.r);
    this.fg = Float32Array.from(pts.g);
    this.fb = Float32Array.from(pts.b);
    this.fmat = Uint8Array.from(pts.mat);

    this.lilies = new Lilies(lilies, spacing * 1.15);
    this.butterfly = new Butterfly(spacing * 1.4);

    this.hero = [
      this.lilies.origins[CFG.closeupLily][0] + this.lilies.frames[CFG.closeupLily][1][0] * 0.45,
      this.lilies.origins[CFG.closeupLily][1] + this.lilies.frames[CFG.closeupLily][1][1] * 0.45,
      this.lilies.origins[CFG.closeupLily][2] + this.lilies.frames[CFG.closeupLily][1][2] * 0.45,
    ];

    // Intro arrival schedule
    const bouquetCount = this.fixedCount + this.lilies.petalCount + this.lilies.count * this.lilies.stLen;
    this.bouquetCount = bouquetCount;
    this.arrive = new Float32Array(bouquetCount);
    const introRng = makeRng(5);
    const pickCandidates = [];

    for (let i = 0; i < this.fixedCount; i++) {
      const climb = clamp((this.fy[i] + 5.2) / 7.0, 0, 1);
      const isWrap = this.fmat[i] === MAT.PAPER || this.fmat[i] === MAT.RIBBON;
      const base = isWrap ? 0.7 * climb : 0.05 + 0.8 * climb;
      this.arrive[i] = CFG.introFlight + clamp(base + introRng.uniform(-0.03, 0.03), 0, 1) * (0.98 - CFG.introFlight);
      pickCandidates.push([introRng.random(), i]);
    }
    for (let i = 0; i < this.lilies.petalCount; i++) {
      const lily = this.lilies.pLily[i];
      const climb = clamp((this.lilies.origins[lily][1] + 5.2) / 7.0, 0, 1);
      const base = 0.02 + 0.8 * climb;
      const idx = this.fixedCount + i;
      this.arrive[idx] = CFG.introFlight + clamp(base + introRng.uniform(-0.03, 0.03), 0, 1) * (0.98 - CFG.introFlight);
      pickCandidates.push([introRng.random() * 0.5, idx]);
    }
    for (let lily = 0; lily < this.lilies.count; lily++) {
      const climb = clamp((this.lilies.origins[lily][1] + 5.2) / 7.0, 0, 1);
      const base = 0.02 + 0.8 * climb;
      for (let j = 0; j < this.lilies.stLen; j++) {
        const idx = this.fixedCount + this.lilies.petalCount + lily * this.lilies.stLen + j;
        this.arrive[idx] = CFG.introFlight + clamp(base + introRng.uniform(-0.03, 0.03), 0, 1) * (0.98 - CFG.introFlight);
        pickCandidates.push([introRng.random() * 0.5, idx]);
      }
    }

    pickCandidates.sort((a, b) => a[0] - b[0]);
    const nDots = Math.min(CFG.introDots, pickCandidates.length);
    this.dotPick = new Int32Array(nDots);
    this.dotStartT = new Float32Array(nDots);
    this.dotJitterX = new Float32Array(nDots);
    this.dotJitterY = new Float32Array(nDots);
    this.dotDriftX = new Float32Array(nDots);
    this.dotDriftY = new Float32Array(nDots);
    for (let i = 0; i < nDots; i++) {
      const id = pickCandidates[i][1];
      this.dotPick[i] = id;
      this.dotStartT[i] = clamp((this.arrive[id] - CFG.introFlight) / CFG.introSeconds * CFG.introSeconds, 0, 1);
      this.dotJitterX[i] = introRng.normal() * 0.022;
      this.dotJitterY[i] = introRng.normal() * 0.022;
      this.dotDriftX[i] = introRng.normal() * 0.1;
      this.dotDriftY[i] = introRng.uniform(0.02, 0.16);
    }

    this.trail = new Array(200);
    for (let i = 0; i < 200; i++) {
      const tt = i / 199;
      this.trail[i] = Butterfly.path((tt - 1) * CFG.introSeconds);
    }

    // Dynamic state
    this.seconds = 0;
    this.paused = false;
    this.autoCamera = true;
    this.userYaw = rad(CFG.startAngle);
    this.userTilt = rad(CFG.cameraTilt);
    this.userZoom = 1.0;

    this.resize();
  }

  resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(320, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const fontPx = Math.max(8, Math.round(Math.min(w, h) * 0.0145));
    const fontSpec = `700 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    const probe = document.createElement("canvas").getContext("2d");
    probe.font = fontSpec;
    const cellW = Math.max(5, Math.ceil(probe.measureText("0").width));
    const cellH = Math.max(7, Math.round(fontPx * 0.96));

    this.cellW = cellW;
    this.cellH = cellH;
    this.cols = Math.ceil(w / cellW);
    this.rows = Math.ceil(h / cellH);
    this.totalCells = this.cols * this.rows;
    this.atlas = new GlyphAtlas(cellW, cellH, fontSpec);

    this.gridCanvas.width = this.cols * cellW;
    this.gridCanvas.height = this.rows * cellH;
    this.gridImg = this.gridCtx.createImageData(this.gridCanvas.width, this.gridCanvas.height);
    this.gridU32 = new Uint32Array(this.gridImg.data.buffer);

    this.cx = w / 2;
    this.cy = h / 2;
    const refSpan = Math.min(w, h * 0.5625);
    this.focal = (refSpan * CFG.cameraDistance) / CFG.viewWidth;

    this.near = new Float32Array(this.totalCells);
    this.sumR = new Float32Array(this.totalCells);
    this.sumG = new Float32Array(this.totalCells);
    this.sumB = new Float32Array(this.totalCells);
    this.countBuf = new Int32Array(this.totalCells);
    this.sparkle = new Float32Array(this.totalCells);
    this.cellMat = new Uint8Array(this.totalCells);
    this.gapNear = new Float32Array(this.totalCells);
    this.gapR = new Float32Array(this.totalCells);
    this.gapG = new Float32Array(this.totalCells);
    this.gapB = new Float32Array(this.totalCells);
    this.gapMat = new Uint8Array(this.totalCells);
  }

  renderFrame() {
    const phase = TAU * ((((this.seconds - CFG.introSeconds) / CFG.loopSeconds) % 1 + 1) % 1);
    const t = CFG.introSeconds > 0 ? this.seconds / CFG.introSeconds : 1;
    const forming = t < 1;
    const animSeconds = forming ? (t - 1) * CFG.introSeconds : (phase * CFG.loopSeconds) / TAU;

    let yaw;
    let tilt;
    let zoom;
    let close = 0;

    if (this.autoCamera) {
      yaw = phase + CFG.closeupSlowdown * Math.sin(phase) + rad(CFG.startAngle);
      tilt = rad(CFG.cameraTilt);
      if (!forming) {
        const [begin, full, leave, end] = CFG.closeupTimes;
        const u = phase / TAU;
        close = smoothstep(begin, full, u) * smoothstep(end, leave, u);
      }
      zoom = Math.pow(CFG.closeupZoom, close);
      this.userYaw = yaw;
      this.userTilt = tilt;
      this.userZoom = zoom;
    } else {
      yaw = this.userYaw;
      tilt = this.userTilt;
      zoom = this.userZoom;
    }

    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cx = Math.cos(tilt);
    const sx = Math.sin(tilt);

    // turn = (view @ rotY).T
    const t00 = cy, t01 = sx * sy, t02 = cx * sy;
    const t10 = 0, t11 = cx, t12 = -sx;
    const t20 = -sy, t21 = sx * cy, t22 = cx * cy;

    const hx = this.hero[0] * t00 + this.hero[1] * t10 + this.hero[2] * t20;
    const hy = this.hero[0] * t01 + this.hero[1] * t11 + this.hero[2] * t21;
    const shift = (1 - 1 / Math.max(1, zoom)) / (1 - 1 / CFG.closeupZoom);
    const panX = this.autoCamera ? hx * shift : 0;
    const panY = this.autoCamera ? -CFG.centerHeight * (1 - shift) + hy * shift : -CFG.centerHeight;

    // Bloom state
    const bloom = new Float32Array(this.lilies.count);
    let bloomMean = 0;
    for (let i = 0; i < this.lilies.count; i++) {
      const order = 0.3 * (1 - i / Math.max(1, this.lilies.count - 1));
      const opened = smoothstep(
        0,
        1,
        ((t - CFG.bloomStart) / (CFG.bloomEnd - CFG.bloomStart)) * 1.3 - order
      );
      const b = opened * (1 - CFG.breath * (0.5 + 0.5 * Math.sin(2 * phase + this.lilies.offset[i])));
      bloom[i] = b;
      bloomMean += b;
    }
    bloomMean /= this.lilies.count;
    this.lilies.computeCurves(bloom);

    // Clear buffers
    this.near.fill(Infinity);
    this.sumR.fill(0);
    this.sumG.fill(0);
    this.sumB.fill(0);
    this.countBuf.fill(0);
    this.sparkle.fill(0);
    this.cellMat.fill(0);

    const cols = this.cols;
    const rows = this.rows;
    const invCellW = 1 / this.cellW;
    const invCellH = 1 / this.cellH;
    const focalZoom = this.focal * zoom;
    const camZ = CFG.cameraDistance;

    const shadeAndSplat = (px, py, pz, nx, ny, nz, r, g, b, mat, age) => {
      const depth = camZ - pz;
      if (depth <= 0.5) return;
      const scale = focalZoom / depth;
      const sxp = this.cx + scale * (px - panX);
      const syp = this.cy - scale * (py - panY);
      const col = Math.floor(sxp * invCellW);
      const row = Math.floor(syp * invCellH);
      if (col < 0 || col >= cols || row < 0 || row >= rows) return;

      const cell = row * cols + col;

      // View vector & double-sided normal flip
      const vx = -px;
      const vy = -py;
      const vz = camZ - pz;
      const vInv = 1 / (Math.hypot(vx, vy, vz) || 1e-9);
      const vnx = vx * vInv;
      const vny = vy * vInv;
      const vnz = vz * vInv;

      let facing = nx * vnx + ny * vny + nz * vnz;
      if (facing < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
        facing = -facing;
      }

      const key = nx * KEY_LIGHT[0] + ny * KEY_LIGHT[1] + nz * KEY_LIGHT[2];
      const diffuse = Math.max((key + 0.35) / 1.35, 0);
      const rimDot = Math.max(nx * RIM_LIGHT[0] + ny * RIM_LIGHT[1] + nz * RIM_LIGHT[2], 0);
      const rim = rimDot * Math.pow(1 - Math.abs(facing), 2);
      const hxV = KEY_LIGHT[0] + vnx;
      const hyV = KEY_LIGHT[1] + vny;
      const hzV = KEY_LIGHT[2] + vnz;
      const hInv = 1 / (Math.hypot(hxV, hyV, hzV) || 1e-9);
      const mirror = Math.max((nx * hxV + ny * hyV + nz * hzV) * hInv, 0);

      const amb = AMBIENT[mat];
      const light = amb + (1.1 - amb) * diffuse + 0.3 * rim;
      let cr = r * light;
      let cg = g * light;
      let cb = b * light;

      if (mat === MAT.LILY || mat === MAT.DEW) {
        const sh = clamp(1.05 - light, 0, 0.5) * 2;
        cr *= 1 + sh * (PALETTE.petalShadow[0] / 255 - 1);
        cg *= 1 + sh * (PALETTE.petalShadow[1] / 255 - 1);
        cb *= 1 + sh * (PALETTE.petalShadow[2] / 255 - 1);
      }

      const spec = 255 * SHINE[mat] * Math.pow(mirror, 24);
      cr += spec;
      cg += spec;
      cb += spec;

      if (age !== null) {
        const fresh = Math.exp(-age / CFG.introGlow) * 0.7;
        cr += (255 - cr) * fresh;
        cg += (244 - cg) * fresh;
        cb += (248 - cb) * fresh;
      }

      const glint = mat === MAT.DEW ? smoothstep(0.9, 0.985, mirror) : 0;

      const tol = 0.045 / Math.sqrt(Math.max(0.5, zoom));
      const curNear = this.near[cell];
      if (depth < curNear - tol) {
        this.near[cell] = depth;
        this.sumR[cell] = cr;
        this.sumG[cell] = cg;
        this.sumB[cell] = cb;
        this.countBuf[cell] = 1;
        this.cellMat[cell] = mat;
        this.sparkle[cell] = glint > 0.2 ? glint : 0;
      } else if (depth <= curNear + tol) {
        if (depth < curNear) {
          this.near[cell] = depth;
          this.cellMat[cell] = mat;
        }
        this.sumR[cell] += cr;
        this.sumG[cell] += cg;
        this.sumB[cell] += cb;
        this.countBuf[cell] += 1;
        if (glint > 0.2 && glint > this.sparkle[cell]) this.sparkle[cell] = glint;
      }
    };

    // 1. Fixed points (paper, ribbon, leaves, roses)
    for (let i = 0; i < this.fixedCount; i++) {
      let age = null;
      if (forming) {
        age = (t - this.arrive[i]) * CFG.introSeconds;
        if (age < 0) continue;
      }
      const x = this.fx[i], y = this.fy[i], z = this.fz[i];
      const nx = this.fnx[i], ny = this.fny[i], nz = this.fnz[i];
      shadeAndSplat(
        x * t00 + y * t10 + z * t20,
        x * t01 + y * t11 + z * t21,
        x * t02 + y * t12 + z * t22,
        nx * t00 + ny * t10 + nz * t20,
        nx * t01 + ny * t11 + nz * t21,
        nx * t02 + ny * t12 + nz * t22,
        this.fr[i], this.fg[i], this.fb[i], this.fmat[i], age
      );
    }

    // Precompute lily world frames & origins
    const lFrames = this.lilies.frames.map((f) =>
      f.map((row) => [
        row[0] * t00 + row[1] * t10 + row[2] * t20,
        row[0] * t01 + row[1] * t11 + row[2] * t21,
        row[0] * t02 + row[1] * t12 + row[2] * t22,
      ])
    );
    const lOrigins = this.lilies.origins.map((o) => [
      o[0] * t00 + o[1] * t10 + o[2] * t20,
      o[0] * t01 + o[1] * t11 + o[2] * t21,
      o[0] * t02 + o[1] * t12 + o[2] * t22,
    ]);

    // 2. Lily petals & dew
    const stride = Lilies.STEPS + 1;
    const pCount = this.lilies.petalCount;
    for (let i = 0; i < pCount; i++) {
      let age = null;
      if (forming) {
        age = (t - this.arrive[this.fixedCount + i]) * CFG.introSeconds;
        if (age < 0) continue;
      }
      const lily = this.lilies.pLily[i];
      const key = this.lilies.pRow[i] * stride + this.lilies.pStep[i];
      const sn = this.lilies.cSin[key];
      const cs = this.lilies.cCos[key];
      const lift = this.lilies.pLift[i];
      const radial = this.lilies.cRad[key] - lift * cs;
      const height = this.lilies.cHei[key] + lift * sn;
      const across = this.lilies.pAcross[i] * (0.55 + 0.45 * bloom[lily]);
      const c = this.lilies.pCosPhi[i];
      const s = this.lilies.pSinPhi[i];
      const sz = this.lilies.size[lily];
      const lx = (radial * c - across * s) * sz;
      const ly = height * sz;
      const lz = (radial * s + across * c) * sz;

      const f = lFrames[lily];
      const o = lOrigins[lily];
      const px = o[0] + lx * f[0][0] + ly * f[1][0] + lz * f[2][0];
      const py = o[1] + lx * f[0][1] + ly * f[1][1] + lz * f[2][1];
      const pz = o[2] + lx * f[0][2] + ly * f[1][2] + lz * f[2][2];

      const along = this.lilies.pTiltS[i];
      const side = this.lilies.pTiltV[i];
      const nr = along * sn - cs;
      const nh = sn + along * cs;
      const lnx = nr * c - side * s;
      const lny = nh;
      const lnz = nr * s + side * c;
      const nrm = norm3([
        lnx * f[0][0] + lny * f[1][0] + lnz * f[2][0],
        lnx * f[0][1] + lny * f[1][1] + lnz * f[2][1],
        lnx * f[0][2] + lny * f[1][2] + lnz * f[2][2],
      ]);

      shadeAndSplat(
        px, py, pz,
        nrm[0], nrm[1], nrm[2],
        this.lilies.pR[i], this.lilies.pG[i], this.lilies.pB[i],
        this.lilies.pMat[i], age
      );
    }

    // 3. Lily stamens
    const stLen = this.lilies.stLen;
    for (let lily = 0; lily < this.lilies.count; lily++) {
      const grow = 0.35 + 0.65 * bloom[lily];
      const grow2 = grow * grow;
      const sz = this.lilies.size[lily];
      const f = lFrames[lily];
      const o = lOrigins[lily];
      const baseIdx = this.fixedCount + pCount + lily * stLen;
      for (let j = 0; j < stLen; j++) {
        let age = null;
        if (forming) {
          age = (t - this.arrive[baseIdx + j]) * CFG.introSeconds;
          if (age < 0) continue;
        }
        const lx = this.lilies.stX[j] * grow2 * sz;
        const ly = this.lilies.stY[j] * grow * sz;
        const lz = this.lilies.stZ[j] * grow2 * sz;
        const lnx = this.lilies.stNx[j];
        const lny = this.lilies.stNy[j];
        const lnz = this.lilies.stNz[j];
        shadeAndSplat(
          o[0] + lx * f[0][0] + ly * f[1][0] + lz * f[2][0],
          o[1] + lx * f[0][1] + ly * f[1][1] + lz * f[2][1],
          o[2] + lx * f[0][2] + ly * f[1][2] + lz * f[2][2],
          lnx * f[0][0] + lny * f[1][0] + lnz * f[2][0],
          lnx * f[0][1] + lny * f[1][1] + lnz * f[2][1],
          lnx * f[0][2] + lny * f[1][2] + lnz * f[2][2],
          this.lilies.stR[j], this.lilies.stG[j], this.lilies.stB[j],
          MAT.STAMEN, age
        );
      }
    }

    // 4. Butterfly (tilted by view only, orbits independently like flower.py)
    const { frame: bf, where: bw } = this.butterfly.updatePose(animSeconds);
    for (let i = 0; i < this.butterfly.total; i++) {
      const lx = this.butterfly.localX[i];
      const ly = this.butterfly.localY[i];
      const lz = this.butterfly.localZ[i];
      const wx = bw[0] + lx * bf[0][0] + ly * bf[1][0] + lz * bf[2][0];
      const wy = bw[1] + lx * bf[0][1] + ly * bf[1][1] + lz * bf[2][1];
      const wz = bw[2] + lx * bf[0][2] + ly * bf[1][2] + lz * bf[2][2];

      const lnx = this.butterfly.localNx[i];
      const lny = this.butterfly.localNy[i];
      const lnz = this.butterfly.localNz[i];
      const wnx = lnx * bf[0][0] + lny * bf[1][0] + lnz * bf[2][0];
      const wny = lnx * bf[0][1] + lny * bf[1][1] + lnz * bf[2][1];
      const wnz = lnx * bf[0][2] + lny * bf[1][2] + lnz * bf[2][2];

      // Rotate by camera tilt (view.T)
      shadeAndSplat(
        wx,
        wy * cx + wz * sx,
        -wy * sx + wz * cx,
        wnx,
        wny * cx + wnz * sx,
        -wny * sx + wnz * cx,
        this.butterfly.r[i], this.butterfly.g[i], this.butterfly.b[i],
        MAT.WING, null
      );
    }

    // Finalize cell colors + contact outline + gap fill
    for (let idx = 0; idx < this.totalCells; idx++) {
      const cnt = this.countBuf[idx];
      if (cnt === 0) {
        this.gapNear[idx] = 99;
        this.gapR[idx] = 0;
        this.gapG[idx] = 0;
        this.gapB[idx] = 0;
        this.gapMat[idx] = 0;
        continue;
      }
      this.gapNear[idx] = this.near[idx];
      this.gapMat[idx] = this.sparkle[idx] > 0.45 ? MAT.DEW : this.cellMat[idx];
      this.gapR[idx] = this.sumR[idx] / cnt;
      this.gapG[idx] = this.sumG[idx] / cnt;
      this.gapB[idx] = this.sumB[idx] / cnt;
    }

    // Contact darkening + sparkle + close-up bottom vignette
    for (let r = 0; r < rows; r++) {
      const heightFrac = (r + 0.5) / rows;
      const vig = 1 - 0.92 * close * smoothstep(0.76, 0.93, heightFrac);
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (this.gapNear[idx] >= 98) continue;
        const up = r > 0 ? this.gapNear[idx - cols] : 99;
        const dn = r < rows - 1 ? this.gapNear[idx + cols] : 99;
        const lf = c > 0 ? this.gapNear[idx - 1] : 99;
        const rt = c < cols - 1 ? this.gapNear[idx + 1] : 99;
        const closest = Math.min(up, dn, lf, rt);
        const contact = (1 - CFG.outline * smoothstep(0.1, 0.5, this.gapNear[idx] - closest)) * CFG.brightness * vig;
        const sp = Math.min(1, this.sparkle[idx]);
        this.gapR[idx] = clamp(this.gapR[idx] * contact * (1 - sp) + 255 * sp, 0, 255);
        this.gapG[idx] = clamp(this.gapG[idx] * contact * (1 - sp) + 255 * sp, 0, 255);
        this.gapB[idx] = clamp(this.gapB[idx] * contact * (1 - sp) + 255 * sp, 0, 255);
      }
    }

    // 2-pass gap closer (horizontal + vertical)
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          const idx = r * cols + c;
          const d = this.gapNear[idx];
          const bH = this.gapNear[idx - 1];
          const aH = this.gapNear[idx + 1];
          if (Math.max(bH, aH) < 99 && d > Math.max(bH, aH) + 0.09 && Math.abs(bH - aH) < 0.16) {
            this.gapR[idx] = 0.5 * (this.gapR[idx - 1] + this.gapR[idx + 1]);
            this.gapG[idx] = 0.5 * (this.gapG[idx - 1] + this.gapG[idx + 1]);
            this.gapB[idx] = 0.5 * (this.gapB[idx - 1] + this.gapB[idx + 1]);
            this.gapMat[idx] = this.gapMat[idx - 1];
            this.gapNear[idx] = Math.max(bH, aH);
            continue;
          }
          const bV = this.gapNear[idx - cols];
          const aV = this.gapNear[idx + cols];
          if (Math.max(bV, aV) < 99 && d > Math.max(bV, aV) + 0.09 && Math.abs(bV - aV) < 0.16) {
            this.gapR[idx] = 0.5 * (this.gapR[idx - cols] + this.gapR[idx + cols]);
            this.gapG[idx] = 0.5 * (this.gapG[idx - cols] + this.gapG[idx + cols]);
            this.gapB[idx] = 0.5 * (this.gapB[idx - cols] + this.gapB[idx + cols]);
            this.gapMat[idx] = this.gapMat[idx - cols];
            this.gapNear[idx] = Math.max(bV, aV);
          }
        }
      }
    }

    // Blit ASCII glyphs into gridU32 (ABGR little-endian uint32)
    const bgPacked = (255 << 24) | (CFG.bg[2] << 16) | (CFG.bg[1] << 8) | CFG.bg[0];
    this.gridU32.fill(bgPacked);

    const gridW = this.gridCanvas.width;
    const cw = this.cellW;
    const ch = this.cellH;
    let letters = 0;

    for (let r = 0; r < rows; r++) {
      const yBase = r * ch * gridW;
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const mat = this.gapMat[idx];
        if (mat === 0) continue;
        const cr = this.gapR[idx];
        const cg = this.gapG[idx];
        const cb = this.gapB[idx];
        const luma = 0.3 * cr + 0.59 * cg + 0.11 * cb;
        if (luma < 6) continue;
        letters++;
        const tier = (luma > 52 ? 1 : 0) + (luma > 118 ? 1 : 0);
        const tok = this.atlas.tokenGlyphs[mat][tier];
        const mask = tok[(c + 5 * r) % tok.length];
        const xBase = c * cw;
        for (let dy = 0; dy < ch; dy++) {
          let pOut = yBase + dy * gridW + xBase;
          let pMask = dy * cw;
          for (let dx = 0; dx < cw; dx++) {
            const m = mask[pMask++];
            const pr = Math.max(CFG.bg[0], (cr * m) | 0);
            const pg = Math.max(CFG.bg[1], (cg * m) | 0);
            const pb = Math.max(CFG.bg[2], (cb * m) | 0);
            this.gridU32[pOut++] = (255 << 24) | (pb << 16) | (pg << 8) | pr;
          }
        }
      }
    }

    this.gridCtx.putImageData(this.gridImg, 0, 0);
    this.ctx.drawImage(this.gridCanvas, 0, 0);

    // Intro glowing dust particles
    if (forming) {
      const trailLast = this.trail.length - 1;
      for (let i = 0; i < this.dotPick.length; i++) {
        const id = this.dotPick[i];
        const p = 1 + (t - this.arrive[id]) / CFG.introFlight;
        if (p <= 0 || p >= 1) continue;

        const launch = clamp(this.arrive[id] - CFG.introFlight, 0, 1) * trailLast;
        const lo = Math.floor(launch);
        const hi = Math.min(trailLast, lo + 1);
        const lf = launch - lo;
        const tx = this.trail[lo][0] + (this.trail[hi][0] - this.trail[lo][0]) * lf;
        const ty = this.trail[lo][1] + (this.trail[hi][1] - this.trail[lo][1]) * lf;
        const tz = this.trail[lo][2] + (this.trail[hi][2] - this.trail[lo][2]) * lf;
        const tDepth = camZ - (ty * sx + tz * cx);
        const tScale = this.focal / Math.max(0.5, tDepth);
        const sx0 = this.cx + tScale * tx + this.dotJitterX[i] * this.viewW;
        const sy0 = this.cy - tScale * (ty * cx - tz * sx + CFG.centerHeight) + this.dotJitterY[i] * this.viewW;

        let wx, wy, wz, cr, cg, cb;
        if (id < this.fixedCount) {
          wx = this.fx[id]; wy = this.fy[id]; wz = this.fz[id];
          cr = this.fr[id]; cg = this.fg[id]; cb = this.fb[id];
        } else if (id < this.fixedCount + pCount) {
          const pi = id - this.fixedCount;
          const lily = this.lilies.pLily[pi];
          const key = this.lilies.pRow[pi] * stride + this.lilies.pStep[pi];
          const lift = this.lilies.pLift[pi];
          const radV = this.lilies.cRad[key] - lift * this.lilies.cCos[key];
          const heiV = this.lilies.cHei[key] + lift * this.lilies.cSin[key];
          const ac = this.lilies.pAcross[pi] * (0.55 + 0.45 * bloom[lily]);
          const cp = this.lilies.pCosPhi[pi];
          const sp = this.lilies.pSinPhi[pi];
          const sz = this.lilies.size[lily];
          const lx = (radV * cp - ac * sp) * sz;
          const ly = heiV * sz;
          const lz = (radV * sp + ac * cp) * sz;
          const f = this.lilies.frames[lily];
          const o = this.lilies.origins[lily];
          wx = o[0] + lx * f[0][0] + ly * f[1][0] + lz * f[2][0];
          wy = o[1] + lx * f[0][1] + ly * f[1][1] + lz * f[2][1];
          wz = o[2] + lx * f[0][2] + ly * f[1][2] + lz * f[2][2];
          cr = this.lilies.pR[pi]; cg = this.lilies.pG[pi]; cb = this.lilies.pB[pi];
        } else {
          const rem = id - this.fixedCount - pCount;
          const lily = Math.floor(rem / stLen);
          const j = rem % stLen;
          const grow = 0.35 + 0.65 * bloom[lily];
          const sz = this.lilies.size[lily];
          const lx = this.lilies.stX[j] * grow * grow * sz;
          const ly = this.lilies.stY[j] * grow * sz;
          const lz = this.lilies.stZ[j] * grow * grow * sz;
          const f = this.lilies.frames[lily];
          const o = this.lilies.origins[lily];
          wx = o[0] + lx * f[0][0] + ly * f[1][0] + lz * f[2][0];
          wy = o[1] + lx * f[0][1] + ly * f[1][1] + lz * f[2][1];
          wz = o[2] + lx * f[0][2] + ly * f[1][2] + lz * f[2][2];
          cr = this.lilies.stR[j]; cg = this.lilies.stG[j]; cb = this.lilies.stB[j];
        }

        const rx = wx * t00 + wy * t10 + wz * t20;
        const ry = wx * t01 + wy * t11 + wz * t21;
        const rz = wx * t02 + wy * t12 + wz * t22;
        const dScale = focalZoom / Math.max(0.5, camZ - rz);
        const tx2 = this.cx + dScale * (rx - panX);
        const ty2 = this.cy - dScale * (ry - panY);

        const ease = smoothstep(0, 1, p);
        const arc = Math.sin(Math.PI * p) * this.viewW;
        const px2 = sx0 * (1 - ease) + tx2 * ease + this.dotDriftX[i] * arc;
        const py2 = sy0 * (1 - ease) + ty2 * ease + this.dotDriftY[i] * arc;

        const peak = Math.max(cr, cg, cb, 1);
        const boost = Math.max(1, 185 / peak);
        const mixDust = 0.85 * Math.pow(1 - p, 1.5);
        const dr = clamp(cr * boost * (1 - mixDust) + PALETTE.dust[0] * mixDust, 0, 255) | 0;
        const dg = clamp(cg * boost * (1 - mixDust) + PALETTE.dust[1] * mixDust, 0, 255) | 0;
        const db = clamp(cb * boost * (1 - mixDust) + PALETTE.dust[2] * mixDust, 0, 255) | 0;
        this.ctx.fillStyle = `rgb(${dr},${dg},${db})`;
        this.ctx.fillRect(px2, py2, 2, 2);
      }
    }

    return {
      angle: (((yaw * 180) / Math.PI) % 360 + 360) % 360,
      bloom: bloomMean,
      letters,
    };
  }
}

// --- Boot & Interactive Wiring ---
export function startApp() {
  const canvas = document.getElementById("stage");
  const hudAngle = document.getElementById("hud-angle");
  const hudLetters = document.getElementById("hud-letters");
  const toggleBtn = document.getElementById("btn-toggle");
  const replayBtn = document.getElementById("btn-replay");
  const camBtn = document.getElementById("btn-cam");
  const fullBtn = document.getElementById("btn-full");

  const scene = new FlowerScene(canvas);

  const syncButtons = () => {
    toggleBtn.textContent = scene.paused ? "Play" : "Pause";
    camBtn.textContent = scene.autoCamera ? "Auto Cam: On" : "Auto Cam: Off";
  };

  toggleBtn.addEventListener("click", () => {
    scene.paused = !scene.paused;
    syncButtons();
  });

  replayBtn.addEventListener("click", () => {
    scene.seconds = 0;
    scene.paused = false;
    syncButtons();
  });

  camBtn.addEventListener("click", () => {
    scene.autoCamera = !scene.autoCamera;
    syncButtons();
  });

  fullBtn.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Mouse / Touch drag to orbit
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 0) {
      scene.autoCamera = false;
      scene.userYaw += dx * 0.007;
      scene.userTilt = clamp(scene.userTilt + dy * 0.006, rad(-20), rad(75));
      syncButtons();
    }
  });

  const endDrag = () => {
    dragging = false;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      scene.autoCamera = false;
      scene.userZoom = clamp(scene.userZoom * Math.exp(-e.deltaY * 0.0012), 0.65, 3.2);
      syncButtons();
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      scene.paused = !scene.paused;
      syncButtons();
    } else if (e.key === "r" || e.key === "R") {
      scene.seconds = 0;
      scene.paused = false;
      syncButtons();
    } else if (e.key === "c" || e.key === "C") {
      scene.autoCamera = !scene.autoCamera;
      syncButtons();
    }
  });

  window.addEventListener("resize", () => scene.resize());
  syncButtons();

  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    if (!scene.paused) {
      scene.seconds += dt;
    }
    const stats = scene.renderFrame();
    hudAngle.textContent = `rotation ${stats.angle.toFixed(2).padStart(6, "0")}°   bloom ${Math.round(stats.bloom * 100)}%`;
    hudLetters.textContent = `letters ${stats.letters.toLocaleString()}`;
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

startApp();
