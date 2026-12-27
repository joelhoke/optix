import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import {
  Check,
  Download,
  FolderOpen,
  Pencil,
  LoaderCircle,
  TriangleAlert,
  Shapes,
  Blend,
  Palette,
  Wind,
} from "lucide-react";
import { type Project, type Layer, preset, insertLayers } from "./model";
import { Artwork } from "./Artwork";
import { Inspector, type Panel } from "./Inspector";
import { Stage } from "./Stage";
import { Library, Export } from "./Dialogs";
import {
  createRecord,
  initial,
  save,
  openFile,
  type RecordData,
} from "./storage";
import { importArt } from "./engine/art";
import { projectFile } from "./download";
import logo from "../optix.svg?inline";
import "./style.css";
const tabs = [
  ["Artwork", Shapes],
  ["Grain", Blend],
  ["Palette", Palette],
  ["Motion", Wind],
] as const;
const mobileSize = matchMedia("(max-width: 760px)");
function App({ data, failed }: { data: RecordData; failed: boolean }) {
  const [record, setRecord] = useState(data),
    [status, setStatus] = useState(failed ? "error" : "pending");
  const p = record.p;
  const active = useRef(data);
  const [left, setLeft] = useState(window.innerWidth > 935),
    [right, setRight] = useState(true);
  const [mobile, setMobile] = useState(mobileSize.matches),
    [panel, setPanel] = useState<Panel>("Artwork");
  const [dialog, setDialog] = useState<"projects" | "export" | null>(null);
  const [playing, setPlaying] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [guide, setGuide] = useState(false),
    [toast, notify] = useState("");
  const [dragging, setDragging] = useState(false);
  const undoList = useRef<Project[]>([]),
    redoList = useRef<Project[]>([]);
  const last = useRef({ name: "", time: 0 });
  const timer = useRef<number>(0);
  function store(entry: RecordData) {
    window.clearTimeout(timer.current);
    timer.current = 0;
    save(entry)
      .then(() => {
        if (active.current === entry) setStatus("saved");
      })
      .catch(() => {
        if (active.current === entry) setStatus("error");
      });
  }
  function commit(next: RecordData, immediate = false) {
    active.current = next;
    setRecord(next);
    setStatus("pending");
    window.clearTimeout(timer.current);
    if (immediate) store(next);
    else timer.current = window.setTimeout(() => store(next), 250);
  }
  useEffect(() => {
    if (!failed) store(data);
    const flush = () => {
      if (timer.current) store(active.current);
    };
    const tablet = matchMedia("(max-width: 935px)");
    const size = () => {
      setMobile(mobileSize.matches);
      setLeft(!tablet.matches);
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    tablet.addEventListener("change", size);
    mobileSize.addEventListener("change", size);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
      tablet.removeEventListener("change", size);
      mobileSize.removeEventListener("change", size);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(timeout);
  }, [toast]);
  function edit(patch: Partial<Project>, group = "") {
    const before = active.current,
      now = Date.now();
    if (
      !group ||
      last.current.name !== group ||
      now - last.current.time > 700
    ) {
      undoList.current.push(before.p);
      if (undoList.current.length > 75) undoList.current.shift();
    }
    last.current = { name: group, time: now };
    redoList.current = [];
    commit({ ...before, p: { ...before.p, ...patch }, modified: now });
  }
  function travel(back: boolean) {
    const next = (back ? undoList : redoList).current.pop();
    if (!next) return;
    (back ? redoList : undoList).current.push(active.current.p);
    last.current.name = "";
    commit({ ...active.current, p: next, modified: Date.now() });
  }
  function open(item: RecordData) {
    if (
      status === "error" &&
      !confirm(
        "The current project could not be saved. Leave it and open another project?",
      )
    )
      return;
    if (timer.current) store(active.current);
    undoList.current = [];
    redoList.current = [];
    last.current.name = "";
    setGuide(false);
    setDialog(null);
    setPanel("Artwork");
    commit(item, true);
  }
  function place() {
    setGuide(true);
    setPlaying(false);
  }
  function select(index: number) {
    const before = active.current;
    if (index !== before.p.selected) {
      last.current.name = "";
      commit({ ...before, p: { ...before.p, selected: index } });
    }
    place();
  }
  function change(
    patch: Partial<Layer>,
    group = "",
    index = active.current.p.selected,
  ) {
    const layers = active.current.p.layers.slice();
    layers[index] = { ...layers[index], ...patch };
    edit({ layers }, group ? index + "-" + group : "");
  }
  function add(items: Layer[]) {
    if (!items.length) return;
    edit(insertLayers(active.current.p, items));
    place();
    setPanel("Artwork");
  }
  async function upload(files: File[], replace = false) {
    const before = active.current;
    try {
      const layers = await Promise.all(
        files.map(async (file) => ({
          ...preset("upload"),
          asset: await importArt(file),
        })),
      );
      if (active.current.id !== before.id) return;
      if (
        replace &&
        files.length === 1 &&
        active.current.p.layers[before.p.selected] ===
          before.p.layers[before.p.selected]
      ) {
        const first = layers.shift();
        if (first) {
          const old = before.p.layers[before.p.selected];
          const replacement =
            old.kind === "upload" || before.p.layers.length > 1
              ? { kind: first.kind, asset: first.asset, visible: true }
              : first;
          change(replacement, "", before.p.selected);
          select(before.p.selected);
        }
      }
      add(layers);
    } catch (e) {
      notify((e as Error).message);
    }
  }
  function toggle() {
    if (guide) {
      setGuide(false);
      setPlaying(true);
    } else setPlaying((v) => !v);
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      const el = e.target as HTMLElement;
      if (e.key === "Escape") {
        setGuide(false);
        return;
      }
      if (el.matches("input[type=text],textarea,select")) return;
      if (
        e.code === "Space" &&
        !e.repeat &&
        !el.closest("button:focus-visible")
      ) {
        e.preventDefault();
        toggle();
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() === "z") {
          e.preventDefault();
          travel(!e.shiftKey);
        }
        if (e.key.toLowerCase() === "s") {
          e.preventDefault();
          projectFile(p);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const isLeft = mobile ? panel === "Artwork" : left,
    isRight = mobile ? !isLeft : right;
  return (
    <div
      className="studio"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) setDragging(false);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files[0];
        if (!f || dialog) return;
        try {
          if (/\.optix$/i.test(f.name)) open(await openFile(f));
          else await upload(Array.from(e.dataTransfer.files));
        } catch (e) {
          notify((e as Error).message);
        }
      }}
    >
      <header className="app-header row">
        <div className="brand row">
          <img width={30} height={30} src={logo} alt="" />
          Optix
        </div>
        <div className="project-title row">
          <label className="rename row">
            <input
              type="text"
              aria-label="Project name"
              maxLength={64}
              style={{
                width: Math.min(29, Math.max(4, p.title.length + 1)) + "ch",
              }}
              value={p.title}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              onBlur={() => {
                if (!p.title.trim()) edit({ title: "Untitled study" });
              }}
              onChange={(e) => edit({ title: e.target.value }, "title")}
            />
            <Pencil size={12} />
          </label>
          {status === "error" ? (
            <button className="warning" onClick={() => projectFile(p)}>
              <TriangleAlert size={15} />
              Save file
            </button>
          ) : (
            <span className="status row" title="Autosaved in this browser">
              {status === "saved" ? (
                <Check size={14} />
              ) : (
                <LoaderCircle size={13} />
              )}
              {status === "saved" ? "Saved" : "Saving"}
            </span>
          )}
        </div>
        <button
          className="library"
          title="My projects"
          aria-label="My projects"
          onClick={() => setDialog("projects")}
        >
          <FolderOpen />
          <span>My projects</span>
        </button>
        <button className="primary" onClick={() => setDialog("export")}>
          <Download />
          Export
        </button>
      </header>
      <div className="workspace">
        {isLeft && (
          <Artwork
            key={record.id + "-artwork"}
            p={p}
            edit={edit}
            close={() => setLeft(false)}
            upload={upload}
            change={change}
            select={select}
            add={add}
            place={place}
          />
        )}
        <Stage
          key={record.id}
          p={p}
          edit={edit}
          change={change}
          select={select}
          left={isLeft}
          right={isRight}
          showLeft={() => setLeft(true)}
          showRight={() => setRight(true)}
          guide={guide}
          setGuide={setGuide}
          playing={playing && !dialog}
          setPlaying={setPlaying}
          toggle={toggle}
          undo={() => travel(true)}
          redo={() => travel(false)}
          canUndo={!!undoList.current.length}
          canRedo={!!redoList.current.length}
        />
        {mobile && (
          <div className="mobile-tabs">
            {tabs.map(([name, Icon]) => (
              <button
                key={name}
                aria-pressed={panel === name}
                onClick={() => setPanel(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
        )}
        {isRight && (
          <Inspector
            key={record.id + "-settings"}
            p={p}
            edit={edit}
            change={change}
            notify={notify}
            close={() => setRight(false)}
            mobile={mobile ? panel : null}
          />
        )}
      </div>
      {dialog === "projects" && (
        <Library record={record} close={() => setDialog(null)} open={open} />
      )}
      {dialog === "export" && <Export p={p} close={() => setDialog(null)} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {dragging && (
        <div className="drop">Drop SVG, transparent PNG or .optix file</div>
      )}
    </div>
  );
}
const root = createRoot(document.querySelector("#root")!);
initial()
  .then((data) => root.render(<App data={data} failed={false} />))
  .catch(() => root.render(<App data={createRecord()} failed />));
