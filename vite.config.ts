import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { buildSync } from "esbuild";
import { resolve } from "node:path";

// Bundle the visitor player as text. Exported HTML works offline, including from file://.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "optix-player",
      resolveId(id) {
        if (id === "virtual:optix-player") return "\0" + id;
      },
      load(id) {
        if (id !== "\0virtual:optix-player") return;
        const result = buildSync({
          entryPoints: ["src/player.ts"],
          bundle: true,
          format: "iife",
          write: false,
          target: "es2020",
          minify: true,
          metafile: true,
        });
        for (const file in result.metafile.inputs)
          this.addWatchFile(resolve(file));
        return "export default " + JSON.stringify(result.outputFiles[0].text);
      },
    },
  ],
});
