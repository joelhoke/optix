import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
// Bundle the same entry point and codecs with no network or cross-file dependency.
const result = await build({
  logLevel: "error",
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const js = result.output.find((o) => o.type === "chunk" && o.isEntry).code;
const css = result.output.find((o) => o.fileName.endsWith(".css")).source;
const logo = await readFile("optix.svg", "base64");
const app = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#171819"><link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${logo}">
<title>Optix · Grain studio</title><style>${css}</style></head>
<body><div id="root"></div><script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
await writeFile("dist/Optix.html", app);
console.log("Portable Studio built at dist/Optix.html");
