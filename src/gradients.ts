export const gradientShapes = ["Wave", "Ribbon", "Halo", "Pools"] as const;
export type Swatch = { hex: string; at: number; weight: number };
export type Palette = {
  name: string;
  stops: Swatch[];
  angle: number;
  shape?: (typeof gradientShapes)[number];
};

export function palette(name: string, colors: string[], angle = 34): Palette {
  return {
    name,
    angle,
    stops: colors.map((hex, i) => ({
      hex,
      at: Math.round((i * 100) / (colors.length - 1)),
      weight: 1,
    })),
  };
}

export const classics = [
  palette("Afterglow", ["#23285c", "#8a9fbb", "#f0b598", "#e36944"]),
  palette("Tidal", ["#101a32", "#297d91", "#a5d6c5", "#e9e0a3"], 115),
  palette("Orchid", ["#291d4a", "#8d63ac", "#e597c5", "#f3dbc3"], 75),
  palette("Solar", ["#341739", "#c63c3a", "#f4a34d", "#f7e4b8"], 45),
  palette("Electric", ["#11124b", "#5358ec", "#95e4cb", "#eef2c1"], 15),
  palette("Graphite", ["#111315", "#50545a", "#a3a4a1", "#f0eee5"], 90),
];

// The width of a color band and its share of scattered grains are independent.
function gradient(
  name: string,
  shape: NonNullable<Palette["shape"]>,
  angle: number,
  stops: [hex: string, position: number, weight: number][],
): Palette {
  return {
    name,
    shape,
    angle,
    stops: stops.map(([hex, at, weight]) => ({ hex, at, weight })),
  };
}

export const palettes = [
  gradient("Halation", "Ribbon", 58, [
    ["#170e39", 0, 22],
    ["#4335cb", 24, 21],
    ["#b772e6", 44, 14],
    ["#ff5341", 63, 19],
    ["#ffad64", 85, 15],
    ["#fff4bb", 100, 9],
  ]),
  gradient("Glasshouse", "Pools", -22, [
    ["#09292e", 0, 23],
    ["#007c5a", 29, 27],
    ["#85bf40", 61, 21],
    ["#e1f753", 76, 11],
    ["#cff5ce", 100, 18],
  ]),
  gradient("Ultraviolet", "Halo", 128, [
    ["#201044", 0, 23],
    ["#722bb0", 36, 20],
    ["#fa60bc", 64, 24],
    ["#ffc8eb", 78, 13],
    ["#bdb5ff", 100, 20],
  ]),
  gradient("Vermilion", "Wave", -68, [
    ["#ffde99", 0, 15],
    ["#ff6a2c", 27, 29],
    ["#e11729", 56, 21],
    ["#681337", 81, 23],
    ["#271030", 100, 12],
  ]),
  gradient("Lagoon", "Ribbon", -32, [
    ["#101944", 0, 18],
    ["#1134c2", 22, 28],
    ["#0085dd", 58, 21],
    ["#13dab9", 81, 19],
    ["#d9ff93", 100, 14],
  ]),
  gradient("Porcelain", "Wave", 154, [
    ["#36423f", 0, 18],
    ["#95aea3", 24, 26],
    ["#f9e8cc", 57, 31],
    ["#ed9c83", 79, 13],
    ["#a34b38", 100, 12],
  ]),
  gradient("Solarize", "Halo", 29, [
    ["#ede6c7", 0, 23],
    ["#ffbe18", 27, 28],
    ["#fa592f", 53, 18],
    ["#8e2955", 66, 14],
    ["#211d52", 100, 17],
  ]),
  gradient("Silver", "Pools", 38, [
    ["#11151c", 0, 27],
    ["#535967", 37, 23],
    ["#ced1d4", 65, 24],
    ["#fff9e7", 85, 13],
    ["#85899a", 100, 13],
  ]),
];

// Rotate every swatch by the same angle in HSL, keeping its lightness and
// saturation. Work in six hue sectors so the RGB extrema stay unchanged.
function rotateHue(hex: string, degrees: number) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const high = Math.max(r, g, b),
    low = Math.min(r, g, b);
  const span = high - low;
  if (!span) return hex;
  const hue =
    high === r
      ? (g - b) / span
      : high === g
        ? 2 + (b - r) / span
        : 4 + (r - g) / span;
  const channel = (offset: number) => {
    const k = (hue + degrees / 60 + offset + 6) % 6;
    const t = Math.max(0, Math.min(1, Math.abs(k - 3) - 1));
    return Math.round(low + span * t)
      .toString(16)
      .padStart(2, "0");
  };
  return "#" + channel(0) + channel(4) + channel(2);
}

export function randomGradient(
  current: Palette,
  random = Math.random,
): Palette {
  const options = palettes.filter((p) => p.shape !== (current.shape ?? "Wave"));
  const base = options[Math.floor(random() * options.length)];
  const shift = (random() < 0.5 ? -1 : 1) * (8 + random() * 24);
  return {
    name: "Custom",
    shape: base.shape,
    angle: Math.floor(random() * 360) - 180,
    stops: base.stops.map(({ hex, at, weight }) => ({
      hex: rotateHue(hex, shift),
      at: at === 0 || at === 100 ? at : at + Math.round(random() * 8 - 4),
      weight,
    })),
  };
}
