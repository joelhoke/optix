import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  PanelLeftOpen,
  PanelRightOpen,
  Scan,
  Maximize,
  Minimize,
  RotateCw,
  Check,
  Pause,
  Play,
  Undo2,
  Redo2,
  LocateFixed,
} from "lucide-react";
import { Glyph } from "./Artwork";
import {
  Button,
  Select,
  Slider,
  percent,
  type Editor,
  type ObjectEditor,
} from "./controls";
import {
  clamp,
  layerName,
  ratio,
  ratios,
  type Project,
  type Layer,
} from "./model";
import { ArtCache } from "./engine/art";
import { bounds, artRatio, type Art } from "./engine/renderer";
import { Playback } from "./engine/playback";

type StageProps = ObjectEditor & {
  left: boolean;
  right: boolean;
  showLeft: () => void;
  showRight: () => void;
  guide: boolean;
  setGuide: (v: boolean) => void;
  playing: boolean;
  setPlaying: (v: boolean) => void;
  toggle: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

function Placement({
  p,
  change,
  select,
  art,
  t,
  pick,
}: Omit<ObjectEditor, "edit"> & {
  art: Art;
  t: number;
  pick: (x: number, y: number) => number;
}) {
  const layer = p.layers[p.selected];
  const getBounds = (l: Layer, i: number) =>
    bounds(p, l, artRatio(l, art[i]), t);
  const boundsForSelected = getBounds(layer, p.selected);
  const { width, height, angle, cx, cy } = boundsForSelected;
  const view = ratio(p);
  const drag = useRef<((x: number, y: number) => void) | null>(null);
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const host = e.currentTarget.getBoundingClientRect();
    const x = e.clientX,
      y = e.clientY;
    const mode = (e.target as Element)
      .closest("[data-handle]")
      ?.getAttribute("data-handle");
    const hit = mode
      ? p.selected
      : pick((x - host.left) / host.width, (y - host.top) / host.height);
    if (hit < 0 && !(e.target as Element).closest(".placement")) return;
    const index = hit < 0 ? p.selected : hit;
    const current = p.layers[index];
    if (index !== p.selected) select(index);
    const center = getBounds(current, index);
    const dx = x - host.left - host.width * (0.5 + center.cx / view),
      dy = y - host.top - host.height * (0.5 + center.cy);
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = (nx, ny) => {
      const vx = nx - x + dx,
        vy = ny - y + dy;
      if (mode === "resize")
        change(
          {
            scale: clamp(
              (current.scale * Math.hypot(vx, vy)) /
                Math.max(1, Math.hypot(dx, dy)),
              0.05,
              2,
            ),
          },
          "resize",
          index,
        );
      else if (mode === "rotate") {
        const a =
          current.rotation +
          ((Math.atan2(vy, vx) - Math.atan2(dy, dx)) * 180) / Math.PI;
        change(
          { rotation: Math.round(((a + 540) % 360) - 180) },
          "rotate",
          index,
        );
      } else
        change(
          {
            x: clamp(current.x + (nx - x) / host.width, -0.5, 0.5),
            y: clamp(current.y + (ny - y) / host.height, -0.5, 0.5),
          },
          "place",
          index,
        );
    };
  }
  return (
    <div
      className="guide-layer"
      role="group"
      tabIndex={0}
      aria-label="Select and move objects. Use arrows to nudge the selected object."
      onKeyDown={(e) => {
        if (!layer.visible) return;
        const step = e.shiftKey ? 0.05 : 0.005;
        const keys: Record<string, Partial<Layer>> = {
          ArrowUp: { y: clamp(layer.y - step, -0.5, 0.5) },
          ArrowDown: { y: clamp(layer.y + step, -0.5, 0.5) },
          ArrowLeft: { x: clamp(layer.x - step, -0.5, 0.5) },
          ArrowRight: { x: clamp(layer.x + step, -0.5, 0.5) },
        };
        if (keys[e.key]) {
          e.preventDefault();
          change(keys[e.key], "place");
        }
      }}
      onPointerDown={start}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          drag.current?.(e.clientX, e.clientY);
      }}
      onLostPointerCapture={() => (drag.current = null)}
    >
      {layer.visible && (
        <div
          className="placement"
          style={{
            width: (100 * width) / view + "%",
            height: 100 * height + "%",
            left: 50 + (cx / view) * 100 + "%",
            top: 50 + cy * 100 + "%",
            transform: "translate(-50%,-50%) rotate(" + angle + "rad)",
          }}
        >
          <i data-handle="resize" />
          <i data-handle="resize" />
          <i data-handle="resize" />
          <i data-handle="resize" />
          <span title="Rotate" data-handle="rotate">
            <RotateCw size={13} />
          </span>
        </div>
      )}
    </div>
  );
}
const clock = (sec: number) =>
  (Math.floor(sec / 60) + "").padStart(2, "0") +
  ":" +
  ((Math.floor(sec) % 60) + "").padStart(2, "0") +
  "." +
  Math.floor((sec * 10) % 10);
function Ripples({ p, edit }: Editor) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!anchor.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="ripples" ref={anchor}>
      <button
        className={"icon" + (p.interaction ? " enabled" : "")}
        aria-label="Interactive grain"
        title="Interactive grain"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <path d="M10 10l12 4-5.3 2.6L14 22zM5.5 13.5a5.5 5.5 0 1 1 8-8M4 17A9 9 0 1 1 17 4" />
        </svg>
      </button>
      {open && (
        <div className="ripple-settings column">
          <h2>Interactive grain</h2>
          <p>
            Move your pointer or drag to stir the grain during playback. This
            works in Studio and the web player.
          </p>
          <Slider
            label="Ripple strength"
            value={p.interaction}
            onChange={(interaction) => edit({ interaction }, "ripples")}
          />
        </div>
      )}
    </div>
  );
}
export function Stage({
  p,
  edit,
  change,
  select,
  left,
  right,
  showLeft,
  showRight,
  guide,
  setGuide,
  playing,
  setPlaying,
  toggle,
  undo,
  redo,
  canUndo,
  canRedo,
}: StageProps) {
  const layer = p.layers[p.selected];
  const cache = useRef<ArtCache | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLElement>(null);
  const timeline = useRef<HTMLInputElement>(null),
    readout = useRef<HTMLOutputElement>(null);
  const playback = useRef<Playback | null>(null);
  const [err, error] = useState(""),
    [prepared, setPrepared] = useState<{ layers: Layer[]; masks: Art }>({
      layers: [],
      masks: [],
    });
  const art = prepared.masks;
  const [full, setFull] = useState(false);
  const [time, setTime] = useState(0);
  const current = useRef({ p, toggle, guide });
  current.current = { p, toggle, guide };
  useLayoutEffect(() => {
    try {
      const live = new Playback(canvas.current!, p, []);
      playback.current = live;
      live.onClick = () => current.current.toggle();
      live.onError = error;
      live.onTime = (t) => {
        if (timeline.current) {
          timeline.current.value = String(t);
          timeline.current.style.setProperty(
            "--value",
            (t * 100) / current.current.p.duration + "%",
          );
        }
        if (readout.current) readout.current.value = clock(t);
        if (current.current.guide) setTime(t);
      };
      return () => {
        live.dispose();
        playback.current = null;
      };
    } catch (e) {
      error((e as Error).message);
    }
  }, []);
  useLayoutEffect(() => {
    let active = true;
    cache.current ??= new ArtCache();
    cache.current
      .prepare(p)
      .then((a) => {
        if (active) setPrepared({ layers: p.layers, masks: a });
      })
      .catch((e) => {
        if (active) error(e.message);
      });
    return () => {
      active = false;
    };
  }, [p.layers]);
  useLayoutEffect(() => {
    // Layer indices can change while an image is decoding. Commit the new
    // stack and its masks together so an old bitmap never occupies a new slot.
    if (prepared.layers === p.layers) playback.current?.update(p, art, guide);
  }, [p, guide, prepared]);
  useLayoutEffect(() => {
    playback.current?.play(playing && !guide);
  }, [playing, guide]);
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === stage.current);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    document.addEventListener("fullscreenchange", change);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      window.removeEventListener("keydown", key);
    };
  }, []);
  async function expand() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (full) {
      setFull(false);
      return;
    }
    try {
      await stage.current!.requestFullscreen();
    } catch {
      setFull(true);
    }
  }
  return (
    <main ref={stage} className={"center" + (full ? " fullscreen" : "")}>
      <div className="toolbar between">
        <div className="row">
          {!left && (
            <Button cls="desktop" label="Show artwork" onClick={showLeft}>
              <PanelLeftOpen />
            </Button>
          )}
          <div className="row current-kind">
            <Glyph kind={layer.kind} size={19} />
            <span>{layerName(layer)}</span>
          </div>
          <Select
            cls="aspect"
            label="Canvas ratio"
            value={p.ratio}
            onChange={(v) => edit({ ratio: v as Project["ratio"] })}
          >
            {ratios.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </div>
        <div className="row">
          <div className="history row">
            <Button label="Undo" disabled={!canUndo} onClick={undo}>
              <Undo2 />
            </Button>
            <Button label="Redo" disabled={!canRedo} onClick={redo}>
              <Redo2 />
            </Button>
          </div>
          {!guide && <Ripples p={p} edit={edit} />}
          <button
            aria-pressed={guide}
            className="place secondary"
            onClick={() => {
              setGuide(!guide);
              setPlaying(false);
            }}
          >
            {guide ? <Check size={15} /> : <Scan size={15} />}
            {guide ? "Hide guides" : "Place artwork"}
          </button>
          {!right && (
            <Button cls="desktop" label="Show settings" onClick={showRight}>
              <PanelRightOpen />
            </Button>
          )}
        </div>
      </div>
      <div className="preview">
        <div className="frame" style={{ "--ar": ratio(p) } as CSSProperties}>
          <canvas
            ref={canvas}
            role="button"
            tabIndex={guide ? -1 : 0}
            aria-label={playing ? "Pause canvas" : "Play canvas"}
            aria-description="Move the pointer or drag a finger to stir the grain"
            onKeyDown={(e) => {
              if (e.key === "Enter") toggle();
            }}
          />
          {guide && (
            <Placement
              p={p}
              change={change}
              select={select}
              art={art}
              t={time}
              pick={(x, y) => playback.current?.pick(x, y) ?? -1}
            />
          )}
        </div>
        {err && <div className="error">{err}</div>}
      </div>
      {guide ? (
        <div className="bottom placement-tools">
          <Button label="Play" cls="play" onClick={toggle}>
            <Play fill="currentColor" />
          </Button>
          {!layer.visible ? (
            <button
              className="secondary"
              onClick={() => change({ visible: true })}
            >
              Show selected object
            </button>
          ) : (
            <>
              <Button
                label="Reset placement"
                onClick={() => change({ x: 0, y: 0, scale: 0.76, rotation: 0 })}
              >
                <LocateFixed />
              </Button>
              <label>
                Scale{" "}
                <input
                  type="range"
                  aria-label="Artwork scale"
                  min={5}
                  max={200}
                  value={Math.round(layer.scale * 100)}
                  style={percent(((layer.scale - 0.05) * 100) / 1.95)}
                  onChange={(e) =>
                    change({ scale: +e.target.value / 100 }, "resize")
                  }
                />
                <output>{Math.round(layer.scale * 100)}%</output>
              </label>
              <label>
                Turn{" "}
                <input
                  type="range"
                  aria-label="Artwork rotation"
                  min={-180}
                  max={180}
                  value={layer.rotation}
                  style={percent((layer.rotation + 180) / 3.6)}
                  onChange={(e) =>
                    change({ rotation: +e.target.value }, "rotate")
                  }
                />
                <output>{layer.rotation}°</output>
              </label>
            </>
          )}
        </div>
      ) : (
        <div className="bottom">
          <Button
            cls="play"
            label={playing ? "Pause" : "Play"}
            onClick={toggle}
          >
            {playing ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
          </Button>
          <output className="readout" ref={readout}>
            {clock(playback.current?.time || 0)}
          </output>
          <input
            type="range"
            className="timeline"
            aria-label="Playhead"
            min="0"
            max={p.duration}
            step=".001"
            defaultValue={playback.current?.time ?? 0}
            ref={timeline}
            onPointerDown={() => setPlaying(false)}
            onChange={(e) => {
              setPlaying(false);
              playback.current?.seek(+e.currentTarget.value);
            }}
          />
          <Select
            label="Loop duration"
            cls="duration"
            value={p.duration}
            onChange={(v) => edit({ duration: +v })}
          >
            {Array.from({ length: 29 }, (_, i) => (
              <option key={i} value={i + 2}>
                {i + 2}s
              </option>
            ))}
          </Select>
          <Button
            label={full ? "Exit fullscreen" : "Fullscreen"}
            onClick={expand}
          >
            {full ? <Minimize /> : <Maximize />}
          </Button>
        </div>
      )}
    </main>
  );
}
