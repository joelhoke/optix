import { ArrowRight, Dices, PanelRightClose, RotateCcw } from "lucide-react";
import { directions, motions, preset, type Kind } from "./model";
import { Button, Select, Slider, type ObjectEditor } from "./controls";
import { animated } from "./engine/art";
import Palette from "./Palette";
export type Panel = "Artwork" | "Grain" | "Palette" | "Motion";
const beatLabels: Partial<Record<Kind, string>> = {
  flight: "Wingbeats per cycle",
  swim: "Tail beats per cycle",
  dog: "Strides per cycle",
  horse: "Strides per cycle",
};
export function Inspector({
  p,
  edit,
  change,
  close,
  notify,
  mobile,
}: Omit<ObjectEditor, "select"> & {
  close: () => void;
  notify: (s: string) => void;
  mobile: Panel | null;
}) {
  const layer = p.layers[p.selected];
  const hasArtAnimation = animated(layer.kind);
  const beatLabel = beatLabels[layer.kind];
  const canCycle =
    layer.motion !== "Fixed" || (hasArtAnimation && layer.animate);
  function reset() {
    const {
      motion,
      amount,
      cycles,
      beats,
      reverse,
      inside,
      insideDir,
      animate,
    } = preset(layer.kind);
    const layers = p.layers.slice();
    layers[p.selected] = {
      ...layer,
      motion,
      amount,
      cycles,
      beats,
      reverse,
      inside,
      insideDir,
      animate,
    };
    edit({ layers, outside: 1, outsideDir: 4 });
  }
  return (
    <aside className="right">
      {(!mobile || mobile === "Grain") && (
        <section className="panel-block grain">
          <header className="between">
            <h2>Grain</h2>
            <div className="row">
              <Button
                label="Randomize grain pattern"
                onClick={() =>
                  edit({ seed: Math.floor(Math.random() * 65536) })
                }
              >
                <Dices />
              </Button>
              <Button label="Collapse settings" onClick={close} cls="desktop">
                <PanelRightClose />
              </Button>
            </div>
          </header>
          <Slider
            label="Size"
            value={p.grain}
            unit=""
            step={0.1}
            min={1}
            max={12}
            onChange={(grain) => edit({ grain }, "grain")}
          />
          <Slider
            label="Contrast"
            value={p.contrast}
            onChange={(contrast) => edit({ contrast }, "contrast")}
          />
          <Slider
            label="Scatter"
            hint="At zero, grain follows the gradient. At 100%, each grain draws from the full palette."
            value={p.scatter}
            onChange={(scatter) => edit({ scatter }, "scatter")}
          />
        </section>
      )}
      {(!mobile || mobile === "Palette") && (
        <Palette p={p} edit={edit} notify={notify} />
      )}
      {(!mobile || mobile === "Motion") && (
        <section className="panel-block motion">
          <header className="between">
            <h2>Motion</h2>
            <Button label="Reset motion to preset" onClick={reset}>
              <RotateCcw />
            </Button>
          </header>
          <div className="between">
            <span>Artwork</span>
            <Select
              cls="motion-kind"
              label="Artwork motion"
              value={layer.motion}
              onChange={(v) => change({ motion: v as typeof layer.motion })}
            >
              {motions.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </div>
          {(layer.motion === "Drift" || layer.motion === "Pulse") && (
            <Slider
              label="Amount"
              value={layer.amount}
              onChange={(amount) => change({ amount }, "amount")}
            />
          )}
          {hasArtAnimation && (
            <label className="between">
              Animate shape
              <input
                type="checkbox"
                checked={layer.animate}
                onChange={(e) => change({ animate: e.target.checked })}
              />
            </label>
          )}
          {canCycle && (
            <div className="between">
              <span>Cycles</span>
              <label className="row reverse">
                <input
                  type="checkbox"
                  checked={layer.reverse}
                  onChange={(e) => change({ reverse: e.target.checked })}
                />
                Reverse
              </label>
              <Select
                cls="speed"
                label="Artwork cycles"
                value={layer.cycles}
                onChange={(v) => change({ cycles: Number(v) })}
              >
                {[1, 2, 3, 4, 5].map((x) => (
                  <option value={x} key={x}>
                    {x}×
                  </option>
                ))}
              </Select>
            </div>
          )}
          {beatLabel && layer.animate && (
            <div className="between">
              <span>{beatLabel}</span>
              <Select
                cls="speed"
                label={beatLabel}
                value={layer.beats}
                onChange={(v) => change({ beats: Number(v) })}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option value={n} key={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {p.layers.length > 1 && (
            <p className="scope-note">
              Inside flow follows the selected object. Outside flow covers the
              background.
            </p>
          )}
          <div className="flow between">
            <h3>Grain flow</h3>
            <span>Speed</span>
          </div>
          {(["inside", "outside"] as const).map((k) => {
            const dir = k === "inside" ? layer.insideDir : p.outsideDir,
              name = k === "inside" ? "Inside" : "Outside";
            return (
              <div key={k} className="line-flow">
                <span>{name}</span>
                <Select
                  cls="direction"
                  label={name + " direction"}
                  before={
                    <ArrowRight
                      size={14}
                      style={{ transform: "rotate(" + 45 * dir + "deg)" }}
                    />
                  }
                  value={dir}
                  onChange={(v) =>
                    k === "inside"
                      ? change({ insideDir: +v })
                      : edit({ outsideDir: +v })
                  }
                >
                  {directions.map((d, j) => (
                    <option value={j} key={d}>
                      {d}
                    </option>
                  ))}
                </Select>
                <Select
                  cls="speed"
                  label={name + " speed"}
                  value={k === "inside" ? layer.inside : p.outside}
                  onChange={(v) =>
                    k === "inside"
                      ? change({ inside: +v })
                      : edit({ outside: +v })
                  }
                >
                  {[0, 1, 2, 3, 4, 5].map((x) => (
                    <option value={x} key={x}>
                      {x}×
                    </option>
                  ))}
                </Select>
              </div>
            );
          })}
          {((layer.inside === p.outside &&
            (!layer.inside || layer.insideDir === p.outsideDir)) ||
            (!p.contrast && !p.scatter)) && (
            <p className="hint">
              The motion may be hard to see.{" "}
              <button
                onClick={() => {
                  reset();
                  if (!p.contrast && !p.scatter) edit({ contrast: 64 });
                }}
              >
                Restore motion
              </button>
            </p>
          )}
        </section>
      )}
    </aside>
  );
}
