import { flight, swim } from "./creatures";
import { dog, horse } from "./gaits";
import { MAX_ART, type Project, type Kind, type Layer } from "../model";

export const families = {
  Sans: "Arial, Helvetica, sans-serif",
  Serif: "Georgia, serif",
  Mono: '"Courier New", monospace',
  Rounded: 'ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif',
};
export function bitmap(w = 1, h = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => {
      if (el.naturalWidth && el.naturalHeight) resolve(el);
      else reject(Error("Artwork has no dimensions."));
    };
    el.onerror = () =>
      reject(
        Error(
          "Cannot read that image. Try a transparent PNG or a self-contained SVG.",
        ),
      );
    el.src = src;
  });
}
export async function importArt(file: File) {
  if (!/\.(svg|png)$/i.test(file.name) || file.size > MAX_ART)
    throw Error("Choose an SVG or transparent PNG up to 8 MB.");
  const mime = /\.svg$/i.test(file.name) ? "image/svg+xml" : "image/png";
  const data = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(Error("Could not open this file."));
    r.readAsDataURL(new Blob([file], { type: mime }));
  });
  // Decode as an image only. SVG markup never enters the document.
  const image = await loadImage(data);
  const s = 1536 / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = bitmap(
    Math.max(1, Math.round(image.naturalWidth * s)),
    Math.max(1, Math.round(image.naturalHeight * s)),
  );
  const c = canvas.getContext("2d")!;
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  const px = c.getImageData(0, 0, canvas.width, canvas.height);
  let top = canvas.height,
    bottom = -1,
    left = canvas.width,
    right = -1,
    count = 0;
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const i = (x + y * canvas.width) * 4;
      const opaque = px.data[i + 3] >= 96;
      px.data[i] = px.data[i + 1] = px.data[i + 2] = 255;
      px.data[i + 3] = opaque ? 255 : 0;
      if (!opaque) continue;
      count++;
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  if (!count)
    throw Error(
      "No visible shape found. Use solid artwork on a transparent background.",
    );
  if (count === canvas.width * canvas.height)
    throw Error(
      "This image fills its whole frame. Remove the background to reveal the silhouette.",
    );
  c.putImageData(px, 0, 0);
  const crop = bitmap(right - left + 1, bottom - top + 1);
  crop.getContext("2d")!.drawImage(canvas, -left, -top);
  return {
    name: file.name.slice(0, 255),
    mask: crop.toDataURL("image/png"),
    data,
  };
}
export function textArt(p: Layer) {
  const canvas = bitmap(),
    ctx = canvas.getContext("2d")!;
  const font = "900 256px " + families[p.font];
  ctx.font = font;
  // Use the same baseline advance even for blank lines, accents and descenders.
  const lines = p.text.replace(/\r\n?/g, "\n").split("\n");
  const reference = ctx.measureText("Mg");
  const step = 256 * p.spacing;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  const rows = lines.map((line, i) => {
    const m = ctx.measureText(line);
    const x =
      p.align === "left" ? 0 : p.align === "right" ? -m.width : -m.width / 2;
    const y = i * step;
    const ink = line.trim().length > 0;
    if (ink) {
      left = Math.min(left, x - m.actualBoundingBoxLeft);
      right = Math.max(right, x + m.actualBoundingBoxRight);
    }
    top = Math.min(top, y - (ink ? m : reference).actualBoundingBoxAscent);
    bottom = Math.max(
      bottom,
      y + (ink ? m : reference).actualBoundingBoxDescent,
    );
    return { line, x, y };
  });
  if (!Number.isFinite(left)) return bitmap(256, 128);
  const w = Math.max(1, right - left),
    h = Math.max(1, bottom - top);
  const s = 1536 / Math.max(w, h);
  canvas.width = Math.ceil(w * s) + 4;
  canvas.height = Math.ceil(h * s) + 4;
  ctx.setTransform(s, 0, 0, s, 2 - left * s, 2 - top * s);
  ctx.font = font;
  ctx.fillStyle = "#fff";
  for (const row of rows) if (row.line) ctx.fillText(row.line, row.x, row.y);
  return canvas;
}

export type Mask = HTMLImageElement | HTMLCanvasElement | null;
export type Art = Mask[];
// Only rebuild masks whose content changed. Position, motion and color edits
// share the same bitmap, even if a layer moves in the stack.
export class ArtCache {
  private entries = new Map<string, Promise<Mask>>();
  prepare(p: Project): Promise<Art> {
    const next = new Map<string, Promise<Mask>>();
    const masks = p.layers.map((l) => {
      if (!l.visible || (l.kind !== "type" && l.kind !== "upload")) return null;
      const key =
        l.kind === "type"
          ? JSON.stringify([l.text, l.font, l.align, l.spacing])
          : l.asset!.mask;
      const result =
        next.get(key) ??
        this.entries.get(key) ??
        (l.kind === "type"
          ? Promise.resolve(textArt(l))
          : loadImage(l.asset!.mask));
      next.set(key, result);
      return result;
    });
    this.entries = next;
    return Promise.all(masks);
  }
}
export const artworkFor = (p: Project) => new ArtCache().prepare(p);

const proportions: Partial<Record<Kind, number>> = {
  flight: 1.32,
  swim: 1.76,
  dog: 1.82,
  horse: 1.36,
  ripple: 1.55,
};
export function aspectOf(kind: Kind) {
  return proportions[kind] ?? 1;
}
export const animated = (k: Kind) =>
  ["sphere", "ripple", "bloom", "flight", "swim", "dog", "horse"].includes(k);
const pi = Math.PI,
  tau = 2 * pi;
// Draw a binary motion region in local coordinates. Color never comes from this surface.
export function drawArt(
  ctx: CanvasRenderingContext2D,
  kind: Kind,
  a: number,
  beats = 4,
) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(width / 1000, 0, 0, height / 1000, 0, 0);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.save();
  if (kind === "sphere") {
    ctx.translate(500, 500);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.arc(0, 0, 466, 0, tau);
    ctx.lineWidth = 46;
    ctx.stroke();
    // Alternating spherical gores move across the visible hemisphere.
    for (let i = -4; i < 4; i++) {
      const angle = ((i + ((a % tau) / tau) * 2) * pi) / 3;
      const l = Math.max(-pi / 2, angle),
        r = Math.min(pi / 2, angle + pi / 6);
      if (l >= r) continue;
      ctx.beginPath();
      for (const side of [0, 1]) {
        for (let j = 0; j <= 60; j++) {
          const phi = ((side ? 30 - j : j - 30) * pi) / 60;
          ctx.lineTo(
            456 * Math.cos(phi) * Math.sin(side ? r : l),
            456 * Math.sin(phi),
          );
        }
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "vortex") {
    ctx.translate(500, 500);
    ctx.lineWidth = 50;
    for (let i = 0; i < 5; i++) {
      ctx.rotate(tau / 5);
      ctx.beginPath();
      for (let j = 0; j <= 80; j++) {
        const t = j / 80,
          r = 62 + t * 399,
          phi = Math.sqrt(t) * 3.4;
        ctx.lineTo(r * Math.cos(phi), r * Math.sin(phi));
      }
      ctx.stroke();
    }
  } else if (kind === "ripple") {
    ctx.lineWidth = 77;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let x = 43; x <= 957; x += 2) {
        const u = x / 1000;
        const y =
          187 +
          i * 155 +
          Math.sin(u * tau - a + i * 0.42) * 121 +
          Math.cos(u * 3 * pi - a * 2) * 24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (kind === "bloom") {
    ctx.translate(500, 500);
    for (let n = 0; n < 8; n++) {
      ctx.rotate(pi / 4);
      const sway = 40 * Math.sin(a + (n * pi) / 2);
      ctx.beginPath();
      ctx.moveTo(-22, 60);
      ctx.bezierCurveTo(-300, 365 + sway, 115, 690 + sway, 24, 62);
      ctx.quadraticCurveTo(0, 28, -22, 60);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 45, 0, tau);
    ctx.fill();
  } else if (kind === "flight" || kind === "swim") {
    ctx.translate(0, 500);
    ctx.scale(1, aspectOf(kind));
    if (kind === "flight") flight(ctx, a, beats);
    else swim(ctx, a, beats);
  } else if (kind === "dog" || kind === "horse") {
    ctx.scale(1, aspectOf(kind));
    if (kind === "dog") dog(ctx, a, beats);
    else horse(ctx, a, beats);
  } else if (kind === "spark") {
    ctx.translate(500, 500);
    ctx.beginPath();
    for (let j = 0; j < 8; j++) {
      ctx.moveTo(0, -481);
      ctx.bezierCurveTo(41, -173, 64, -131, 340, -340);
      ctx.lineTo(0, 0);
      ctx.lineTo(0, -481);
      ctx.rotate(pi / 4);
    }
    ctx.fill();
  }
  ctx.restore();
}
