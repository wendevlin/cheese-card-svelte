import { dirname, relative, resolve } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import pkg from "./package.json" with { type: "json" };
import { shadowRootCss } from "./shadow-root-css.ts";
import { isTranslationsChunk, translationsChunkName, translationsPlugin } from "./translations-plugin.ts";

const ENTRY = "cheese-card-svelte.js";
const SRC = resolve(import.meta.dirname, "src");

// Modes:
// - production (`vite build`): dist/, the entry point and its chunks, for the zip
// - development (`bun run dev`): like production, unminified, rebuilt on change
export default defineConfig(({ mode }) => {
  const dev = mode === "development";

  return {
    plugins: [translationsPlugin("src/translations"), tailwindcss(), svelte()],
    resolve: { alias: { $lib: "/src/lib" } },
    // The cards load their CSS into shadow roots, see shadow-root-css.ts.
    css: { postcss: { plugins: [shadowRootCss()] } },
    define: {
      __CARD_VERSION__: JSON.stringify(pkg.version),
      "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
    },
    build: {
      outDir: "dist",
      emptyOutDir: true,
      minify: !dev,
      sourcemap: dev,
      // A library build: no index.html, and dynamic imports load relative to
      // the importing chunk, so the card works from any folder.
      lib: {
        entry: "src/index.ts",
        formats: ["es"],
        fileName: () => ENTRY,
      },
      rolldownOptions: {
        output: {
          // The cards, their editors and every language × section × part of
          // the translations are dynamic imports, so they become chunks. They
          // mirror src/: chunks/cards/temperature/card-<hash>.js,
          // chunks/translations/de-temperature-card-<hash>.js; shared code sits
          // in chunks/. Releases ship dist/ as one zip, see
          // .github/workflows/release.yml.
          // Vite keeps whitespace in ES libraries; this is a card, not a library.
          minify: !dev,
          chunkFileNames: ({ facadeModuleId }) => {
            if (isTranslationsChunk(facadeModuleId)) {
              return `chunks/translations/${translationsChunkName(facadeModuleId!)}-[hash].js`;
            }
            const dir = facadeModuleId?.startsWith(SRC) ? relative(SRC, dirname(facadeModuleId)) : "";
            return dir ? `chunks/${dir}/[name]-[hash].js` : "chunks/[name]-[hash].js";
          },
        },
      },
    },
  };
});
