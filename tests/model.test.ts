import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classics, gradientShapes, randomGradient } from "../src/gradients.ts";
import {
  frameSize,
  kinds,
  motions,
  newProject,
  palette,
  palettes,
  pose,
  preset,
  phaseFor,
  insertLayers,
  duplicateLayer,
  removeLayer,
  moveLayer,
  ratio,
  ratios,
  readPalette,
  readProject,
  sorted,
} from "../src/model.ts";

test("all presets preserve the selected colors, grain and duration", () => {
  const p = {
    ...newProject(),
    palette: palettes[1],
    duration: 12,
    scatter: 72,
    grain: 3.4,
  };
  for (const kind of kinds.slice(0, -1)) {
    const next = { ...p, layers: [preset(kind)] };
    assert.equal(next.palette, p.palette);
    assert.deepEqual([next.scatter, next.grain, next.duration], [72, 3.4, 12]);
    assert.deepEqual(readProject(JSON.parse(JSON.stringify(next))), next);
  }
});
test("all motion modes return to the starting pose after a whole loop", () => {
  for (const motion of motions)
    for (const reverse of [false, true])
      for (const cycles of [1, 3, 5]) {
        const p = {
          ...preset("sphere"),
          motion,
          reverse,
          cycles,
          amount: 100,
          duration: 11,
        };
        const at = (seconds: number) =>
          pose(p, phaseFor({ ...newProject(), duration: 11 }, seconds));
        const start = at(0);
        assert.deepEqual(at(11), start);
        assert.deepEqual(at(-11), start);
        assert.deepEqual(at(11.5), at(0.5));
        if (motion === "Fixed") assert.deepEqual(at(0.5).x, p.x);
        else assert.notDeepEqual(at(0.5), start);
      }
});
test("output dimensions respect the aspect ratio and fit video encoders", () => {
  for (const shape of ratios)
    for (const long of [640, 960, 1280, 1920, 2560, 3840]) {
      const p = { ...newProject(), ratio: shape };
      const { width, height } = frameSize(p, long);
      assert.equal(Math.max(width, height), long);
      assert.equal((width % 2) + (height % 2), 0);
      assert.ok(Math.abs(width / height - ratio(p)) < 0.004);
    }
});
test("sorting a ramp leaves the input swatches in order", () => {
  const p = palette("Custom", ["#555555", "#999999", "#fff000"]);
  p.stops[0].at = 88;
  assert.deepEqual(
    sorted(p.stops).map((c) => c.at),
    [50, 88, 100],
  );
  assert.deepEqual(
    p.stops.map((c) => c.at),
    [88, 50, 100],
  );
  const copy = readPalette(p);
  copy.stops[0].weight = 88;
  assert.equal(p.stops[0].weight, 1);
});
test("Optix gradients are distinct from the classics and preserve their geometry", () => {
  const classicColors = new Set(
    classics.flatMap((p) => p.stops.map((s) => s.hex)),
  );
  assert.deepEqual(newProject().palette, palettes[0]);
  assert.deepEqual(
    new Set(palettes.map((p) => p.shape)),
    new Set(gradientShapes),
  );
  for (const p of [...palettes, ...classics]) {
    assert.deepEqual(readPalette(JSON.parse(JSON.stringify(p))), p);
    if (palettes.includes(p)) {
      assert.ok(p.stops.every((s) => !classicColors.has(s.hex)));
      assert.equal(
        p.stops.reduce((sum, s) => sum + s.weight, 0),
        100,
      );
    }
  }
});
test("rolling a gradient leaves the source intact and stores a complete editable result", () => {
  const project = newProject("horse");
  const original = structuredClone(palettes);
  const first = randomGradient(project.palette, () => 0);
  assert.deepEqual(project, newProject("horse"));
  assert.deepEqual(
    first,
    randomGradient(project.palette, () => 0),
  );
  const choices = new Set<string>();
  for (let i = 0; i <= 100; i++) {
    const next = randomGradient(project.palette, () => i / 101);
    assert.notEqual(project.palette.shape, next.shape);
    assert.equal(next.stops[0].at, 0);
    assert.equal(next.stops.at(-1)?.at, 100);
    assert.ok(next.stops.every((s, i, arr) => i === 0 || s.at > arr[i - 1].at));
    choices.add(next.stops.map((s) => s.hex).join());
    project.palette = next;
    assert.deepEqual(readProject(JSON.parse(JSON.stringify(project))), project);
  }
  assert.ok(choices.size > 60);
  first.stops[0].hex = "#ffffff";
  assert.deepEqual(palettes, original);
});
test("portable examples parse, round-trip and contain no external runtime links", () => {
  const study = JSON.parse(readFileSync("examples/In-motion.optix", "utf8"));
  assert.deepEqual(readProject(study), study);
  assert.equal(study.layers[0].text, "IN\nMOTION");
  assert.equal(study.layers.length, 3);
  for (const example of ["Flight", "Swim", "Dog", "Horse", "Prism"]) {
    const json = JSON.parse(
      readFileSync("examples/" + example + ".optix", "utf8"),
    );
    assert.deepEqual(readProject(json), json);
    const html = readFileSync("examples/" + example + ".html", "utf8");
    assert.doesNotMatch(html, /<(?:link|script|img) [^>]*(?:src|href)=/i);
    const scene = JSON.parse(html.match(/id="scene">([^<]+)</)![1]);
    assert.deepEqual(scene.project, {
      ...json,
      layers: json.layers.map((l: object) => ({ ...l, text: "", asset: null })),
    });
  }
});
test("dog and horse can keep different strides and placement in one project", () => {
  const project = newProject("dog");
  const mounted = { ...project, ...insertLayers(project, [preset("horse")]) };
  assert.deepEqual(
    mounted.layers.map((l) => [l.kind, l.beats, l.motion, l.animate]),
    [
      ["horse", 5, "Fixed", true],
      ["dog", 6, "Fixed", true],
    ],
  );
  mounted.layers[0].beats = 3;
  mounted.layers[1].reverse = true;
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(mounted))), mounted);
});
test("malformed projects are rejected before reaching the renderer", () => {
  const p = newProject();
  for (const invalid of [
    { version: 3 },
    { layers: [] },
    { selected: 1 },
    { grain: NaN },
    { duration: 0 },
    { interaction: -1 },
    { seed: 1.1 },
    { palette: { ...p.palette, shape: "unknown" } },
    ...[
      { scale: 90 },
      { beats: 1.5 },
      { beats: 0 },
      { beats: 7 },
      { insideDir: 8 },
      { inside: 0.1 },
      { kind: "upload" },
      { kind: "unknown" },
      { spacing: 2.1 },
      { align: "bad" },
      { asset: { mask: "https://example.org/mask.png" } },
    ].map((change) => ({ layers: [{ ...preset("type"), ...change }] })),
    { palette: { ...p.palette, stops: [] } },
    {
      palette: {
        ...p.palette,
        stops: p.palette.stops.map((c) => ({ ...c, weight: 0 })),
      },
    },
  ]) {
    assert.throws(() => readProject({ ...p, ...invalid }));
  }
});

test("old layered projects get a beat count and edits stay independent of drift", () => {
  const project = newProject("flight");
  project.layers.push(preset("swim"));
  const old = JSON.parse(JSON.stringify(project));
  for (const l of old.layers) delete l.beats;
  const copy = readProject(old);
  assert.deepEqual(copy, project);
  copy.layers[0].beats = 2;
  copy.layers[1].beats = 6;
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(copy))), copy);
  for (const [i, layer] of copy.layers.entries())
    assert.deepEqual(pose(layer, 0.41), pose(project.layers[i], 0.41));
});

test("legacy single-object saves and text migrate without changing motion or artwork", () => {
  const legacy = JSON.parse(
    readFileSync("tests/fixtures/flight-v1.optix", "utf8"),
  );
  const p = readProject(legacy);
  assert.deepEqual(p.palette, legacy.palette);
  assert.equal(p.version, 2);
  assert.deepEqual(p.layers, [{ ...preset("flight"), cycles: 2 }]);
  assert.equal(p.selected, 0);
  assert.equal(
    readProject({ ...legacy, kind: "type", text: "ONE\r\n\r\nTWO" }).layers[0]
      .text,
    "ONE\n\nTWO",
  );
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(p))), p);
});
test("object changes preserve the original, stack order and all line breaks", () => {
  const start = newProject();
  const word = {
    ...preset("type"),
    text: "LEFT\n\nRIGHT",
    font: "Mono" as const,
    align: "left" as const,
    spacing: 1.3,
  };
  const p = { ...start, ...insertLayers(start, [word, preset("bloom")]) };
  assert.equal(p.layers.length, 3);
  assert.equal(start.layers.length, 1);
  const dup = { ...p, ...duplicateLayer(p) };
  assert.notEqual(dup.layers[0], dup.layers[1]);
  assert.notEqual(dup.layers[0].x, dup.layers[1].x);
  dup.layers[0].text = "A\nB";
  assert.equal(p.layers[0].text, word.text);
  const down = { ...dup, ...moveLayer(dup, 3) };
  assert.equal(down.selected, 3);
  assert.equal(down.layers[3].text, "A\nB");
  assert.deepEqual(removeLayer(down).layers, p.layers);
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(down))), down);
});
