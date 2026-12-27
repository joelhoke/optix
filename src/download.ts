import player from "virtual:optix-player";
import type { Project } from "./model";
import { textArt } from "./engine/art";

export function filename(title: string) {
  return (
    title
      .trim()
      .replace(/[^\p{L}\p{N}._-]+/gu, "-")
      .replace(/^[-.]+|-+$/g, "") || "Optix"
  );
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function projectFile(p: Project) {
  download(
    new Blob([JSON.stringify(p)], { type: "application/json" }),
    filename(p.title) + ".optix",
  );
}
export function webPage(p: Project) {
  // Export only visible masks, with no original image data or editable text.
  const visible = p.layers.filter((l) => l.visible);
  const masks = visible.map((l) =>
    l.kind === "type"
      ? textArt(l).toDataURL()
      : l.kind === "upload"
        ? l.asset!.mask
        : "",
  );
  const layers = visible.map((l) => ({ ...l, asset: null, text: "" }));
  const scene = JSON.stringify({
    project: { ...p, layers, selected: 0 },
    masks,
  }).replaceAll("<", "\\u003c");
  const title = p.title
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#121315;color:#fff;font:14px system-ui}
main{position:relative;width:min(100vw,100vh * var(--ratio));aspect-ratio:var(--ratio)}
canvas{display:block;width:100%;height:100%;cursor:pointer;outline-offset:-4px;touch-action:pan-y pinch-zoom;user-select:none}
span{position:absolute;bottom:4%;left:4%;border:1px solid #fff5;border-radius:40px;background:#101114b8;padding:9px 17px;pointer-events:none;font-weight:600}
output{position:absolute;top:45%;text-align:center;left:8%;right:8%;pointer-events:none}
</style></head><body><main><canvas role="button" tabindex="0" aria-label="Play animation" aria-description="Move the pointer or drag to stir the grain. Click or press Space to toggle playback."></canvas><span hidden aria-hidden="true">▶ &nbsp;Play</span><output></output></main>
<script type="application/json" id="scene">${scene}</script>
<script>${player.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}
export function embed(p: Project) {
  return `<iframe title="Optix" src="${filename(p.title)}.html" style="display:block;width:100%;aspect-ratio:${p.ratio.replace(":", " / ")};border:0"></iframe>`;
}
