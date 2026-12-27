import { useEffect, useState, useRef } from "react";
import {
  ArrowUpFromLine,
  Check,
  CodeXml,
  Copy,
  Download,
  FileBox,
  Film,
  Plus,
  Trash2,
} from "lucide-react";
import { Button, Dialog, Select } from "./controls";
import {
  collection,
  cssGradient,
  frameSize,
  readProject,
  type Project,
} from "./model";
import {
  createRecord,
  projects,
  removeProject,
  openFile,
  type RecordData,
} from "./storage";
import { download, embed, filename, projectFile, webPage } from "./download";
import type { Format } from "./video";
type Close = { close: () => void };
export function Library({
  record,
  close,
  open,
}: Close & { record: RecordData; open: (item: RecordData) => void }) {
  const [items, set] = useState<RecordData[]>([]);
  const [err, error] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    projects()
      .then(set)
      .catch(() =>
        error(
          "Local project storage is unavailable. You can still open and download project files.",
        ),
      );
  }, []);
  return (
    <Dialog title="My projects" close={close}>
      <div className="grid-two">
        <button className="secondary" onClick={() => open(createRecord())}>
          <Plus />
          New project
        </button>
        <button className="secondary" onClick={() => file.current?.click()}>
          <ArrowUpFromLine />
          Open .optix
        </button>
      </div>
      <input
        type="file"
        hidden
        accept=".optix,application/json"
        ref={file}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f)
            openFile(f)
              .then(open)
              .catch((e) => error(e.message));
        }}
      />
      <h3>Saved in this browser</h3>
      <div className="project-list column">
        {[record, ...items.filter((x) => x.id !== record.id)].map((item) => (
          <div key={item.id} className="row">
            <button
              className="project-link"
              onClick={() => {
                try {
                  if (item.id === record.id) close();
                  else open({ ...item, p: readProject(item.p) });
                } catch {
                  error("Unable to open this project.");
                }
              }}
            >
              <i style={{ background: cssGradient(item.p.palette) }} />
              <div>
                <b>{item.p.title || "Untitled study"}</b>
                <p>
                  {item.p.layers.length > 1
                    ? item.p.layers.length + " objects"
                    : collection[item.p.layers[0].kind].title}{" "}
                  · {item.p.ratio} ·{" "}
                  {item.id === record.id
                    ? "Current"
                    : new Date(item.modified).toLocaleDateString()}
                </p>
              </div>
            </button>
            <Button
              label="Download project"
              onClick={() => projectFile(item.p)}
            >
              <Download />
            </Button>
            {item.id !== record.id && (
              <Button
                label="Delete project"
                onClick={async () => {
                  if (
                    !confirm("Delete “" + item.p.title + "” from this browser?")
                  )
                    return;
                  try {
                    await removeProject(item.id);
                    set(items.filter((x) => x.id !== item.id));
                  } catch {
                    error("Could not delete this project.");
                  }
                }}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        ))}
      </div>
      <button
        className="secondary"
        onClick={() =>
          open(
            createRecord({
              ...record.p,
              title: ((record.p.title || "Untitled study") + " copy").slice(
                0,
                64,
              ),
            }),
          )
        }
      >
        <Copy />
        Duplicate current project
      </button>
      {err && <p className="warning">{err}</p>}
    </Dialog>
  );
}
type Output = "Video" | "Web player" | "Project";
const tabs = [
  ["Video", Film],
  ["Web player", CodeXml],
  ["Project", FileBox],
] as const;
export function Export({ p, close }: Close & { p: Project }) {
  const [tab, choose] = useState<Output>("Video");
  const [format, setFormat] = useState<Format>("mp4");
  const [side, setSide] = useState(1280),
    [fps, setFps] = useState(30);
  const [support, setSupport] = useState<null | Record<Format, boolean>>(null);
  const [progress, update] = useState<number | null>(null);
  const [error, warn] = useState(""),
    [success, done] = useState("");
  const abort = useRef<AbortController | null>(null);
  const working = progress !== null;
  useEffect(() => {
    let mounted = true;
    setSupport(null);
    import("./video")
      .then((m) => m.support(p, side, fps))
      .then((opts) => {
        if (!mounted) return;
        setSupport(opts);
        setFormat((f) => (opts[f] ? f : opts.mp4 ? "mp4" : "webm"));
      })
      .catch(() => {
        if (mounted) warn("Could not load video encoding tools.");
      });
    return () => {
      mounted = false;
    };
  }, [p, side, fps]);
  useEffect(() => () => abort.current?.abort(), []);
  function clear() {
    warn("");
    done("");
  }
  async function run() {
    clear();
    try {
      if (tab === "Project") {
        projectFile(p);
      } else if (tab === "Web player") {
        download(
          new Blob([webPage(p)], { type: "text/html" }),
          filename(p.title) + ".html",
        );
      } else {
        const controller = new AbortController();
        abort.current = controller;
        update(0);
        const { encode } = await import("./video");
        const data = await encode(
          p,
          format,
          side,
          fps,
          controller.signal,
          update,
        );
        if (controller.signal.aborted) return;
        download(data, filename(p.title) + "." + format);
      }
      done("Download started");
    } catch (e) {
      if (!abort.current?.signal.aborted)
        warn(
          (e as Error).message ||
            "Could not export. Try another size or format.",
        );
    } finally {
      update(null);
      abort.current = null;
    }
  }
  const canExport = tab !== "Video" || !!support?.[format];
  return (
    <Dialog
      title="Export"
      close={() => {
        if (working) abort.current?.abort();
        else close();
      }}
    >
      <div className="tabs">
        {tabs.map(([title, Icon]) => (
          <button
            key={title}
            aria-pressed={title === tab}
            disabled={working}
            onClick={() => {
              choose(title);
              clear();
            }}
          >
            <Icon />
            {title}
          </button>
        ))}
      </div>
      {tab === "Video" ? (
        <>
          <div className="between">
            <span>Format</span>
            <div className="switch">
              {(["mp4", "webm"] as const).map((f) => (
                <button
                  key={f}
                  disabled={working || !support?.[f]}
                  onClick={() => {
                    setFormat(f);
                    clear();
                  }}
                  aria-pressed={format === f}
                >
                  {f === "mp4" ? "MP4" : "WebM"}
                </button>
              ))}
            </div>
          </div>
          <fieldset disabled={working} className="grid-two">
            <label>
              Resolution
              <Select
                value={side}
                onChange={(s) => {
                  setSide(+s);
                  clear();
                }}
                label="Video resolution"
              >
                {[640, 960, 1280, 1920, 2560, 3840].map((n) => {
                  const { width, height } = frameSize(p, n);
                  return (
                    <option key={n} value={n}>
                      {width} × {height}
                    </option>
                  );
                })}
              </Select>
            </label>
            <label>
              Frame rate
              <Select
                label="Frame rate"
                value={fps}
                onChange={(s) => {
                  setFps(+s);
                  clear();
                }}
              >
                {[24, 25, 30, 48, 60].map((n) => (
                  <option key={n} value={n}>
                    {n} fps
                  </option>
                ))}
              </Select>
            </label>
          </fieldset>
          <p>
            {support
              ? canExport
                ? "One " +
                  p.duration +
                  "-second loop · " +
                  p.duration * fps +
                  " frames. Live ripples are excluded."
                : "Your browser cannot encode either format at these settings. Try a smaller resolution or another browser."
              : "Checking video encoders…"}
          </p>
        </>
      ) : tab === "Web player" ? (
        <>
          <p>
            Download a self-contained HTML player. Click, tap or press Space to
            pause. Move the pointer or drag to stir the grain.
          </p>
          <h3>Embed on your site</h3>
          <p>
            Place the HTML file beside your webpage and paste this snippet into
            the page.
          </p>
          <textarea
            readOnly
            aria-label="Embed code"
            rows={4}
            value={embed(p)}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            className="secondary"
            onClick={async () => {
              clear();
              try {
                await navigator.clipboard.writeText(embed(p));
                done("Embed code copied");
              } catch {
                warn("Select and copy the code above.");
              }
            }}
          >
            <Copy />
            Copy embed code
          </button>
        </>
      ) : (
        <p>
          Reopen your editable .optix file in My projects. It contains your
          source artwork, palette, grain seed, placement and motion settings.
        </p>
      )}
      {working ? (
        <>
          <progress max={1} value={progress!} />
          <div className="between">
            <span>Rendering {Math.round(progress! * 100)}%</span>
            <button
              className="secondary"
              onClick={() => abort.current?.abort()}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <button disabled={!canExport} className="primary" onClick={run}>
          <Download />
          Download{" "}
          {tab === "Video"
            ? format === "mp4"
              ? "MP4"
              : "WebM"
            : tab === "Project"
              ? ".optix"
              : "HTML player"}
        </button>
      )}
      {error && <p className="warning">{error}</p>}
      {success && (
        <p className="row success">
          <Check size={14} />
          {success}
        </p>
      )}
    </Dialog>
  );
}
