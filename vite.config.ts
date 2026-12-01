import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import pkg from "./package.json" with { type: "json" };
import { isTranslationsChunk, translationsChunkName, translationsPlugin } from "./translations-plugin.ts";

const ENTRY = "cheese-card-svelte.js";

// Modes:
// - production (`vite build`): dist/, the entry point and its chunks, for the zip
// - legacy (`vite build --mode legacy`): dist-legacy/, everything in one file,
//   for Marketplace and Home Assistant versions that can't install a zip
// - development (`bun run dev`): like production, unminified, rebuilt on change
export default defineConfig(({ mode }) => {
  const legacy = mode === "legacy";
  const dev = mode === "development";

  return {
    plugins: [translationsPlugin("src/translations"), tailwindcss(), svelte()],
    resolve: { alias: { $lib: "/src/lib" } },
    define: {
      __CARD_VERSION__: JSON.stringify(pkg.version),
      "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
    },
    build: {
      outDir: legacy ? "dist-legacy" : "dist",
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
          // The card, its editor and every language × part of the translations
          // are dynamic imports, so they become chunks: chunks/card-<hash>.js,
          // chunks/translations/de-card-<hash>.js, … Releases ship dist/ as
          // one zip, see .github/workflows/release.yml.
          // The legacy build inlines them: one bigger file that loads
          // everything up front, but works wherever a single .js file can be
          // installed.
          codeSplitting: !legacy,
          // Vite keeps whitespace in ES libraries; this is a card, not a library.
          minify: !dev,
          chunkFileNames: (chunk) =>
            isTranslationsChunk(chunk.facadeModuleId)
              ? `chunks/translations/${translationsChunkName(chunk.facadeModuleId!)}-[hash].js`
              : "chunks/[name]-[hash].js",
        },
      },
    },
  };
});
