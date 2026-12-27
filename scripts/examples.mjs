import { createServer } from "vite";
import { writeFile, mkdir } from "node:fs/promises";
const server = await createServer({
  appType: "custom",
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { newProject, preset } = await server.ssrLoadModule("/src/model.ts");
  // Match the colors of the original motion studies and video exports.
  const { classics: palettes } =
    await server.ssrLoadModule("/src/gradients.ts");
  const { webPage } = await server.ssrLoadModule("/src/download.ts");
  await mkdir("examples", { recursive: true });
  const project = {
    ...newProject(),
    layers: [{ ...preset("flight"), cycles: 2, beats: 3, amount: 14 }],
    title: "Flight",
    palette: palettes[1],
    grain: 3.4,
    scatter: 18,
    contrast: 68,
  };
  await writeFile("examples/Flight.optix", JSON.stringify(project, null, 2));
  await writeFile("examples/Flight.html", webPage(project));
  const swim = {
    ...newProject("swim"),
    title: "Swim",
    layers: [{ ...preset("swim"), beats: 5, amount: 17 }],
    palette: palettes[4],
    grain: 3.1,
    scatter: 14,
    contrast: 72,
  };
  await writeFile("examples/Swim.optix", JSON.stringify(swim, null, 2));
  await writeFile("examples/Swim.html", webPage(swim));
  for (const [kind, title, palette] of [
    ["dog", "Dog", palettes[3]],
    ["horse", "Horse", palettes[2]],
  ]) {
    const scene = {
      ...newProject(kind),
      title,
      palette,
      grain: 3.1,
      scatter: 15,
      contrast: 72,
    };
    await writeFile(
      "examples/" + title + ".optix",
      JSON.stringify(scene, null, 2),
    );
    await writeFile("examples/" + title + ".html", webPage(scene));
  }
  const prism = {
    ...newProject(),
    title: "Prism study",
    palette: {
      name: "Prism",
      angle: 15,
      stops: ["#11124b", "#5358ec", "#fc681d", "#95e4cb", "#eef2c1"].map(
        (hex, i) => ({
          hex,
          at: [0, 33, 63, 67, 100][i],
          weight: i === 2 ? 10 : 22.5,
        }),
      ),
    },
  };
  await writeFile("examples/Prism.optix", JSON.stringify(prism, null, 2));
  await writeFile("examples/Prism.html", webPage(prism));
  const study = {
    ...prism,
    title: "In motion",
    layers: [
      {
        ...preset("type"),
        text: "IN\nMOTION",
        align: "left",
        spacing: 0.88,
        scale: 0.5,
        x: -0.17,
        y: -0.05,
      },
      {
        ...preset("spark"),
        x: 0.27,
        y: -0.2,
        scale: 0.32,
        insideDir: 6,
        motion: "Rotate",
      },
      {
        ...preset("type"),
        text: "02",
        scale: 0.17,
        x: 0.25,
        y: 0.26,
        insideDir: 2,
        motion: "Pulse",
      },
    ],
  };
  await writeFile("examples/In-motion.optix", JSON.stringify(study, null, 2));
} finally {
  await server.close();
}
