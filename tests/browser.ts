import {
  newProject,
  preset,
  kinds,
  palettes,
  readProject,
  type Project,
} from "../src/model";
import { classics, gradientShapes, randomGradient } from "../src/gradients";
import { Renderer } from "../src/engine/renderer";
import {
  loadImage,
  textArt,
  artworkFor,
  bitmap,
  drawArt,
  aspectOf,
  importArt,
} from "../src/engine/art";
import { support, encode } from "../src/video";
const out = (msg: string) =>
  (document.querySelector("pre")!.textContent += msg + "\n");
const main = document.querySelector("main")!;
const animals = ["flight", "swim", "dog", "horse"] as const;
function assert(ok: boolean, name: string) {
  if (!ok) throw Error(name);
  out("PASS  " + name);
}
function snapshot(el: HTMLCanvasElement | HTMLVideoElement | OffscreenCanvas) {
  const c = bitmap(640, 480);
  c.getContext("2d")!.drawImage(el, 0, 0, 640, 480);
  return c;
}
const pixels = (c: HTMLCanvasElement) =>
  c.getContext("2d")!.getImageData(0, 0, 640, 480);
const match = (a: HTMLCanvasElement, b: HTMLCanvasElement) => {
  const x = pixels(a).data,
    y = pixels(b).data;
  return x.every((v, i) => y[i] === v);
};
async function check() {
  const canvas = bitmap(640, 480),
    r = new Renderer(canvas);
  const options = await support(newProject(), 640, 30);
  out("Encoder support " + JSON.stringify(options));
  const formats = (["mp4", "webm"] as const).filter((f) => options[f]);
  for (const kind of ["type", ...animals, "layers"] as const) {
    const p = {
      ...newProject(),
      layers:
        kind === "layers"
          ? [
              { ...preset("type"), text: "ON\nAIR", scale: 0.47, x: -0.18 },
              { ...preset("spark"), x: 0.23, scale: 0.39, insideDir: 6 },
            ]
          : [preset(kind)],
      duration: 2,
      outside: 0,
    };
    const art = await artworkFor(p);
    r.render(p, 0, art);
    const still = snapshot(canvas);
    r.render(p, p.duration, art);
    assert(
      match(still, snapshot(canvas)),
      kind + " · identical loop endpoints",
    );
    r.render(p, 1 / 30, art);
    const d = pixels(still),
      next = pixels(snapshot(canvas));
    let count = 0;
    for (let i = 0; i < d.data.length; i += 4) {
      const moved = d.data[i] !== next.data[i];
      if (moved) count++;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = moved ? 255 : 0;
    }
    assert(count > 5000 && count < 200000, kind + " · localized motion");
    const delta = bitmap(640, 480);
    delta.getContext("2d")!.putImageData(d, 0, 0);
    const row = document.createElement("div");
    row.append(still, delta);
    main.append(row);
    for (const format of formats) {
      const data = await encode(
        p,
        format,
        640,
        30,
        new AbortController().signal,
        () => {},
      );
      const video = document.createElement("video");
      video.controls = true;
      video.muted = true;
      video.loop = true;
      video.src = URL.createObjectURL(data);
      row.append(video);
      await new Promise<void>((res, rej) => {
        video.onloadeddata = () => res();
        video.onerror = () => rej(Error("video decode"));
      });
      assert(
        Math.abs(video.duration - 2) < 0.01,
        kind +
          " · " +
          format +
          " decoded " +
          data.size +
          " bytes, duration " +
          video.duration +
          " s",
      );
      await verifyVideo(video, kind, format, data, still);
    }
  }
  await images(r, canvas);
  animalMotion(r, canvas);
  await checkLayers(r, canvas);
  r.dispose();
  await playerTest();
  out("ALL CHECKS COMPLETE");
}
check().catch((e) => out("FAIL  " + e.stack));

import { webPage } from "../src/download";
import { Playback } from "../src/engine/playback";
const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
import { Input, ALL_FORMATS, BlobSource, CanvasSink } from "mediabunny";
async function verifyVideo(
  video: HTMLVideoElement,
  kind: string,
  format: string,
  data: Blob,
  reference: HTMLCanvasElement,
) {
  const input = new Input({
    source: new BlobSource(data),
    formats: ALL_FORMATS,
  });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw Error("missing video track");
  const sink = new CanvasSink(track, { poolSize: 2 });
  let count = 0,
    first = new Uint8ClampedArray(),
    second = new Uint8ClampedArray();
  let delta = 0,
    light = 0;
  for await (const frame of sink.canvases()) {
    if (Math.abs(frame.timestamp - count / 30) > 0.001)
      throw Error("incorrect frame timestamp " + frame.timestamp);
    if (count === 0) {
      first = pixels(snapshot(frame.canvas)).data;
      const src = pixels(reference).data;
      for (let i = 1; i < src.length; i += 4) {
        delta += Math.abs(src[i] - first[i]);
        light += first[i];
      }
      delta /= 640 * 480;
      light /= 640 * 480;
    }
    if (count === 1) second = pixels(snapshot(frame.canvas)).data;
    count++;
  }
  input.dispose();
  out(
    format +
      " · first frame mean green " +
      light.toFixed(1) +
      ", mean error " +
      delta.toFixed(1),
  );
  assert(
    count === 60 && delta < 25,
    format + " 60 frames at 30 fps, including frame zero",
  );
  const mean = (x: number, y: number, w: number, h: number) => {
    let sum = 0;
    for (let i = x; i < x + w; i++)
      for (let j = y; j < y + h; j++) {
        const index = (i + j * 640) * 4 + 1;
        sum += Math.abs(first[index] - second[index]);
      }
    return sum / (w * h);
  };
  const background = mean(0, 0, 640, 60),
    subject = mean(125, 222, 390, 45);
  assert(
    background < 10 && subject > background + 3,
    format +
      " · " +
      kind +
      " decoded motion contrast " +
      subject.toFixed(1) +
      " vs " +
      background.toFixed(1),
  );
  if (kind === "layers")
    assert(
      mean(130, 135, 210, 100) > 5 && mean(415, 195, 110, 98) > 5,
      format + " shows both multiline text and the graphic",
    );
  video.currentTime = 0;
  await video.play();
}
function animalMotion(engine: Renderer, canvas: HTMLCanvasElement) {
  for (const kind of animals) {
    const p = newProject(kind);
    const l = p.layers[0];
    l.motion = "Fixed";
    p.outside = l.inside = 0;
    const at = (time: number) => {
      engine.render(p, time);
      return snapshot(canvas);
    };
    const original = at(0.75);
    l.beats = 2;
    assert(
      !match(original, at(0.75)),
      kind + " · beat edits update a paused frame",
    );
    const forward = at(1.5);
    l.reverse = true;
    assert(
      match(forward, at(p.duration - 1.5)),
      kind + " · reverse follows the same poses",
    );
    l.animate = false;
    assert(match(at(0), at(1.03)), kind + " · shape animation can be frozen");

    // Check each silhouette before grain and drift. Sample the edges and
    // compare the area around the head with the moving parts of the body.
    const w = 240,
      h = Math.round(w / aspectOf(kind));
    const c = bitmap(w, h).getContext("2d", { willReadFrequently: true })!;
    let contacts = 0,
      airborne = 0;
    const ground = Math.round(((kind === "dog" ? 520 : 700) * w) / 1000);
    let cropped = false,
      maxJump = 0;
    const low = [h, h, h],
      high = [0, 0, 0];
    let previous: Uint8ClampedArray | undefined;
    const n = 180;
    for (let frame = 0; frame <= n; frame++) {
      drawArt(c, kind, (2 * Math.PI * (frame % n)) / n, 4);
      const data = c.getImageData(0, 0, w, h).data;
      let jump = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const j = (y * w + x) * 4 + 3;
          const ink = data[j] >= 128;
          if (previous && ink !== previous[j] >= 128) jump++;
          if (ink && (x === 0 || x === w - 1 || y === 0 || y === h - 1))
            cropped = true;
        }
      maxJump = Math.max(maxJump, jump);
      previous = data;
      if (kind === "dog" || kind === "horse") {
        let feet = 0,
          planted = false;
        for (let x = 0; x < w; x++) {
          const touching = data[((ground - 2) * w + x) * 4 + 3] >= 128;
          if (touching && !planted) feet++;
          planted = touching;
        }
        if (feet >= 2) contacts++;
        if (!feet) airborne++;
        continue;
      }
      [0.14, 0.49, 0.88].forEach((s, k) => {
        const x = Math.round(s * w);
        for (let y = 0; y < h; y++)
          if (data[(y * w + x) * 4 + 3] >= 128) {
            low[k] = Math.min(low[k], y);
            high[k] = Math.max(high[k], y);
            break;
          }
      });
    }
    const range = high.map((v, i) => v - low[i]);
    assert(
      !cropped && maxJump < w * h * 0.12,
      kind + " · full stroke stays in frame with no jumps across the seam",
    );
    if (kind === "dog" || kind === "horse") {
      assert(
        contacts > n * 0.1 && airborne > n * 0.05,
        kind + " · alternates planted pairs with airborne recovery",
      );
    } else
      assert(
        range[0] > h * 0.08 &&
          range[1] > h * 0.08 &&
          Math.max(range[0], range[1]) > range[2] * 2,
        kind + " · the head stays steadier than the tail and body",
      );
  }
}
// Keep a full-resolution comparison of the actual WebGL fields for visual review.
async function paletteSheet(
  render: (p: Project) => Promise<HTMLCanvasElement>,
) {
  const columns = 4,
    rows = Math.ceil(palettes.length / columns);
  const sheet = bitmap(columns * 464 + 40, rows * 414 + 30);
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#171819";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (const [i, palette] of palettes.entries()) {
    const x = 32 + (i % columns) * 464,
      y = 32 + Math.floor(i / columns) * 414;
    const image = await render({ ...newProject(), palette });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, 440, 330, 10);
    ctx.clip();
    ctx.drawImage(image, x, y, 440, 330);
    ctx.restore();
    ctx.fillStyle = "#f7f6f0";
    ctx.font = "500 25px system-ui";
    ctx.fillText(palette.name, x, y + 367);
    ctx.fillStyle = "#b7b9b8";
    ctx.font = "21px system-ui";
    ctx.textAlign = "right";
    ctx.fillText(palette.shape ?? "Wave", x + 440, y + 367);
    ctx.textAlign = "left";
  }
  const link = document.createElement("a");
  link.download = "Optix-gradients.jpg";
  link.title = "Download gradient sheet";
  const preview = new Image();
  preview.alt = "Optix gradients";
  preview.style.width = "100%";
  link.append(preview);
  sheet.toBlob(
    (blob) => {
      if (blob) preview.src = link.href = URL.createObjectURL(blob);
    },
    "image/jpeg",
    0.96,
  );
  main.prepend(link);
}
async function images(r: Renderer, c: HTMLCanvasElement) {
  const render = async (p: Project, time = 0.38) => {
    r.render(p, time, await artworkFor(p));
    return snapshot(c);
  };
  for (const k of kinds.slice(0, -1)) {
    const p = {
      ...newProject(),
      layers: [{ ...preset(k), cycles: 5, reverse: true }],
    };
    const x = await render(p, 0),
      y = await render(p, p.duration);
    if (!match(x, y) || match(x, await render(p, 0.07)))
      throw Error("loop " + k);
  }
  out("PASS  all presets animate and loop with reversed cycles");
  await paletteSheet(render);
  const gradientProject = {
    ...newProject(),
    palette: randomGradient(palettes[0], () => 0.45),
  };
  const gradientFrame = await render(gradientProject);
  const player = JSON.parse(
    webPage(gradientProject).match(/id="scene">([^<]+)</)![1],
  );
  assert(
    match(gradientFrame, await render(player.project)),
    "random gradient survives web export",
  );
  const plain = { ...gradientProject, scatter: 0, contrast: 0 };
  const shapes = await Promise.all(
    gradientShapes.map((shape) =>
      render({ ...plain, palette: { ...plain.palette, shape } }),
    ),
  );
  assert(
    shapes.every((frame, i) =>
      shapes.slice(0, i).every((other) => !match(frame, other)),
    ),
    "each gradient shape changes the field",
  );
  for (const [i, shape] of gradientShapes.entries()) {
    const next = await render(
      { ...plain, palette: { ...plain.palette, shape } },
      1.25,
    );
    assert(
      match(next, shapes[i]),
      shape + " · gradient stays fixed across the moving mask",
    );
  }
  const sw = {
    ...newProject("type"),
    scatter: 0,
    palette: structuredClone(classics[0]),
  };
  const x = await render(sw);
  assert(
    match(
      x,
      await render({ ...sw, palette: { ...sw.palette, shape: "Wave" } }),
    ),
    "legacy palettes render the original wave",
  );
  sw.palette.stops[2].weight = 90;
  assert(match(x, await render(sw)), "zero scatter ignores weights");
  sw.scatter = 100;
  const y = await render(sw);
  sw.palette.stops[3].at = 6;
  assert(
    match(
      y,
      await render({ ...sw, palette: { ...sw.palette, shape: "Pools" } }),
    ),
    "full scatter ignores gradient shape and placement",
  );
  const q = { ...sw, contrast: 0, scatter: 40 };
  q.palette.stops.forEach((s, i) => {
    s.weight = [3, 3, 3, 1][i];
    s.at = [0, 33, 67, 100][i];
  });
  const scatter = pixels(await render(q)).data;
  let coral = 0,
    discrete = 0;
  const values = q.palette.stops.map((s) => parseInt(s.hex.slice(1), 16));
  for (let i = 0; i < scatter.length; i += 4) {
    const code = scatter[i] * 65536 + scatter[i + 1] * 256 + scatter[i + 2];
    if (code === values[3]) coral++;
    if (values.includes(code)) discrete++;
  }
  // Use positions outside the ramp's terminal plateaus for the statistical test.
  const noPlateau = {
    ...q,
    palette: {
      ...q.palette,
      stops: q.palette.stops.map((s, i) => ({ ...s, at: [0, 25, 70, 100][i] })),
    },
  };
  const full = pixels(await render({ ...noPlateau, scatter: 100 })).data;
  const gradient = pixels(await render({ ...noPlateau, scatter: 0 })).data;
  const mix = pixels(await render(noPlateau)).data;
  let random = 0,
    total = 0,
    accent = 0;
  for (let i = 0; i < mix.length; i += 4) {
    const val = (v: Uint8ClampedArray) =>
      v[i] * 65536 + v[i + 1] * 256 + v[i + 2];
    if (values.includes(val(gradient))) continue;
    total++;
    if (val(mix) === val(full)) random++;
    if (val(mix) === values[3]) accent++;
  }
  assert(
    coral > 0 &&
      discrete > 0 &&
      Math.abs(random / total - 0.4) < 0.012 &&
      Math.abs(accent / total - 0.04) < 0.006,
    "weighted blend · " +
      ((100 * random) / total).toFixed(1) +
      "% scatter, " +
      ((100 * accent) / total).toFixed(1) +
      "% accent",
  );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="red" fill-rule="evenodd" d="M10 10H90V90H10Z M30 30V70H70V30Z"/></svg>';
  const png = bitmap(96, 96),
    ctx = png.getContext("2d")!;
  ctx.fillRect(10, 10, 76, 76);
  ctx.clearRect(30, 30, 36, 36);
  const blob = await new Promise<Blob>((resolve) =>
    png.toBlob((d) => resolve(d!)),
  );
  for (const file of [
    new File([svg], "square.svg"),
    new File([blob], "square.png"),
  ]) {
    const p = {
      ...newProject(),
      layers: [{ ...preset("upload"), asset: await importArt(file) }],
      outside: 0,
    };
    const a = await render(p, 0);
    const copy = readProject(JSON.parse(JSON.stringify(p)));
    assert(
      match(a, await render(copy, 0)),
      file.name + " exact portable project round trip",
    );
    const aa = pixels(a).data,
      bb = pixels(await render(copy, 0.16)).data;
    const moves = (x: number) => {
      let changed = 0;
      for (let i = x; i < x + 12; i++)
        if (aa[4 * (640 * 240 + i)] !== bb[4 * (640 * 240 + i)]) changed++;
      return changed;
    };
    assert(
      moves(313) === 0 && moves(167) > 8,
      file.name + " hole kept transparent",
    );
  }
  const row = document.createElement("div");
  for (const grain of [1, 2.7, 12])
    row.append(await render({ ...newProject("type"), grain }));
  main.append(row);
  const cols = kinds.length - 1;
  const sheet = bitmap(cols * 180, 180 * (1 + animals.length));
  sheet.style.width = "92vw";
  for (let row = 0; row <= animals.length; row++) {
    for (let col = 0; col < cols; col++) {
      const kind = row === 0 ? kinds[col] : animals[row - 1];
      const tile = bitmap(180, Math.round(180 / aspectOf(kind)));
      const beats = preset(kind).beats;
      drawArt(
        tile.getContext("2d")!,
        kind,
        row === 0 ? 0 : (col * 2 * Math.PI) / (cols * beats),
        beats,
      );
      sheet
        .getContext("2d")!
        .drawImage(tile, col * 180, row * 180 + (180 - tile.height) / 2);
    }
  }
  main.append(sheet);
  const p = {
    ...newProject(),
    layers: [{ ...preset("sphere"), inside: 0, animate: false }],
    outside: 0,
  };
  const preview = bitmap(640, 480);
  preview.style.cssText =
    "width:640px;height:480px;position:fixed;left:-2000px;top:0";
  document.body.append(preview);
  const live = new Playback(preview, p, []);
  live.play(true);
  await wait(80);
  const before = snapshot(preview);
  const touch = (name: string, x: number) =>
    preview.dispatchEvent(
      new PointerEvent(name, {
        pointerId: 12,
        isPrimary: true,
        pointerType: "touch",
        button: 0,
        clientX: x - 2000,
        clientY: 200,
      }),
    );
  touch("pointerdown", 50);
  touch("pointermove", 280);
  touch("pointerup", 280);
  await wait(100);
  assert(
    live.running && !match(before, snapshot(preview)),
    "touch drag ripples without toggling",
  );
  touch("pointerdown", 250);
  touch("pointerup", 250);
  const paused = snapshot(preview);
  touch("pointerdown", 35);
  touch("pointermove", 225);
  touch("pointerup", 225);
  await wait(110);
  assert(
    !live.running && match(paused, snapshot(preview)),
    "tap freezes the ripple and ignores new gestures",
  );
  touch("pointerdown", 200);
  touch("pointerup", 200);
  await wait(100);
  assert(
    live.running && !match(paused, snapshot(preview)),
    "ripple resumes after second tap",
  );
  live.dispose();
  preview.remove();
}
async function playerTest() {
  const frame = document.createElement("iframe");
  const p = {
    ...newProject(),
    layers: [
      { ...preset("type"), text: "TEST\nTHESE", scale: 0.45, x: -0.2 },
      { ...preset("spark"), x: 0.25, scale: 0.35 },
      { ...preset("type"), text: "TWO", scale: 0.2, y: 0.32 },
    ],
    title: "Demo <title>",
  };
  frame.srcdoc = webPage(p);
  main.append(frame);
  await new Promise<void>((res) => (frame.onload = () => res()));
  await wait(100);
  const doc = frame.contentDocument!,
    canvas = doc.querySelector("canvas")!;
  assert(
    canvas.width > 0 &&
      doc.querySelector("output")!.textContent === "" &&
      doc.title === p.title,
    "self-contained player loads inside iframe",
  );
  if (canvas.getAttribute("aria-label") === "Play animation") canvas.click();
  canvas.click();
  const frozen = snapshot(canvas);
  await wait(110);
  assert(
    canvas.getAttribute("aria-label") === "Play animation" &&
      match(frozen, snapshot(canvas)),
    "iframe click holds exact frame",
  );
  frame.contentWindow!.dispatchEvent(
    new KeyboardEvent("keydown", { code: "Space" }),
  );
  await wait(100);
  assert(
    canvas.getAttribute("aria-label") === "Pause animation" &&
      !match(frozen, snapshot(canvas)),
    "iframe Space resumes motion",
  );
}

async function checkLayers(renderer: Renderer, canvas: HTMLCanvasElement) {
  const text = { ...preset("type"), text: "BLOCK\nII", scale: 0.44, x: -0.23 };
  const narrow = textArt(text),
    wide = textArt({ ...text, text: "BLOCK\n\nII" });
  assert(wide.height > narrow.height * 1.25, "empty lines add space");
  const top = textArt({ ...text, align: "left" }),
    right = textArt({ ...text, align: "right" });
  function horizontalCenter(c: HTMLCanvasElement) {
    const s = c
      .getContext("2d")!
      .getImageData(0, Math.floor(c.height * 0.8), c.width, 1).data;
    let total = 0,
      n = 0;
    for (let i = 3; i < s.length; i += 4)
      if (s[i]) {
        n++;
        total += i / 4;
      }
    return total / (n * c.width);
  }
  assert(
    horizontalCenter(top) < 0.35 && horizontalCenter(right) > 0.65,
    "independent line alignment",
  );
  const art = await importArt(
    new File(
      [
        '<svg width="200" height="200" xmlns="http://www.w3.org/2000/svg"><circle cx="100" cy="100" r="90"/></svg>',
      ],
      "disc.svg",
    ),
  );
  const layers = [
    text,
    {
      ...preset("upload"),
      asset: art,
      x: 0.24,
      y: -0.17,
      scale: 0.31,
      insideDir: 2,
    },
    {
      ...preset("type"),
      x: 0.26,
      y: 0.18,
      scale: 0.27,
      text: "WAVE",
      insideDir: 6,
    },
  ];
  const p = { ...newProject(), layers, outside: 0 };
  const render = async (scene: Project) => {
    renderer.render(scene, 0.7, await artworkFor(scene));
    return snapshot(canvas);
  };
  const original = await render(p);
  assert(
    match(original, await render(readProject(JSON.parse(JSON.stringify(p))))),
    "layered file recreates the same frame",
  );
  assert(
    match(original, await render({ ...p, selected: 2 })),
    "selection has no effect on the illusion",
  );
  for (let i = 0; i < 3; i++) {
    const hidden = layers.map((l, j) => ({ ...l, visible: i !== j }));
    assert(
      !match(original, await render({ ...p, layers: hidden })) &&
        match(
          await render({ ...p, layers: hidden }),
          await render({ ...p, layers: layers.filter((_, j) => i !== j) }),
        ),
      "independent object " + (i + 1),
    );
  }
  const html = webPage(p);
  const scene = JSON.parse(html.match(/id="scene">([^<]+)</)![1]);
  const baked = await Promise.all(scene.masks.map((s: string) => loadImage(s)));
  renderer.render(scene.project, 0.7, baked);
  assert(
    match(original, snapshot(canvas)) && !html.includes(art.data),
    "player includes every prepared mask and omits the source upload",
  );
  // Replicate insertion above a preset while the previous text bitmap exists.
  const spark = { ...preset("spark"), x: 0.25, scale: 0.3 };
  const insert = { ...p, layers: [text, spark, layers[2]] };
  const fresh = await render(insert);
  await render({ ...p, layers: [spark, layers[2]] });
  renderer.render(
    insert,
    0.7,
    await artworkFor({ ...p, layers: [spark, layers[2]] }),
  );
  assert(
    match(fresh, await render(insert)),
    "inserting text above a preset keeps its graphic intact",
  );
  const overlap = {
    ...p,
    layers: [
      { ...layers[1], insideDir: 4 },
      { ...layers[1], insideDir: 0 },
    ],
  };
  const masks = await artworkFor(overlap);
  assert(
    match(
      await render(overlap),
      await render({ ...overlap, layers: overlap.layers.slice(0, 1) }),
    ),
    "front object determines flow at overlap",
  );
  renderer.render(overlap, 0.7, masks, true);
  assert(
    renderer.pick(overlap, masks, 0.7, 0.74, 0.33) === 0 &&
      renderer.pick(overlap, masks, 0.7, 0.01, 0.01) === -1,
    "pointer selects topmost ink and ignores empty space",
  );
}
