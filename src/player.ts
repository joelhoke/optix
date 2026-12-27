import { Playback } from "./engine/playback";
import { loadImage } from "./engine/art";
import { ratio, type Project } from "./model";

async function start() {
  const { project, masks }: { project: Project; masks: string[] } = JSON.parse(
    document.querySelector("#scene")!.textContent!,
  );
  const canvas = document.querySelector("canvas")!;
  const icon = document.querySelector("span")!;
  const viewport = document.querySelector("main")!;
  viewport.style.setProperty("--ratio", String(ratio(project)));
  const playback = new Playback(
    canvas,
    project,
    await Promise.all(masks.map((mask) => (mask ? loadImage(mask) : null))),
  );
  function play(on: boolean) {
    playback.play(on);
    icon.hidden = on;
    canvas.setAttribute(
      "aria-label",
      on ? "Pause animation" : "Play animation",
    );
  }
  playback.onClick = () => play(!playback.running);
  playback.onError = (message) => {
    document.querySelector("output")!.textContent = message;
  };
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) playback.onClick();
    }
  });
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change", (e) => {
    if (e.matches) play(false);
  });
  play(!preference.matches);
}
start().catch((e) => {
  document.querySelector("output")!.textContent = e.message;
});
