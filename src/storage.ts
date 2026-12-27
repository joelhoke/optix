import {
  newProject,
  readProject,
  readPalette,
  type Palette,
  type Project,
} from "./model";
import { loadImage } from "./engine/art";
export type RecordData = { id: string; p: Project; modified: number };
export function createRecord(p = newProject()): RecordData {
  return {
    id:
      crypto.randomUUID?.() ??
      crypto.getRandomValues(new Uint32Array(4)).join("-"),
    p,
    modified: Date.now(),
  };
}
let dbReady: Promise<IDBDatabase> | undefined;
function database() {
  return (dbReady ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("optix.studio", 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("projects", { keyPath: "id" });
      open.result.createObjectStore("prefs");
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(Error("Local project storage is blocked."));
  }));
}
async function load<T>(store: string, key?: string) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const data = db.transaction(store).objectStore(store);
    const request = key ? data.get(key) : data.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function save(record: RecordData) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["projects", "prefs"], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore("projects").put(record);
    tx.objectStore("prefs").put(record.id, "current");
  });
}
export async function initial() {
  const key = await load<string>("prefs", "current");
  if (key) {
    const record = await load<RecordData>("projects", key);
    if (record) return { ...record, p: readProject(record.p) };
  }
  return createRecord();
}
export async function projects() {
  return (await load<RecordData[]>("projects"))
    .map((item) => ({ ...item, p: readProject(item.p) }))
    .sort((a, b) => b.modified - a.modified);
}
export async function removeProject(id: string) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("projects", "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore("projects").delete(id);
  });
}
export function personalPalettes(): Palette[] {
  try {
    return JSON.parse(localStorage.getItem("optix.palettes") || "[]").map(
      readPalette,
    );
  } catch {
    return [];
  }
}
export function storePalettes(palettes: Palette[]) {
  localStorage.setItem("optix.palettes", JSON.stringify(palettes));
}
export async function openFile(file: File) {
  try {
    const p = readProject(JSON.parse(await file.text()));
    for (const l of p.layers) if (l.asset) await loadImage(l.asset.mask);
    return createRecord(p);
  } catch {
    throw Error("Could not open this project. Choose a valid .optix file.");
  }
}
