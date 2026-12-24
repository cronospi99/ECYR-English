import { defineConfig } from "vite";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** What the `?perf=1` report calls this build: a digest of the sources, so the same code has the
 *  same name wherever it is built. */
const digest = createHash("sha1");
for (const f of (readdirSync(resolve(__dirname, "src"), { recursive: true }) as string[]).filter((n) => n.endsWith(".ts")).sort()) digest.update(readFileSync(join(__dirname, "src", f)));

// ECYR rebuild: two games from one build — Da World (index.html) and Taxi Rush
// (taxi.html) share the engine, the city, the people and the surfaces.
export default defineConfig({
  base: "./",
  server: { host: true, port: 5173 },
  define: { __DW_BUILD__: JSON.stringify(digest.digest("hex").slice(0, 10)) },
  build: {
    target: "es2022",
    outDir: "dist",
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        taxi: resolve(__dirname, "taxi.html"),
      },
    },
  },
});
