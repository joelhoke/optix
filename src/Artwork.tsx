import { type ReactNode, useRef, useState, useEffect } from "react";
import {
  ArrowUpFromLine,
  Image,
  PanelLeftClose,
  Check,
  Plus,
  Type,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Copy,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react";
import { Button, Select, Slider, Dialog, type ObjectEditor } from "./controls";
import {
  collection,
  fonts,
  preset,
  layerName,
  duplicateLayer,
  removeLayer,
  moveLayer,
  type Layer,
  type Kind,
} from "./model";
export function Glyph({ kind, size = 38 }: { kind: Kind; size?: number }) {
  let body: ReactNode;
  if (kind === "sphere")
    body = (
      <g transform="rotate(-25 24 24)">
        <circle cx="24" cy="24" r="19.5" />
        {[6, 13, 17].map((x) => (
          <ellipse key={x} cx="24" cy="24" rx={x} ry="19.5" />
        ))}
      </g>
    );
  else if (kind === "vortex")
    body = Array.from({ length: 9 }, (_, i) => (
      <path
        key={i}
        transform={"rotate(" + i * 40 + " 24 24)"}
        d="M23 21C30 11 46 21 44 28"
      />
    ));
  else if (kind === "ripple")
    body = Array.from({ length: 6 }, (_, i) => (
      <path
        key={i}
        transform={"translate(0 " + i * 5 + ")"}
        d="M3 13Q11 2 23 11T45 8"
      />
    ));
  else if (kind === "bloom")
    body = Array.from({ length: 10 }, (_, i) => (
      <ellipse
        key={i}
        transform={"rotate(" + i * 36 + " 24 24)"}
        cx="24"
        cy="13.5"
        rx="4.35"
        ry="10.6"
      />
    ));
  else if (kind === "flight")
    body = (
      <path d="M3 26L17 25Q11 15 7 5Q21 11 26 20L37 7L33 21Q39 17 46 21L39 23Q34 30 24 30L8 41L16 31ZM17 25L24 30M26 20L30 25" />
    );
  else if (kind === "swim")
    body = (
      <>
        <path d="M12 22Q21 10 32 14L25 8L18 9L20 15M3 14L12 21Q29 4 45 24Q29 44 12 27L3 34Q7 24 3 14ZM34 16Q27 24 34 32M23 14Q15 24 23 34M28 14Q20 24 28 34" />
        <circle cx="37" cy="22" r="1.1" />
      </>
    );
  else if (kind === "dog")
    body = (
      <path d="M4 11Q10 18 16 17Q21 16 28 18L34 13Q38 9 41 15L46 16Q45 20 39 20L34 26L44 31Q45 34 42 34L30 30L21 26L16 27L8 34H3L11 25L12 20Q5 19 4 11ZM35 13Q31 12 29 9Q29 16 35 17M16 27L22 36H26L22 27M29 30L34 36H38L34 31" />
    );
  else if (kind === "horse")
    body = (
      <path d="M11 20C16 15 21 22 27 17Q35 6 39 11L41 7L41 13L46 21L43 23L37 19L34 27L41 29L43 37H40L38 32L32 31L27 27L20 26L16 32L8 39H4L11 30L12 23Q7 20 2 30Q3 16 11 20ZM19 26L22 31L21 39H25M31 30L28 39H32M25 13Q31 10 36 10" />
    );
  else if (kind === "spark")
    body = (
      <path d="M24 2Q25 19 39.5 8.5Q29 23 46 24Q29 25 39.5 39.5Q25 29 24 46Q23 29 8.5 39.5Q19 25 2 24Q19 23 8.5 8.5Q23 19 24 2Z" />
    );
  else if (kind === "type")
    body = (
      <path d="M8 16V8H40V16M24 8V40M17 40H31M10 14L13 11H35L38 14M27 12V37M21 12V37" />
    );
  else return <Image size={size} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth={size > 26 ? 1.65 : 2.7}
      aria-hidden="true"
    >
      {body}
    </svg>
  );
}
const groups: Kind[][] = [
  ["sphere", "vortex"],
  ["ripple", "bloom"],
  ["flight", "swim", "dog", "horse"],
  ["spark", "type"],
];

export function Artwork({
  p,
  edit,
  change,
  select,
  close,
  upload,
  add,
  place,
}: ObjectEditor & {
  close: () => void;
  upload: (files: File[], replace: boolean) => void;
  add: (items: Layer[]) => void;
  place: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const replace = useRef(false);
  const [adding, setAdding] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusText = useRef(false);
  const active = p.layers[p.selected];
  const multiple = p.layers.length > 1;
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    if (focusText.current && active.kind === "type") {
      textarea.current?.focus({ preventScroll: true });
      textarea.current?.select();
      textarea.current?.scrollIntoView({ block: "nearest" });
      focusText.current = false;
    }
    const row = list.current?.children[p.selected] as HTMLElement | undefined;
    if (row && list.current) {
      const box = row.getBoundingClientRect(),
        host = list.current.getBoundingClientRect();
      if (box.top < host.top) list.current.scrollTop -= host.top - box.top;
      if (box.bottom > host.bottom)
        list.current.scrollTop += box.bottom - host.bottom;
    }
  }, [p.selected, active.kind, p.layers.length]);
  function chooseFile(replacing: boolean) {
    replace.current = replacing;
    setAdding(false);
    file.current?.click();
  }
  function create(kind: Kind) {
    focusText.current = kind === "type";
    setAdding(false);
    add([preset(kind)]);
  }
  function replaceKind(kind: Kind) {
    if (kind === active.kind) return;
    const next = preset(kind);
    change({
      ...next,
      text: active.text,
      font: active.font,
      align: active.align,
      spacing: active.spacing,
      asset: active.asset,
      ...(multiple
        ? {
            x: active.x,
            y: active.y,
            scale: active.scale,
            rotation: active.rotation,
            inside: active.inside,
            insideDir: active.insideDir,
          }
        : {}),
    });
    if (kind === "type") {
      focusText.current = true;
      place();
    }
  }
  return (
    <aside className="left" ref={panel}>
      <header className="between panel-head">
        <h2>Artwork</h2>
        <Button label="Collapse artwork" onClick={close}>
          <PanelLeftClose />
        </Button>
      </header>
      <div className="object-panel">
        <button
          className="wide secondary add-object"
          onClick={() => setAdding(true)}
        >
          <Plus />
          Add object
        </button>
        <div
          className="object-list"
          aria-label="Objects"
          role="group"
          ref={list}
        >
          {p.layers.map((layer, i) => (
            <div
              className={"object-row" + (i === p.selected ? " chosen" : "")}
              key={i}
            >
              <button
                className={"object-name" + (layer.visible ? "" : " dimmed")}
                aria-pressed={p.selected === i}
                onClick={() => select(i)}
                title={"Select " + layerName(layer)}
              >
                {layer.kind === "upload" && layer.asset ? (
                  <img alt="" src={layer.asset.mask} />
                ) : (
                  <Glyph kind={layer.kind} size={19} />
                )}
                <span>{layerName(layer)}</span>
              </button>
              <Button
                label={(layer.visible ? "Hide " : "Show ") + layerName(layer)}
                onClick={() => change({ visible: !layer.visible }, "", i)}
              >
                {layer.visible ? <Eye /> : <EyeOff />}
              </Button>
            </div>
          ))}
        </div>
        <div className="between object-actions">
          <div className="row">
            <Button
              label="Move object up"
              disabled={p.selected === 0}
              onClick={() => edit(moveLayer(p, p.selected - 1))}
            >
              <ChevronUp />
            </Button>
            <Button
              label="Move object down"
              disabled={p.selected === p.layers.length - 1}
              onClick={() => edit(moveLayer(p, p.selected + 1))}
            >
              <ChevronDown />
            </Button>
          </div>
          <div className="row">
            <Button
              label="Duplicate object"
              onClick={() => {
                edit(duplicateLayer(p));
                place();
              }}
            >
              <Copy />
            </Button>
            <Button
              label="Delete object"
              disabled={!multiple}
              onClick={() => edit(removeLayer(p))}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      </div>
      {active.kind === "type" && (
        <section className="text-settings column">
          <div className="between">
            <h3>Text</h3>
            <div className="align-buttons row">
              {(
                [
                  ["left", AlignLeft],
                  ["center", AlignCenter],
                  ["right", AlignRight],
                ] as const
              ).map(([align, Icon]) => (
                <button
                  key={align}
                  title={"Align " + align}
                  aria-label={"Align " + align}
                  aria-pressed={active.align === align}
                  onClick={() => change({ align })}
                >
                  <Icon />
                </button>
              ))}
            </div>
          </div>
          <textarea
            ref={textarea}
            aria-label="Artwork text"
            placeholder="Type your text"
            rows={3}
            maxLength={2000}
            wrap="off"
            spellCheck={false}
            value={active.text}
            onChange={(e) => {
              change({ text: e.target.value }, "type");
              place();
            }}
          />
          <p>Enter adds a new line</p>
          <Select
            label="Typeface"
            value={active.font}
            onChange={(v) => change({ font: v as typeof active.font })}
          >
            {fonts.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </Select>
          {active.text.includes("\n") && (
            <Slider
              label="Line spacing"
              min={70}
              max={200}
              value={Math.round(active.spacing * 100)}
              onChange={(v) => change({ spacing: v / 100 }, "spacing")}
            />
          )}
        </section>
      )}
      {active.kind === "upload" && (
        <button
          className="secondary replace-asset"
          onClick={() => chooseFile(true)}
        >
          <ArrowUpFromLine />
          Replace graphic
        </button>
      )}
      {(multiple || active.kind === "type" || active.kind === "upload") && (
        <h3 className="replace-heading">Change selected object</h3>
      )}
      <div className="art-list">
        {groups.map((group) => (
          <section key={group[0]} className="family">
            <h3>{collection[group[0]].group}</h3>
            <div className="choices">
              {group.map((kind) => (
                <button
                  className="tile"
                  key={kind}
                  aria-pressed={active.kind === kind}
                  onClick={() => replaceKind(kind)}
                >
                  <Glyph kind={kind} />
                  {collection[kind].title}
                  {active.kind === kind && (
                    <Check
                      className="selected-check"
                      size={12}
                      strokeWidth={2.5}
                    />
                  )}
                </button>
              ))}
            </div>
          </section>
        ))}
        {active.asset && active.kind !== "upload" && (
          <button className="wide asset" onClick={() => replaceKind("upload")}>
            <img alt="" src={active.asset.mask} />
            <span>{active.asset.name}</span>
          </button>
        )}
      </div>
      <div className="upload">
        <input
          hidden
          type="file"
          multiple
          ref={file}
          accept="image/svg+xml,image/png,.svg,.png"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) upload(files, replace.current);
          }}
        />
        <button
          className="wide secondary"
          onClick={() =>
            chooseFile(
              !multiple && active.kind !== "upload" && active.kind !== "type",
            )
          }
        >
          <ArrowUpFromLine />
          {multiple || active.kind === "type" || active.kind === "upload"
            ? "Add graphics"
            : "Import artwork"}
        </button>
        <p>SVG or transparent PNG</p>
      </div>
      {adding && (
        <Dialog title="Add object" close={() => setAdding(false)}>
          <div className="grid-two add-options">
            <button className="secondary" onClick={() => create("type")}>
              <Type />
              Add text
            </button>
            <button className="secondary" onClick={() => chooseFile(false)}>
              <ArrowUpFromLine />
              Import graphic
            </button>
          </div>
          <p className="import-note">
            Select one or more SVGs or transparent PNGs.
          </p>
          <h3>Presets</h3>
          <div className="add-presets">
            {groups
              .flat()
              .filter((k) => k !== "type")
              .map((k) => (
                <button key={k} className="tile" onClick={() => create(k)}>
                  <Glyph kind={k} />
                  {collection[k].title}
                </button>
              ))}
          </div>
        </Dialog>
      )}
    </aside>
  );
}
