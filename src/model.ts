import {
  gradientShapes,
  palettes,
  type Palette,
  type Swatch,
} from "./gradients.ts";
export { palette, palettes, type Palette, type Swatch } from "./gradients.ts";
export const kinds = [
  "sphere",
  "vortex",
  "ripple",
  "bloom",
  "flight",
  "swim",
  "dog",
  "horse",
  "spark",
  "type",
  "upload",
] as const;
export type Kind = (typeof kinds)[number];
export const collection: Record<Kind, { title: string; group: string }> = {
  sphere: { title: "Sphere", group: "Geometric" },
  vortex: { title: "Vortex", group: "Geometric" },
  ripple: { title: "Ripple", group: "Organic" },
  bloom: { title: "Bloom", group: "Organic" },
  flight: { title: "Flight", group: "Figurative" },
  swim: { title: "Swim", group: "Figurative" },
  dog: { title: "Dog", group: "Figurative" },
  horse: { title: "Horse", group: "Figurative" },
  spark: { title: "Spark", group: "Graphic" },
  type: { title: "Text", group: "Graphic" },
  upload: { title: "Import", group: "Artwork" },
};
export const directions = [
  "Right",
  "Down right",
  "Down",
  "Down left",
  "Left",
  "Up left",
  "Up",
  "Up right",
];
export const ratios = ["4:3", "1:1", "16:9", "9:16", "3:2", "4:5"] as const;
export const motions = ["Fixed", "Drift", "Rotate", "Pulse"] as const;
export const fonts = ["Sans", "Serif", "Mono", "Rounded"] as const;
export type Asset = { name: string; data: string; mask: string };
export const alignments = ["left", "center", "right"] as const;
export type Layer = {
  kind: Kind;
  text: string;
  font: (typeof fonts)[number];
  align: (typeof alignments)[number];
  spacing: number;
  asset: Asset | null;
  visible: boolean;
  inside: number;
  insideDir: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  motion: (typeof motions)[number];
  amount: number;
  cycles: number;
  beats: number;
  reverse: boolean;
  animate: boolean;
};

export type Project = {
  version: 2;
  title: string;
  layers: Layer[];
  selected: number;
  outside: number;
  outsideDir: number;
  ratio: (typeof ratios)[number];
  duration: number;
  seed: number;
  palette: Palette;
  scatter: number;
  grain: number;
  contrast: number;
  interaction: number;
};
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(x, max));
export const ratio = (p: Project) => {
  const [x, y] = p.ratio.split(":").map(Number);
  return x / y;
};
export function frameSize(p: Project, long: number) {
  const r = ratio(p);
  return {
    width: Math.round((long * Math.min(r, 1)) / 2) * 2,
    height: Math.round((long * Math.min(1 / r, 1)) / 2) * 2,
  };
}

export function preset(kind: Kind): Layer {
  const movement: Record<Kind, (typeof motions)[number]> = {
    sphere: "Fixed",
    vortex: "Rotate",
    ripple: "Fixed",
    bloom: "Rotate",
    flight: "Drift",
    swim: "Drift",
    dog: "Fixed",
    horse: "Fixed",
    spark: "Pulse",
    type: "Fixed",
    upload: "Fixed",
  };

  return {
    text: "OPTIX",
    font: "Sans",
    asset: null,
    align: "center",
    spacing: 1,
    visible: true,
    kind,
    x: 0,
    y: 0,
    scale:
      kind === "type" || kind === "dog" || kind === "horse"
        ? 0.86
        : kind === "flight" || kind === "swim"
          ? 0.79
          : 0.76,
    rotation: 0,
    motion: movement[kind],
    amount: kind === "bloom" ? 15 : 24,
    cycles: 1,
    beats: kind === "dog" ? 6 : kind === "horse" ? 5 : 4,
    reverse: false,
    animate: true,
    inside: 1,

    insideDir: 0,
  };
}
export function layerName(l: Layer) {
  if (l.kind === "type") return l.text.replace(/\s+/g, " ").trim() || "Text";
  if (l.kind === "upload" && l.asset) return l.asset.name;
  return collection[l.kind].title;
}
export function newProject(kind: Kind = "sphere"): Project {
  return {
    version: 2,
    title: "Untitled study",
    layers: [preset(kind)],
    selected: 0,
    ratio: "4:3",
    duration: 6,
    seed: 1481,
    palette: structuredClone(palettes[0]),
    scatter: 15,
    grain: 2.7,
    contrast: 64,
    interaction: 65,

    outside: 1,
    outsideDir: 4,
  };
}
// Index zero is the front of the composition.
export function insertLayers(p: Project, items: Layer[]) {
  const positions = [
    [0, 0.26],
    [0, -0.26],
    [0.25, 0],
    [-0.25, 0],
    [0.24, 0.24],
    [-0.24, -0.24],
    [0.24, -0.24],
    [-0.24, 0.24],
    [0, 0],
  ];
  const occupied = p.layers.filter((l) => l.visible).map((l) => [l.x, l.y]);
  const added = items.map((l) => {
    const [x, y] =
      positions.find(([x, y]) =>
        occupied.every(([a, b]) => Math.hypot(x - a, y - b) > 0.16),
      ) ?? positions[occupied.length % positions.length];
    occupied.push([x, y]);
    return { ...l, x, y, scale: l.kind === "type" ? 0.45 : 0.38 };
  });
  return { layers: [...added, ...p.layers], selected: 0 };
}
export function duplicateLayer(p: Project) {
  const original = p.layers[p.selected];
  const shift = (x: number) => x + (x > 0.3 ? -0.07 : 0.07);
  const copy = {
    ...original,
    x: shift(original.x),
    y: shift(original.y),
    visible: true,
  };
  const layers = p.layers.slice();
  layers.splice(p.selected, 0, copy);
  return { layers, selected: p.selected };
}
export function moveLayer(p: Project, index: number) {
  const layers = p.layers.slice();
  const to = clamp(index, 0, layers.length - 1);
  layers.splice(to, 0, ...layers.splice(p.selected, 1));
  return { layers, selected: to };
}
export function removeLayer(p: Project) {
  if (p.layers.length === 1) return { layers: p.layers, selected: 0 };
  const layers = p.layers.filter((_, i) => i !== p.selected);
  return { layers, selected: Math.min(p.selected, layers.length - 1) };
}
export function phaseFor(p: Project, seconds: number) {
  return (((seconds % p.duration) + p.duration) % p.duration) / p.duration;
}
export function pose(p: Layer, phase: number) {
  const a = phase * Math.PI * 2 * p.cycles * (p.reverse ? -1 : 1);
  const span = p.amount / 100;
  return {
    phase,
    a,
    x: p.x + (p.motion === "Drift" ? Math.sin(a) * span * 0.47 : 0),
    y: p.y + (p.motion === "Drift" ? Math.sin(2 * a) * span * 0.13 : 0),
    scale: p.scale * (p.motion === "Pulse" ? 1 + span * 0.55 * Math.sin(a) : 1),
    angle: (p.rotation * Math.PI) / 180 + (p.motion === "Rotate" ? a : 0),
  };
}
export function sorted(stops: Swatch[]) {
  return [...stops].sort((a, b) => a.at - b.at);
}
export function cssGradient(p: Palette) {
  return (
    "linear-gradient(90deg, " +
    sorted(p.stops)
      .map((s) => s.hex + " " + s.at + "%")
      .join(",") +
    ")"
  );
}
export const MAX_ART = 8 * 1024 * 1024;
function bad(): never {
  throw Error("This file is not a valid Optix project.");
}
function between(v: unknown, from: number, to: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < from || v > to) bad();
  return v;
}
function choice<T>(arr: readonly T[], v: T): T {
  if (!arr.includes(v)) bad();
  return v;
}
function str(v: unknown, n: number) {
  if (typeof v !== "string" || v.length > n) bad();
  return v;
}
export function readPalette(value: unknown): Palette {
  const q = value as Palette;
  if (!q || !Array.isArray(q.stops) || q.stops.length < 2 || q.stops.length > 8)
    bad();
  const stops = q.stops.map((s) => {
    if (!s || !/^#[a-f0-9]{6}$/i.test(str(s.hex, 7))) bad();
    return {
      hex: s.hex,
      at: between(s.at, 0, 100),
      weight: between(s.weight, 0, 100),
    };
  });
  if (!stops.some((s) => s.weight > 0)) bad();
  const result: Palette = {
    stops,
    angle: between(q.angle, -180, 180),
    name: str(q.name, 60),
  };
  if (q.shape !== undefined) result.shape = choice(gradientShapes, q.shape);
  return result;
}

function integer(v: unknown, min: number, max: number) {
  const x = between(v, min, max);
  if (!Number.isInteger(x)) bad();
  return x;
}
function readLayer(input: unknown, legacy = false): Layer {
  const v = input as Layer;
  if (!v) bad();
  const p = preset(choice(kinds, v.kind));
  p.font = choice(fonts, v.font);
  p.motion = choice(motions, v.motion);
  p.animate = choice([true, false], v.animate);
  p.reverse = choice([true, false], v.reverse);
  p.text = str(v.text, 2000).replace(/\r\n?/g, "\n");
  if (!legacy) {
    p.align = choice(alignments, v.align);
    p.spacing = between(v.spacing, 0.7, 2);
    p.visible = choice([true, false], v.visible);
  }
  p.x = between(v.x, -1, 1);
  p.y = between(v.y, -1, 1);
  p.rotation = between(v.rotation, -180, 180);
  p.scale = between(v.scale, 0.05, 2);
  p.cycles = integer(v.cycles, 1, 5);
  if (v.beats !== undefined) p.beats = integer(v.beats, 1, 6);
  p.amount = between(v.amount, 0, 100);
  p.inside = integer(v.inside, 0, 5);
  p.insideDir = integer(v.insideDir, 0, 7);
  if (v.asset) {
    const mask = str(v.asset.mask, 12 * 1024 * 1024),
      data = str(v.asset.data, 12 * 1024 * 1024);
    if (
      !/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(mask) ||
      !/^data:image\/(png|svg\+xml);base64,[a-z0-9+/=]+$/i.test(data)
    )
      bad();
    p.asset = { mask, data, name: str(v.asset.name, 255) };
  }
  if (p.kind === "upload" && !p.asset) bad();
  return p;
}

export function readProject(input: unknown): Project {
  const v = input as Omit<Project, "version"> & { version: number };
  if (!v || (v.version !== 1 && v.version !== 2)) bad();
  const p = newProject();
  if (v.version === 1) {
    p.layers = [readLayer(v, true)];
  } else {
    if (!Array.isArray(v.layers) || !v.layers.length) bad();
    p.layers = v.layers.map((l) => readLayer(l));
    p.selected = integer(v.selected, 0, p.layers.length - 1);
  }
  p.title = str(v.title, 64);
  p.ratio = choice(ratios, v.ratio);
  p.palette = readPalette(v.palette);
  p.duration = integer(v.duration, 2, 30);
  p.contrast = between(v.contrast, 0, 100);
  p.scatter = between(v.scatter, 0, 100);
  p.grain = between(v.grain, 1, 12);
  p.seed = integer(v.seed, 0, 65535);
  if (v.interaction !== undefined)
    p.interaction = between(v.interaction, 0, 100);
  p.outside = integer(v.outside, 0, 5);
  p.outsideDir = integer(v.outsideDir, 0, 7);
  return p;
}
