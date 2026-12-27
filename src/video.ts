import {
  Output,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  WebMOutputFormat,
  canEncodeVideo,
  Quality,
} from "mediabunny";
import { frameSize, type Project } from "./model";
import { artworkFor, bitmap } from "./engine/art";
import { Renderer } from "./engine/renderer";
export type Format = "mp4" | "webm";
const codec = (format: Format) => (format === "mp4" ? "avc" : "vp9");
function mode(p: Project, side: number, frameRate: number) {
  const { width, height } = frameSize(p, side);
  // Fine noise needs considerably more bits than smooth gradients.
  const bitrate = Math.min(
    94_000_000,
    Math.ceil(width * height * frameRate * 1.25),
  );
  return { width, height, frameRate, quality: new Quality({ bitrate }) };
}
export async function support(p: Project, side: number, fps: number) {
  const options = mode(p, side, fps);
  const check = (format: Format) =>
    canEncodeVideo(codec(format), options).catch(() => false);
  const [mp4, webm] = await Promise.all([check("mp4"), check("webm")]);
  return { mp4, webm };
}
export async function encode(
  p: Project,
  format: Format,
  side: number,
  fps: number,
  signal: AbortSignal,
  onProgress: (n: number) => void,
) {
  const { width, height, quality } = mode(p, side, fps);
  const cancel = () => {
    if (signal.aborted) throw new DOMException("Export canceled", "AbortError");
  };
  const art = await artworkFor(p);
  cancel();
  const canvas = bitmap(width, height),
    engine = new Renderer(canvas);
  const target = new BufferTarget();
  const output = new Output({
    format:
      format === "mp4"
        ? new Mp4OutputFormat({ fastStart: "in-memory" })
        : new WebMOutputFormat(),
    target,
  });
  try {
    const source = new CanvasSource(canvas, {
      codec: codec(format),
      quality,
      keyFrameInterval: 2,
    });
    output.addVideoTrack(source, { frameRate: fps });
    await output.start();
    const count = p.duration * fps;
    for (let i = 0; i < count; i++) {
      cancel();
      if (canvas.getContext("webgl2")!.isContextLost())
        throw Error("Graphics memory ran out. Try a smaller frame size.");
      engine.render(p, i / fps, art);
      await source.add(i / fps, 1 / fps);
      onProgress((i + 1) / count);
      if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    cancel();
    source.close();
    await output.finalize();
    cancel();
    return new Blob([target.buffer!], {
      type: format === "mp4" ? "video/mp4" : "video/webm",
    });
  } catch (e) {
    if (output.state !== "canceled" && output.state !== "finalized")
      await output.cancel();
    throw e;
  } finally {
    engine.dispose();
    canvas
      .getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  }
}
