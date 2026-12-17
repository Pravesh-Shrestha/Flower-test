// Flower catalogue: every species, its colours, and how to turn it into meshes.

import { TAU, GOLDEN, rad, clamp, smoothstep, mix3, norm3, bezier3, interp1, makeRng, MeshBuilder } from "./geometry.js";

// A ring of petals. `closed` / `open` are the angles (degrees, measured from the
// flower's axis) at the base, middle and tip of each petal.
const ring = (n, len, width, closed, open, extra = {}) => ({
  n, len, width, closed, open, shape: "point", offset: 0, cup: 0.3, base: 0.05, lift: 0, shade: 1, ...extra,
});

// base colour (near the heart), body colour, tip colour
const color = (name, base, body, tip, extra = {}) => ({ name, base, body, tip, ...extra });

function roseRings(len, width, count) {
  const rings = [];
  for (let k = 0; k < count; k++) {
    const q = k / (count - 1);
    rings.push(
      ring(3, len * (0.8 + 0.3 * q), width * (0.55 + 0.5 * q), [2 + 14 * q, 0 + 10 * q, -20 + 14 * q],
        [4 + 44 * q, 6 + 58 * q, -12 + 112 * q], {
          shape: "round", offset: k * 137.5, cup: 0.42, base: 0.02 + 0.09 * q, lift: 0.05 * (1 - q),
          shade: 0.72 + 0.28 * q,
        })
    );
  }
  return rings;
}

function layered(layers, n, len, width, closed, openFrom, openTo, shape) {
  const rings = [];
  for (let k = 0; k < layers; k++) {
    const q = k / (layers - 1);
    const o = openFrom + (openTo - openFrom) * q;
    rings.push(
      ring(Math.round(n * (0.6 + 0.4 * q)), len * (0.45 + 0.55 * q), width, [closed * q, closed * 0.6 * q, -8],
        [o * 0.6, o, o * 1.12], { shape, offset: k * 23, shade: 0.78 + 0.22 * q, base: 0.04 + 0.05 * q })
    );
  }
  return rings;
}

export const SPECIES = [
  {
    id: "lily", name: "Lily",
    meaning: "Purity and renewal",
    rings: [
      ring(3, 1.22, 0.33, [24, 4, -15], [22, 56, 158], { cup: 0.55 }),
      ring(3, 1.22, 0.22, [24, 4, -15], [26, 64, 176], { offset: 60, cup: 0.55 }),
    ],
    centre: "stamens", spots: 0.5,
    colors: [
      color("Stargazer", [190, 216, 84], [250, 98, 168], [255, 242, 248], { spot: [122, 0, 44] }),
      color("Casablanca", [186, 214, 110], [255, 248, 238], [255, 255, 255], { spot: [196, 180, 120] }),
      color("Tiger", [250, 190, 60], [246, 112, 22], [255, 170, 60], { spot: [70, 20, 6] }),
      color("Golden", [214, 180, 40], [255, 204, 40], [255, 240, 150], { spot: [170, 80, 10] }),
    ],
  },
  {
    id: "rose", name: "Rose",
    meaning: "Love and admiration",
    rings: roseRings(0.72, 0.36, 6), centre: "none",
    colors: [
      color("Blush", [128, 34, 52], [210, 100, 115], [250, 170, 168]),
      color("Cream", [146, 98, 56], [214, 184, 134], [255, 236, 196]),
      color("Red", [70, 0, 12], [180, 8, 34], [240, 46, 66]),
      color("Lilac", [70, 40, 100], [150, 108, 190], [218, 188, 246]),
      color("Blue", [12, 26, 90], [40, 84, 200], [140, 186, 255]),
    ],
  },
  {
    id: "tulip", name: "Tulip",
    meaning: "A declaration of love",
    rings: [
      ring(3, 0.86, 0.34, [20, 2, -22], [42, 20, -4], { shape: "cup", cup: 0.6 }),
      ring(3, 0.92, 0.36, [24, 4, -18], [52, 30, 12], { shape: "cup", offset: 60, cup: 0.6 }),
    ],
    centre: "tuft",
    colors: [
      color("Scarlet", [255, 204, 60], [224, 30, 40], [255, 90, 80]),
      color("Sunshine", [190, 190, 40], [255, 204, 24], [255, 238, 110]),
      color("Violet", [230, 220, 250], [128, 56, 176], [190, 120, 228]),
      color("Flamingo", [255, 244, 224], [246, 96, 140], [255, 184, 200]),
    ],
  },
  {
    id: "daisy", name: "Daisy",
    meaning: "Innocence and joy",
    rings: [
      ring(18, 0.82, 0.09, [20, 16, 10], [70, 88, 98], { shape: "strap", cup: 0.15, base: 0.15 }),
      ring(16, 0.74, 0.085, [16, 12, 6], [60, 78, 92], { shape: "strap", offset: 11, cup: 0.15, base: 0.14 }),
    ],
    centre: "disc", disc: 0.2,
    colors: [
      color("White", [235, 240, 210], [250, 250, 255], [255, 255, 255], { heart: [255, 196, 20] }),
      color("Pink", [255, 220, 235], [250, 130, 186], [255, 196, 222], { heart: [250, 190, 40] }),
      color("Purple", [170, 140, 230], [130, 90, 214], [190, 160, 250], { heart: [240, 180, 30] }),
    ],
  },
  {
    id: "sunflower", name: "Sunflower",
    meaning: "Warmth and loyalty",
    rings: [
      ring(17, 0.9, 0.14, [24, 16, 4], [66, 84, 100], { cup: 0.25, base: 0.3 }),
      ring(17, 0.78, 0.13, [20, 12, 0], [52, 70, 86], { offset: 10.6, cup: 0.25, base: 0.29 }),
    ],
    centre: "disc", disc: 0.4, scale: 0.78,
    colors: [
      color("Classic", [224, 120, 4], [255, 188, 8], [255, 224, 60], { heart: [112, 62, 24] }),
      color("Autumn", [120, 30, 6], [208, 74, 14], [255, 164, 30], { heart: [84, 46, 26] }),
      color("Lemon", [220, 190, 40], [255, 236, 90], [255, 250, 180], { heart: [96, 110, 30] }),
    ],
  },
  {
    id: "peony", name: "Peony",
    meaning: "Prosperity and romance",
    rings: [
      ring(9, 0.3, 0.14, [6, 4, -16], [14, 18, 4], { shape: "ruffle", shade: 0.8 }),
      ring(8, 0.46, 0.21, [10, 6, -22], [26, 30, 10], { shape: "ruffle", offset: 20, shade: 0.86, base: 0.08 }),
      ring(7, 0.66, 0.3, [20, 8, -14], [40, 50, 34], { shape: "round", offset: 45, base: 0.1 }),
      ring(7, 0.82, 0.36, [26, 10, -10], [58, 72, 68], { shape: "round", offset: 70, base: 0.1 }),
    ],
    centre: "none",
    colors: [
      color("Sorbet", [190, 40, 90], [246, 130, 170], [255, 214, 228]),
      color("Coral", [200, 50, 30], [255, 118, 92], [255, 196, 170]),
      color("Snow", [220, 200, 150], [250, 244, 236], [255, 255, 255]),
      color("Magenta", [90, 0, 60], [206, 20, 126], [250, 110, 190]),
    ],
  },
  {
    id: "lotus", name: "Lotus",
    meaning: "Calm and rebirth",
    rings: [
      ring(6, 0.6, 0.17, [6, -2, -18], [18, 26, 14], { cup: 0.55 }),
      ring(8, 0.78, 0.21, [14, 2, -16], [34, 48, 34], { offset: 22, cup: 0.55, base: 0.09 }),
      ring(9, 0.92, 0.24, [24, 8, -14], [62, 76, 64], { offset: 5, cup: 0.5, base: 0.12 }),
    ],
    centre: "tuft",
    colors: [
      color("Sacred", [255, 240, 225], [248, 150, 186], [226, 60, 128]),
      color("Moon", [255, 236, 170], [250, 250, 242], [214, 232, 255]),
      color("Azure", [240, 244, 255], [96, 140, 240], [60, 70, 196]),
    ],
  },
  {
    id: "cherry", name: "Cherry blossom",
    meaning: "The beauty of the moment",
    rings: [ring(5, 0.82, 0.38, [24, 16, 4], [56, 72, 66], { shape: "notch", cup: 0.3 })],
    centre: "tuft", cluster: { kind: "sprig", count: 7, size: 0.46 },
    colors: [
      color("Sakura", [196, 50, 100], [255, 190, 212], [255, 232, 240]),
      color("Plum", [120, 10, 50], [236, 74, 128], [255, 150, 186]),
      color("White", [230, 130, 150], [252, 244, 246], [255, 255, 255]),
    ],
  },
  {
    id: "poppy", name: "Poppy",
    meaning: "Remembrance",
    rings: [
      ring(2, 0.82, 0.52, [22, 8, -12], [48, 70, 66], { shape: "round", cup: 0.3 }),
      ring(2, 0.76, 0.5, [18, 4, -16], [40, 60, 54], { shape: "round", offset: 90, cup: 0.3 }),
    ],
    centre: "disc", disc: 0.16,
    colors: [
      color("Field red", [36, 6, 12], [226, 34, 20], [255, 96, 48], { heart: [56, 52, 84] }),
      color("California", [200, 80, 0], [255, 134, 8], [255, 196, 40], { heart: [180, 110, 20] }),
      color("Himalayan", [60, 50, 150], [50, 140, 240], [130, 208, 255], { heart: [240, 200, 40] }),
    ],
  },
  {
    id: "orchid", name: "Orchid",
    meaning: "Elegance and strength",
    rings: [
      ring(3, 0.86, 0.2, [30, 20, 6], [60, 82, 92], { cup: 0.3 }),
      ring(2, 0.78, 0.4, [26, 14, 0], [62, 80, 84], { shape: "round", offset: 58, cup: 0.25 }),
      ring(1, 0.46, 0.22, [10, 6, -10], [24, 48, 20], { shape: "ruffle", offset: 180, cup: 0.7, lift: 0.06, tone: "lip" }),
    ],
    centre: "tuft", spots: 0.35,
    colors: [
      color("Phalaenopsis", [255, 236, 244], [222, 80, 172], [250, 176, 224], { spot: [120, 0, 80], lip: [190, 10, 110] }),
      color("Ivory", [200, 220, 120], [250, 248, 236], [255, 255, 255], { spot: [190, 150, 60], lip: [250, 176, 20] }),
      color("Jade", [230, 250, 180], [160, 214, 80], [214, 244, 130], { spot: [110, 40, 30], lip: [170, 30, 70] }),
    ],
  },
  {
    id: "dahlia", name: "Dahlia",
    meaning: "Dignity and creativity",
    rings: layered(5, 15, 0.84, 0.11, 26, 14, 88, "point"),
    centre: "none",
    colors: [
      color("Burgundy", [50, 0, 20], [150, 10, 62], [224, 60, 110]),
      color("Peach", [230, 110, 40], [255, 166, 112], [255, 222, 190]),
      color("Fire", [255, 210, 40], [250, 90, 20], [214, 16, 30]),
      color("Orchid", [90, 20, 120], [190, 90, 220], [240, 190, 255]),
    ],
  },
  {
    id: "mum", name: "Chrysanthemum",
    meaning: "Friendship and long life",
    rings: layered(6, 18, 0.74, 0.065, 8, 6, 96, "strap"),
    centre: "none",
    colors: [
      color("Gold", [206, 130, 0], [255, 196, 16], [255, 238, 130]),
      color("Bronze", [110, 40, 6], [196, 96, 30], [246, 170, 90]),
      color("Frost", [170, 200, 110], [240, 246, 230], [255, 255, 255]),
      color("Rose", [120, 20, 70], [230, 100, 160], [255, 190, 220]),
    ],
  },
  {
    id: "carnation", name: "Carnation",
    meaning: "Devotion",
    rings: layered(4, 11, 0.64, 0.2, 14, 10, 72, "ruffle"),
    centre: "none",
    colors: [
      color("Pink", [190, 60, 110], [248, 120, 164], [255, 206, 222]),
      color("Crimson", [80, 0, 16], [196, 12, 42], [250, 80, 96]),
      color("Mint", [70, 130, 80], [176, 226, 160], [236, 255, 224]),
      color("White", [200, 190, 170], [244, 240, 236], [255, 255, 255]),
    ],
  },
  {
    id: "hibiscus", name: "Hibiscus",
    meaning: "Delicate beauty",
    rings: [ring(5, 1.02, 0.5, [20, 8, -8], [44, 70, 90], { shape: "round", cup: 0.3 })],
    centre: "column", scale: 0.85,
    colors: [
      color("Hawaiian", [110, 0, 30], [240, 40, 70], [255, 120, 130]),
      color("Sunset", [190, 10, 60], [255, 140, 30], [255, 226, 80]),
      color("Lavender", [110, 10, 80], [180, 130, 230], [224, 200, 255]),
    ],
  },
  {
    id: "anemone", name: "Anemone",
    meaning: "Anticipation",
    rings: [
      ring(5, 0.74, 0.34, [22, 10, -6], [58, 76, 80], { shape: "round", cup: 0.25, base: 0.1 }),
      ring(5, 0.66, 0.3, [18, 6, -10], [46, 62, 70], { shape: "round", offset: 36, cup: 0.25, base: 0.1 }),
    ],
    centre: "disc", disc: 0.19,
    colors: [
      color("Panda", [210, 214, 230], [248, 248, 255], [255, 255, 255], { heart: [44, 40, 70] }),
      color("Cobalt", [240, 240, 255], [70, 80, 220], [130, 150, 255], { heart: [40, 30, 70] }),
      color("Ruby", [250, 236, 236], [214, 24, 80], [250, 90, 130], { heart: [52, 24, 50] }),
    ],
  },
  {
    id: "daffodil", name: "Daffodil",
    meaning: "New beginnings",
    rings: [
      ring(3, 0.82, 0.3, [20, 8, -6], [56, 80, 90], { cup: 0.2 }),
      ring(3, 0.78, 0.28, [20, 8, -6], [52, 76, 86], { offset: 60, cup: 0.2 }),
      ring(8, 0.48, 0.12, [8, 0, -8], [26, 8, 30], { shape: "ruffle", cup: 0.1, base: 0.12, tone: "lip" }),
    ],
    centre: "tuft",
    colors: [
      color("Spring", [240, 200, 20], [255, 222, 30], [255, 246, 130], { lip: [255, 150, 6] }),
      color("Poet", [230, 230, 180], [250, 250, 244], [255, 255, 255], { lip: [255, 180, 10] }),
      color("Apricot", [240, 220, 160], [255, 238, 196], [255, 250, 230], { lip: [255, 120, 90] }),
    ],
  },
  {
    id: "lavender", name: "Lavender",
    meaning: "Serenity",
    rings: [ring(4, 0.8, 0.34, [16, 10, 0], [34, 52, 72], { shape: "round", cup: 0.4 })],
    centre: "none", cluster: { kind: "spike", count: 34, size: 0.2 },
    colors: [
      color("Provence", [70, 40, 130], [140, 108, 226], [200, 178, 255]),
      color("Delphinium", [20, 40, 120], [60, 116, 240], [160, 204, 255]),
      color("Snapdragon", [190, 30, 80], [255, 110, 150], [255, 206, 160]),
    ],
  },
  {
    id: "hydrangea", name: "Hydrangea",
    meaning: "Gratitude",
    rings: [ring(4, 0.9, 0.46, [34, 26, 18], [72, 86, 84], { shape: "round", cup: 0.25 })],
    centre: "none", cluster: { kind: "ball", count: 30, size: 0.27 },
    colors: [
      color("Sky", [236, 240, 255], [110, 156, 246], [176, 210, 255]),
      color("Candy", [250, 240, 244], [246, 124, 190], [255, 190, 226]),
      color("Amethyst", [220, 210, 250], [140, 100, 220], [196, 170, 252]),
      color("Lime", [240, 250, 220], [186, 222, 110], [226, 246, 170]),
    ],
  },
];

export const SPECIES_BY_ID = new Map(SPECIES.map((s, i) => [s.id, { ...s, index: i }]));

export const CURVE_STEPS = 40;
const KNOTS = [0, 0.5, 1];

function halfWidth(shape, s) {
  if (shape === "strap") return Math.pow(Math.max(Math.sin(Math.PI * (0.06 + 0.93 * s)), 0), 0.45);
  if (shape === "round" || shape === "notch" || shape === "ruffle")
    return Math.pow(Math.sin((Math.PI / 2) * Math.min(1, 0.1 + 1.15 * s)), 1.3) * (1 - 0.55 * smoothstep(0.78, 1, s));
  if (shape === "cup") return Math.pow(Math.sin(Math.PI * (0.08 + 0.88 * s)), 0.65);
  return Math.pow(Math.max(Math.sin(Math.PI * Math.pow(0.07 + 0.93 * s, 0.95)), 0), 0.8);
}

// How far the tip is pulled back across the width of a petal.
function tipTrim(shape, v) {
  if (shape === "round") return 0.2 * Math.pow(Math.abs(v), 2.6);
  if (shape === "notch") return 0.2 * Math.pow(Math.abs(v), 2.6) + 0.2 * Math.exp(-Math.pow(v / 0.22, 2));
  if (shape === "ruffle") return 0.1 * v * v + 0.07 * Math.abs(Math.sin(v * 11));
  return 0;
}

// A template is one species and colour as triangle meshes; every copy shares it.
const cache = new Map();

export function getTemplate(speciesId, colorIndex, detailed) {
  const key = `${speciesId}/${colorIndex}/${detailed}`;
  let tpl = cache.get(key);
  if (!tpl) {
    tpl = buildTemplate(SPECIES_BY_ID.get(speciesId), colorIndex, detailed);
    cache.set(key, tpl);
  }
  return tpl;
}

// Petal vertex: ring, s, cosPhi, sinPhi, across, lift, tiltV, tiltS, r, g, b, v
function buildTemplate(species, colorIndex, detailed) {
  const rng = makeRng(11 + species.index * 7);
  const col = species.colors[colorIndex] || species.colors[0];
  const data = [];
  const index = [];
  const ns = detailed ? 24 : 9;
  const nv = detailed ? 17 : 7;

  species.rings.forEach((rg, ri) => {
    for (let k = 0; k < rg.n; k++) {
      const phi = (TAU * k) / rg.n + rad(rg.offset + rng.uniform(-4, 4));
      const spots = [];
      if (species.spots && col.spot) {
        for (let f = 0; f < 22; f++) spots.push([0.16 + 0.45 * rng.random(), rng.uniform(-0.7, 0.7)]);
      }
      const first = data.length / 12;
      for (let i = 0; i < ns; i++) {
        for (let j = 0; j < nv; j++) {
          const v = -1 + (2 * j) / (nv - 1);
          const s = (i / (ns - 1)) * (1 - tipTrim(rg.shape, v));
          const w = halfWidth(rg.shape, s);
          const lift = rg.lift + rg.cup * rg.width * v * v * w - 0.02 * Math.exp(-Math.pow(v / 0.18, 2)) * w;

          let c;
          if (rg.tone === "lip") c = mix3(col.base, col.lip, smoothstep(0.05, 0.6, s));
          else {
            c = mix3(col.base, col.body, smoothstep(0.08, 0.5, s));
            c = mix3(c, col.tip, clamp(smoothstep(0.55, 1, s) + 0.55 * smoothstep(0.6, 1, Math.abs(v)), 0, 1));
          }
          for (const [fs, fv] of spots) {
            const ds = (s - fs) * rg.len;
            const dv = (v - fv) * rg.width;
            const near = Math.exp(-(ds * ds + dv * dv) / 0.0005);
            c = mix3(c, col.spot, Math.min(1, near * (species.spots + 0.5)));
          }
          const shade = rg.shade * (0.62 + 0.38 * smoothstep(0, 0.3, s));
          data.push(
            ri, s, Math.cos(phi), Math.sin(phi), v * w * rg.width, lift, -0.8 * v, 0.1 * Math.sin(v * 9),
            (c[0] * shade) / 255, (c[1] * shade) / 255, (c[2] * shade) / 255, v
          );
          if (i < ns - 1 && j < nv - 1) {
            const a = first + i * nv + j;
            index.push(a, a + 1, a + nv, a + 1, a + nv + 1, a + nv);
          }
        }
      }
    }
  });

  return {
    species,
    petals: { data: new Float32Array(data), index: new Uint32Array(index) },
    centre: buildCentre(species, col, rng, detailed),
  };
}

function buildCentre(species, col, rng, detailed) {
  const mesh = new MeshBuilder();
  if (species.centre === "disc") {
    const R = species.disc;
    const dome = (q) => 0.05 + R * 0.5 * Math.sqrt(Math.max(0, 1 - q * q * 0.85));
    mesh.sphere([0, 0.05, 0], [R, R * 0.5, R], col.heart.map((c) => c * 0.6), 18);
    const n = detailed ? 110 : 28;
    for (let i = 0; i < n; i++) {
      const q = Math.sqrt((i + 0.5) / n) * 0.96;
      const a = GOLDEN * i;
      const tone = (0.8 + 0.5 * ((i * 0.618) % 1)) * (q > 0.72 ? 1.35 : 1);
      const size = R * (detailed ? 0.085 : 0.16);
      mesh.sphere(
        [R * q * Math.cos(a), dome(q), R * q * Math.sin(a)],
        [size, size, size],
        col.heart.map((c) => Math.min(255, c * tone)),
        5
      );
    }
  } else if (species.centre === "stamens" || species.centre === "column") {
    const lily = species.centre === "stamens";
    const count = lily ? 7 : 1;
    for (let k = 0; k < count; k++) {
      const ang = (TAU * (k + 0.5)) / 6;
      const out = [Math.cos(ang), 0, Math.sin(ang)];
      const main = k === count - 1;
      const reach = main ? 0.95 : 0.72;
      const spread = !lily ? 0.1 : main ? 0.14 : 0.46;
      const path = bezier3(
        [
          [0, 0.05, 0],
          [out[0] * 0.17 * spread, reach * 0.4, out[2] * 0.17 * spread],
          [out[0] * 0.38 * spread, reach * 0.8, out[2] * 0.38 * spread],
          [out[0] * spread, reach, out[2] * spread],
        ],
        14
      );
      mesh.tube(path, [0.022, 0.012], lily ? [214, 222, 150] : col.tip);
      const tip = path[path.length - 1];
      if (lily) {
        mesh.sphere(tip, main ? [0.05, 0.035, 0.05] : [0.03, 0.035, 0.09], main ? [150, 70, 110] : [172, 66, 18], 8);
      } else {
        for (let i = 0; i < 40; i++) {
          const d = norm3([rng.normal(), rng.normal(), rng.normal()]);
          mesh.sphere(
            [tip[0] + d[0] * 0.075, tip[1] + d[1] * 0.075 - 0.08 * rng.random(), tip[2] + d[2] * 0.075],
            [0.028, 0.028, 0.028], [255, 206, 46], 5
          );
        }
      }
    }
  } else if (species.centre === "tuft") {
    const n = detailed ? 20 : 7;
    for (let k = 0; k < n; k++) {
      const a = GOLDEN * k;
      const q = Math.sqrt((k + 0.5) / n);
      const tip = [0.2 * q * Math.cos(a), 0.3 - 0.06 * q, 0.2 * q * Math.sin(a)];
      if (detailed) mesh.tube([[0, 0.03, 0], tip], [0.01], [236, 224, 150]);
      const size = detailed ? 0.035 : 0.06;
      mesh.sphere(tip, [size, size, size], [255, 200, 30], 6);
    }
  }
  return mesh.build();
}

// Integrate each ring's bend angle into a (radius, height) curve for one bloom amount.
// Writes (sin, cos, radius, height) texels, one row of CURVE_STEPS + 1 per ring.
export function computeCurves(species, bloom, out, offset) {
  const stride = CURVE_STEPS + 1;
  species.rings.forEach((rg, ri) => {
    let radius = rg.base;
    let height = 0;
    for (let i = 0; i <= CURVE_STEPS; i++) {
      const s = i / CURVE_STEPS;
      const closed = interp1(s, KNOTS, rg.closed);
      const theta = rad(closed + (interp1(s, KNOTS, rg.open) - closed) * bloom);
      const sn = Math.sin(theta);
      const cs = Math.cos(theta);
      radius += (sn * rg.len) / CURVE_STEPS;
      height += (cs * rg.len) / CURVE_STEPS;
      out.set([sn, cs, Math.max(radius, 0.01), height], offset + (ri * stride + i) * 4);
    }
  });
}

// Small top-down illustration used by the picker.
export function drawThumbnail(canvas, species, colorIndex) {
  const col = species.colors[colorIndex] || species.colors[0];
  const size = canvas.width;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, size, size);
  g.save();
  g.translate(size / 2, size / 2);
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

  const bloom = (x, y, radius) => {
    const longest = Math.max(...species.rings.map((r) => r.len + r.base));
    for (let ri = species.rings.length - 1; ri >= 0; ri--) {
      // draw the widest-opening ring first so inner petals sit on top
      const order = [...species.rings].sort((a, b) => a.open[1] - b.open[1]);
      const rg = order[ri];
      const len = (radius * (rg.len + rg.base)) / longest;
      const width = (radius * rg.width) / longest;
      for (let k = 0; k < rg.n; k++) {
        g.save();
        g.translate(x, y);
        g.rotate((TAU * k) / rg.n + rad(rg.offset));
        const grad = g.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, rgb(col.base));
        grad.addColorStop(0.45, rgb(rg.tone === "lip" ? col.lip : col.body));
        grad.addColorStop(1, rgb(rg.tone === "lip" ? col.lip : col.tip));
        g.fillStyle = grad;
        g.strokeStyle = "rgba(0,0,0,0.3)";
        g.beginPath();
        const side = [];
        for (let i = 0; i <= 14; i++) side.push([i / 14, halfWidth(rg.shape, i / 14) * width]);
        g.moveTo(0, 0);
        for (const [s, w] of side) g.lineTo(s * len, w);
        g.lineTo(len * (rg.shape === "notch" ? 0.82 : 1), 0);
        for (const [s, w] of side.reverse()) g.lineTo(s * len, -w);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
    }
    if (species.centre !== "none") {
      const r = radius * (species.disc ? species.disc / longest + 0.06 : 0.13);
      g.fillStyle = rgb(col.heart || [250, 200, 50]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  };

  const R = size * 0.46;
  const cluster = species.cluster;
  if (cluster?.kind === "spike") {
    for (let i = 0; i < 9; i++) bloom((i % 2 ? 1 : -1) * R * 0.2 * (i / 9), -R * 0.8 + i * R * 0.2, R * (0.16 + i * 0.016));
  } else if (cluster) {
    for (let i = 0; i < 9; i++) {
      const q = Math.sqrt(i / 9) * R * 0.68;
      bloom(q * Math.cos(GOLDEN * i), q * Math.sin(GOLDEN * i), R * 0.38);
    }
  } else bloom(0, 0, R);
  g.restore();
}
