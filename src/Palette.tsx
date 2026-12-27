import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Dices,
  Plus,
  Trash2,
} from "lucide-react";
import { useState, type PointerEvent } from "react";
import {
  clamp,
  cssGradient,
  palettes,
  sorted,
  type Palette as Colors,
  type Swatch,
} from "./model";
import { classics, gradientShapes, randomGradient } from "./gradients";
import {
  Button,
  Dialog,
  TextField,
  Slider,
  Select,
  type Editor,
} from "./controls";
import { personalPalettes, storePalettes } from "./storage";
function normalized(colors: Swatch[]) {
  const sum = colors.reduce((t, c) => t + c.weight, 0);
  return colors.map((c) => ({
    ...c,
    weight: sum ? 100 * (c.weight / sum) : 100 / colors.length,
  }));
}
function share(colors: Swatch[], index: number, value: number) {
  const others = normalized(colors.filter((_, i) => i !== index));
  let j = 0;
  return colors.map((c, i) => ({
    ...c,
    weight: i === index ? value : (others[j++].weight * (100 - value)) / 100,
  }));
}
export default function Palette({
  p,
  edit,
  notify,
}: Editor & { notify: (msg: string) => void }) {
  const [mine, setMine] = useState(personalPalettes);
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [message, warn] = useState("");
  const [index, pick] = useState(0);
  const colors = p.palette.stops,
    i = Math.min(index, colors.length - 1),
    current = colors[i];
  const update = (stops: Swatch[], group?: string) =>
    edit({ palette: { ...p.palette, name: "Custom", stops } }, group);
  const change = (patch: Partial<Swatch>, k = i) =>
    update(
      colors.map((c, j) => (j === k ? { ...c, ...patch } : c)),
      "stop" + k + Object.keys(patch)[0],
    );
  const choose = (palette: Colors) => {
    edit({ palette });
    pick(0);
    setOpen(false);
  };
  const add = () => {
    const arr = sorted(colors);
    let j = 1;
    for (let k = 2; k < arr.length; k++)
      if (arr[k].at - arr[k - 1].at > arr[j].at - arr[j - 1].at) j = k;
    const a = arr[j - 1],
      b = arr[j];
    const hex =
      "#" +
      [1, 3, 5]
        .map((x) =>
          Math.round(
            (parseInt(a.hex.slice(x, x + 2), 16) +
              parseInt(b.hex.slice(x, x + 2), 16)) /
              2,
          )
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    const k = colors.indexOf(b);
    const items = normalized(colors);
    items.splice(k, 0, {
      hex,
      at: Math.round((a.at + b.at) / 2),
      weight: 100 / colors.length,
    });
    update(normalized(items));
    pick(k);
    setEditing(true);
    setOpen(false);
  };
  const remove = () => {
    update(normalized(colors.filter((_, k) => k !== i)));
    pick(Math.max(0, i - 1));
  };
  const save = () => {
    const title = name?.trim();
    if (!title) return;
    if (
      [...mine, ...palettes, ...classics].some(
        (c) => c.name.toLowerCase() === title.toLowerCase(),
      ) ||
      title.toLowerCase() === "custom"
    ) {
      warn("Choose a different palette name.");
      return;
    }
    const palette = { ...p.palette, name: title };
    const next = [palette, ...mine];
    try {
      storePalettes(next);
      setMine(next);
      setName(null);
      edit({ palette });
      setOpen(false);
      notify("Palette saved on this device.");
    } catch {
      warn("Could not save palette. Check browser storage.");
    }
  };
  const drag = (e: PointerEvent<HTMLButtonElement>, k: number) => {
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    change(
      {
        at: clamp(
          Math.round(((e.clientX - rect.left) / rect.width) * 100),
          0,
          100,
        ),
      },
      k,
    );
  };
  const option = (c: Colors) => {
    // A previously saved palette can have the same name as a new preset.
    const selected =
      c.name === p.palette.name &&
      c.angle === p.palette.angle &&
      c.shape === p.palette.shape &&
      c.stops.length === colors.length &&
      c.stops.every(
        (s, j) =>
          s.hex === colors[j].hex &&
          s.at === colors[j].at &&
          s.weight === colors[j].weight,
      );
    return (
      <button
        className="field"
        key={c.name}
        aria-pressed={selected}
        onClick={() => choose(c)}
      >
        <i style={{ background: cssGradient(c) }} />
        <span>{c.name}</span>
        {selected && <Check size={13} />}
      </button>
    );
  };
  return (
    <section className="panel-block colors">
      <header className="between">
        <h2>Palette</h2>
        <div className="row">
          <Button
            label="Randomize gradient"
            onClick={() => choose(randomGradient(p.palette))}
          >
            <Dices />
          </Button>
          <Button
            label="Save palette"
            onClick={() => {
              warn("");
              setName("");
            }}
          >
            <BookmarkPlus />
          </Button>
        </div>
      </header>
      <div className="palette-select">
        <button
          className="field wide"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <i style={{ background: cssGradient(p.palette) }} />
          <span>{p.palette.name}</span>
          <ChevronDown size={14} />
        </button>
        {open && (
          <div className="palette-choices">
            {mine.length > 0 && <h3>Saved</h3>}
            {mine.map((c) => (
              <div key={c.name} className="row">
                {option(c)}
                <Button
                  label={"Delete " + c.name}
                  onClick={() => {
                    if (
                      !window.confirm(
                        "Delete this saved palette? Projects keep their colors.",
                      )
                    )
                      return;
                    const next = mine.filter((m) => m !== c);
                    try {
                      storePalettes(next);
                      setMine(next);
                    } catch {
                      notify("Could not delete palette.");
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            <h3>Optix</h3>
            <div className="palette-grid">{palettes.map(option)}</div>
            <h3>Classics</h3>
            <div className="palette-grid">{classics.map(option)}</div>
          </div>
        )}
      </div>
      <div className="swatches row">
        {colors.map((c, k) => (
          <button
            key={k}
            style={{ background: c.hex }}
            title={c.hex.toUpperCase()}
            aria-label={"Edit color " + (k + 1)}
            aria-pressed={editing && i === k}
            onClick={() => {
              pick(k);
              setEditing(!editing || k !== i);
              setOpen(false);
            }}
          />
        ))}
        {colors.length < 8 && (
          <Button label="Add color" onClick={add}>
            <Plus />
          </Button>
        )}
      </div>
      <button
        className="disclose"
        onClick={() => {
          setEditing(!editing);
          setOpen(false);
        }}
        aria-expanded={editing}
      >
        {editing ? <ChevronDown /> : <ChevronRight />}Stops &amp; weights
      </button>
      {editing && (
        <div className="color-settings column">
          <div className="row">
            <label className="picker" style={{ background: current.hex }}>
              <input
                aria-label="Color picker"
                type="color"
                value={current.hex}
                onChange={(e) => change({ hex: e.target.value })}
              />
            </label>
            <TextField
              label="Hex color"
              value={current.hex}
              onChange={(hex) => change({ hex })}
            />
            <Button
              label="Remove color"
              disabled={colors.length === 2}
              onClick={remove}
            >
              <Trash2 />
            </Button>
          </div>
          <div
            className="gradient-bar"
            style={{ background: cssGradient(p.palette) }}
          >
            {colors.map((c, k) => (
              <button
                aria-label={"Select stop " + (k + 1)}
                key={k}
                style={{
                  left: c.at + "%",
                  background: c.hex,
                  zIndex: k === i ? 2 : 1,
                }}
                aria-pressed={k === i}
                onPointerDown={(e) => {
                  pick(k);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId))
                    drag(e, k);
                }}
                onClick={() => pick(k)}
              />
            ))}
          </div>
          <Slider
            label="Stop position"
            value={current.at}
            onChange={(at) => change({ at })}
          />
          <Slider
            label="Color weight"
            value={Math.round(normalized(colors)[i].weight)}
            onChange={(v) => update(share(colors, i, v), "weight" + i)}
          />
          <p>
            {p.scatter
              ? "Share of scattered grains in this color."
              : "Raise Scatter to see color weights."}
          </p>
          <div className="between">
            <span>Gradient shape</span>
            <Select
              label="Gradient shape"
              value={p.palette.shape ?? "Wave"}
              onChange={(shape) =>
                edit({
                  palette: {
                    ...p.palette,
                    name: "Custom",
                    shape: shape as Colors["shape"],
                  },
                })
              }
            >
              {gradientShapes.map((shape) => (
                <option key={shape}>{shape}</option>
              ))}
            </Select>
          </div>
          <Slider
            label="Gradient angle"
            value={p.palette.angle}
            unit="°"
            min={-180}
            max={180}
            onChange={(angle) =>
              edit(
                { palette: { ...p.palette, name: "Custom", angle } },
                "angle",
              )
            }
          />
        </div>
      )}
      {name !== null && (
        <Dialog title="Save palette" close={() => setName(null)}>
          <div
            className="gradient-large"
            style={{ background: cssGradient(p.palette) }}
          />
          <input
            placeholder="Palette name"
            aria-label="Palette name"
            type="text"
            value={name}
            maxLength={60}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
            }}
          />
          <p>
            Save these colors, stops, weights, shape and angle for other
            projects on this device.
          </p>
          {message && (
            <p className="warning" role="alert">
              {message}
            </p>
          )}
          <button className="primary" onClick={save} disabled={!name.trim()}>
            Save palette
          </button>
        </Dialog>
      )}
    </section>
  );
}
