import { Renderer, type Art, type Wave } from "./renderer";
import type { Project } from "../model";

export class Playback {
  time = 0;
  running = false;
  guide = false;
  private waves: Wave[] = [];
  private frame = 0;
  private last = 0;
  private engine: Renderer;
  private observer: ResizeObserver;
  private listeners = new AbortController();
  private press: { x: number; y: number; id: number; dragged: boolean } | null =
    null;
  private previous?: { x: number; y: number; at: number };
  onTime = (_time: number) => {};
  onClick = () => this.play(!this.running);
  onError = (_msg: string) => {};
  constructor(
    private canvas: HTMLCanvasElement,
    private project: Project,
    private art: Art,
  ) {
    this.engine = new Renderer(canvas);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    const opts = { signal: this.listeners.signal };
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        this.onError(
          "Graphics paused. Waiting for the browser to restore WebGL.",
        );
      },
      opts,
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.engine = new Renderer(canvas);
        this.draw();
        this.onError("");
      },
      opts,
    );
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (this.guide || !e.isPrimary || e.button !== 0) return;
        this.press = {
          x: e.clientX,
          y: e.clientY,
          id: e.pointerId,
          dragged: false,
        };
        if (canvas.hasPointerCapture(e.pointerId) || e.isTrusted)
          canvas.setPointerCapture(e.pointerId);
      },
      opts,
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (!e.isPrimary || this.guide) return;
        const down = this.press;
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5)
          down.dragged = true;
        if (
          !this.running ||
          this.project.interaction === 0 ||
          (e.pointerType === "touch" && !down?.dragged)
        )
          return;
        const box = canvas.getBoundingClientRect(),
          size = Math.min(box.width, box.height);
        const x = (e.clientX - box.left - box.width / 2) / size,
          y = (e.clientY - box.top - box.height / 2) / size;
        const prev = this.previous,
          now = performance.now();
        if (
          prev &&
          now - prev.at < 30 &&
          Math.hypot(prev.x - x, prev.y - y) < 0.05
        )
          return;
        this.previous = { x, y, at: now };
        this.waves = [
          ...this.waves.slice(-11),
          { x, y, age: 0, power: down ? 1 : 0.72 },
        ];
      },
      opts,
    );
    canvas.addEventListener(
      "pointerup",
      (e) => {
        const down = this.press;
        if (!down || e.pointerId !== down.id) return;
        this.press = null;
        if (
          !down.dragged &&
          Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5
        )
          this.onClick();
      },
      opts,
    );
    canvas.addEventListener(
      "pointercancel",
      () => {
        this.press = null;
      },
      opts,
    );
    canvas.addEventListener(
      "click",
      (e) => {
        if (e.detail === 0 && !this.guide) this.onClick();
      },
      opts,
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        this.last = 0;
      },
      opts,
    );
  }
  private resize() {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const s = Math.min(
      devicePixelRatio || 1,
      2,
      2400 / Math.max(box.width, box.height),
    );
    const w = Math.max(1, Math.round(box.width * s)),
      h = Math.max(1, Math.round(box.height * s));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.draw();
  }
  update(p: Project, art: Art, guide = false) {
    if (this.project.duration !== p.duration)
      this.time *= p.duration / this.project.duration;
    if (!p.interaction) this.waves = [];
    this.project = p;
    this.art = art;
    this.guide = guide;
    this.draw();
  }
  pick(x: number, y: number) {
    return this.engine.pick(this.project, this.art, this.time, x, y);
  }
  private draw() {
    this.engine.render(
      this.project,
      this.time,
      this.art,
      this.guide,
      this.waves,
    );
    this.onTime(this.time);
  }
  seek(sec: number) {
    this.time = Math.min(this.project.duration, Math.max(0, sec));
    this.last = 0;
    this.waves = [];
    this.draw();
  }
  private tick = (now: number) => {
    if (!this.running) return;
    const dt = this.last ? Math.max(0, (now - this.last) / 1000) : 0;
    this.last = now;
    this.time = (this.time + dt) % this.project.duration;
    if (this.waves.length)
      this.waves = this.waves.filter((w) => (w.age += dt) < 1.1);
    this.draw();
    this.frame = requestAnimationFrame(this.tick);
  };
  play(on: boolean) {
    if (this.running === on) return;
    this.running = on;
    this.last = 0;
    if (on) this.frame = requestAnimationFrame(this.tick);
    else cancelAnimationFrame(this.frame);
  }
  dispose() {
    this.play(false);
    this.observer.disconnect();
    this.listeners.abort();
    this.engine.dispose();
  }
}
