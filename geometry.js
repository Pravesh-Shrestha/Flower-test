// Shared math helpers, the mesh builder and the static parts of the bouquet.

export const TAU = Math.PI * 2;
export const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export const CFG = {
  loopSeconds: 11.0,
  introSeconds: 4.0,
  bloomStart: 0.52,
  bloomEnd: 1.0,
  breath: 0.05,
  startAngle: 30.0,
  cameraTilt: 38.0,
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
  roseSize: 0.43,
  leafCount: 26,
  butterflySpan: 1.35,
  butterflyFlaps: 30,
  seed: 4,
};

export const PALETTE = {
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
};

export const DOME_CENTER = [0, -0.45, 0];
export const KEY_LIGHT = norm3([-0.5, 0.68, 0.54]);
export const RIM_LIGHT = norm3([0.8, 0.35, 0.1]);

export function rad(deg) {
  return (deg * Math.PI) / 180;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(lo, hi, x) {
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mix3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function norm3(v) {
  const m = Math.hypot(v[0], v[1], v[2]) || 1e-9;
  return [v[0] / m, v[1] / m, v[2] / m];
}

export function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function direction(polar, azimuth) {
  const sp = Math.sin(polar);
  return [sp * Math.sin(azimuth), Math.cos(polar), sp * Math.cos(azimuth)];
}

export function flowerFrame(axis, spin) {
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

export function applyFrame(lx, ly, lz, f) {
  return [
    lx * f[0][0] + ly * f[1][0] + lz * f[2][0],
    lx * f[0][1] + ly * f[1][1] + lz * f[2][1],
    lx * f[0][2] + ly * f[1][2] + lz * f[2][2],
  ];
}

export function bezier3(pts, n) {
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

export function pathLength(path) {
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

export function resamplePath(path, n) {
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

export function interp1(x, xp, fp) {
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

export function makeRng(seed) {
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


// --- Triangle meshes. Vertex: position, normal, colour, vein coordinate (10 floats) ---
export class MeshBuilder {
  constructor() {
    this.data = [];
    this.index = [];
  }

  // A rows x cols sheet of points; `wrap` joins the last column back to the first.
  grid(points, colors, rows, cols, wrap = false) {
    const first = this.data.length / 10;
    const at = (r, c) => points[r * cols + (wrap ? (c + cols) % cols : clamp(c, 0, cols - 1))];
    const flat = !Array.isArray(colors[0]);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = points[r * cols + c];
        const r0 = at(Math.max(0, r - 1), c);
        const r1 = at(Math.min(rows - 1, r + 1), c);
        const c0 = at(r, c - 1);
        const c1 = at(r, c + 1);
        const n = norm3(cross3(
          [r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]],
          [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]]
        ));
        const col = flat ? colors : colors[r * cols + c];
        this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0] / 255, col[1] / 255, col[2] / 255, 0);
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < (wrap ? cols : cols - 1); c++) {
        const a = first + r * cols + c;
        const b = first + r * cols + ((c + 1) % cols);
        this.index.push(a, b, a + cols, b, b + cols, a + cols);
      }
    }
  }

  sphere(center, radii, color, sides = 10) {
    const rows = Math.max(4, Math.round(sides * 0.7));
    const first = this.data.length / 10;
    for (let r = 0; r < rows; r++) {
      const polar = (Math.PI * r) / (rows - 1);
      for (let c = 0; c < sides; c++) {
        const d = direction(polar, (TAU * c) / sides);
        const n = norm3([d[0] / radii[0], d[1] / radii[1], d[2] / radii[2]]);
        this.data.push(
          center[0] + d[0] * radii[0], center[1] + d[1] * radii[1], center[2] + d[2] * radii[2],
          n[0], n[1], n[2], color[0] / 255, color[1] / 255, color[2] / 255, 0
        );
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < sides; c++) {
        const a = first + r * sides + c;
        const b = first + r * sides + ((c + 1) % sides);
        this.index.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }

  tube(path, radii, color, sides = 7) {
    const n = path.length;
    const points = [];
    const xp = radii.map((_, i) => i / Math.max(1, radii.length - 1));
    for (let i = 0; i < n; i++) {
      const prev = path[Math.max(0, i - 1)];
      const next = path[Math.min(n - 1, i + 1)];
      const tan = norm3([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]);
      const side = norm3(cross3(tan, [0.31, 0.22, 0.92]));
      const up = cross3(side, tan);
      const radius = radii.length === 1 ? radii[0] : interp1(i / (n - 1), xp, radii);
      for (let j = 0; j < sides; j++) {
        const a = (TAU * j) / sides;
        points.push([0, 1, 2].map((k) => path[i][k] + (side[k] * Math.cos(a) + up[k] * Math.sin(a)) * radius));
      }
    }
    this.grid(points, color, n, sides, true);
  }

  build() {
    return { data: new Float32Array(this.data), index: new Uint32Array(this.index) };
  }
}

export function arrangeBouquet() {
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

export function buildPaper(mesh) {
  const stops = [0.0, 0.1, 0.16, 0.5, 0.78, 1.0, 1.2];
  const radii = [0.95, 0.42, 0.36, 1.34, 2.16, 2.76, 3.18];
  const heights = [-5.15, -4.42, -4.1, -2.1, -0.8, 0.02, 0.52];
  const layers = [
    [5, 0.2, 0.0],
    [6, 0.75, 0.09],
  ];
  layers.forEach(([corners, turn, gap], layer) => {
    const cols = 180;
    const rows = 70;
    const points = [];
    const colors = [];
    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const a = (TAU * c) / cols;
        const wedge = Math.abs((((a / TAU) * corners + turn) % 1.0) * 2 - 1);
        const q = s * (0.84 + (0.25 - 0.05 * layer) * Math.pow(wedge, 1.2));
        const fold = Math.sin(a * corners * 3 + 1.4 * layer) + 0.5 * Math.sin(a * corners * 5 + 2.0);
        let radius = interp1(q, stops, radii) + gap * smoothstep(0.2, 0.8, q);
        radius *=
          1 + 0.04 * fold * smoothstep(0.02, 0.35, q) * (1 - 0.45 * q) + 0.05 * fold * smoothstep(0.12, 0.0, q);
        const y = interp1(q, stops, heights) - 0.1 * layer * smoothstep(0.3, 0.9, q);
        points.push([radius * Math.sin(a), y, radius * Math.cos(a)]);
        const tone = 0.62 + 0.07 * fold + 0.22 * smoothstep(0.35, 1.0, s) - 0.45 * Math.exp(-Math.pow((q - 0.14) / 0.06, 2));
        const col = mix3(PALETTE.paperDark, PALETTE.paperLight, clamp(tone, 0, 1));
        colors.push(mix3(col, PALETTE.paperRim, 0.85 * smoothstep(0.965, 0.99, s)));
      }
    }
    mesh.grid(points, colors, rows, cols, true);
  });
}

export function buildRibbon(mesh) {
  const band = [];
  const bandColors = [];
  for (let r = 0; r < 14; r++) {
    const h = -1 + (2 * r) / 13;
    const rv = 0.45 + 0.03 * Math.cos(h * 2.5);
    const col = mix3(PALETTE.ribbonDark, PALETTE.ribbonLight, clamp(0.8 + 0.2 * Math.sin(h * 9), 0, 1));
    for (let c = 0; c < 48; c++) {
      const a = (TAU * c) / 48;
      band.push([rv * Math.sin(a), -4.22 + 0.17 * h, rv * Math.cos(a)]);
      bandColors.push(col);
    }
  }
  mesh.grid(band, bandColors, 14, 48, true);

  const front = [0, -4.2, 0.52];
  for (const sign of [-1, 1]) {
    const loop = bezier3([[0, 0, 0], [sign * 0.85, 0.8, 0.16], [sign * 1.45, -0.25, 0.2], [0, 0, 0.1]], 48);
    const tail = bezier3([[0, 0, 0.05], [sign * 0.2, -0.35, 0.22], [sign * 0.28, -0.75, 0.2], [sign * 0.62, -1.22, 0.3]], 32);
    for (const [path, width, isLoop] of [[loop, 0.17, true], [tail, 0.13, false]]) {
      const n = path.length;
      const points = [];
      const colors = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const p0 = path[Math.max(0, i - 1)];
        const p1 = path[Math.min(n - 1, i + 1)];
        const flat = norm3(cross3([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], [0, 0, 1]));
        const across = norm3([0.75 * flat[0], 0.75 * flat[1], 0.75 * flat[2] + 0.66]);
        const pinch = isLoop ? smoothstep(1.0, 0.7, t) : 1.0;
        const w = width * (0.35 + 0.65 * smoothstep(0, 0.3, t) * pinch);
        for (let j = 0; j < 7; j++) {
          const v = -1 + (2 * j) / 6;
          points.push([0, 1, 2].map((k) => front[k] + path[i][k] + across[k] * w * v));
          colors.push(mix3(PALETTE.ribbonDark, PALETTE.ribbonLight, clamp(0.55 + 0.45 * Math.abs(v) + 0.2 * Math.sin(5 * t), 0, 1)));
        }
      }
      mesh.grid(points, colors, n, 7);
    }
  }
  mesh.sphere([front[0], front[1], front[2] + 0.08], [0.15, 0.17, 0.13], PALETTE.ribbonLight, 16);
}

export function buildLeaves(mesh, rng, lilies) {
  // A dark mossy core so that gaps between flower heads read as foliage.
  mesh.sphere(DOME_CENTER, [1.45, 1.3, 1.45], [20, 48, 28], 36);
  for (let i = 0; i < 260; i++) {
    const h = 1 - (1.3 * (i + 0.5)) / 260;
    const ring = Math.sqrt(1 - h * h);
    const d = [ring * Math.sin(GOLDEN * i), h, ring * Math.cos(GOLDEN * i)];
    leaf(mesh, rng, d, 1.3, rng.uniform(0.3, 0.45), rng.uniform(0.09, 0.14), 0.55);
  }
  const lilyCos = Math.cos(0.36);
  for (let k = 0; k < CFG.leafCount; k++) {
    const az = (TAU * (k + rng.uniform(-0.3, 0.3))) / CFG.leafCount;
    const axis = direction(rad(rng.uniform(58, 86)), az);
    if (lilies.some((l) => dot3(l, axis) > lilyCos)) continue;
    leaf(mesh, rng, axis, 1.45, rng.uniform(0.95, 1.25), rng.uniform(0.15, 0.22), 1);
  }
}

function leaf(mesh, rng, axis, start, length, width, dim) {
  let side = norm3(cross3(axis, Math.abs(axis[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]));
  const up = cross3(axis, side);
  const tilt = rng.uniform(-0.5, 0.5);
  side = norm3([0, 1, 2].map((k) => side[k] + tilt * up[k]));
  const back = cross3(side, axis);
  const points = [];
  const colors = [];
  const jitter = rng.uniform(-0.1, 0.1);
  for (let i = 0; i < 18; i++) {
    const s = i / 17;
    const w = width * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(s, 0.8)), 0), 0.8);
    for (let j = 0; j < 9; j++) {
      const v = -1 + (2 * j) / 8;
      const arch = 0.22 * s * s + 0.05 * Math.abs(v);
      points.push([0, 1, 2].map((k) => DOME_CENTER[k] + axis[k] * (start + length * s) + side[k] * w * v + back[k] * arch));
      const tone = clamp(0.35 + 0.45 * s - 0.35 * Math.exp(-Math.pow(v / 0.22, 2)) + jitter, 0, 1);
      colors.push(mix3(PALETTE.leafDark, PALETTE.leafLight, tone).map((c) => c * dim));
    }
  }
  mesh.grid(points, colors, 18, 9);
}
