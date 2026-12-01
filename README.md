# cheese-card-svelte

A Home Assistant card that shows a cheese and its name (`custom:cheese-card`), built with [Svelte](https://svelte.dev) and the card of [shadcn-svelte](https://shadcn-svelte.com). A small example of a card released as a zip, next to [pokemon-card-lit](https://github.com/wendevlin/pokemon-card-lit).

```yaml
type: custom:cheese-card
cheese: gruyere # emmentaler, gruyere, appenzeller, raclette or tete_de_moine
show_name: false # defaults to true
```

Both options are in the visual editor. The card and its editor are in English and German.

## Installation

### Marketplace

1. In the Marketplace, select **Add from link** and enter the URL of this repository.
2. Download **Cheese Card (Svelte)** and reload the browser.

Every release has two assets:

- `cheese-card-svelte.zip`: named like the dashboard resource `cheese-card-svelte.js` (`filename` in `hacs.json`), so the Marketplace installs it instead of the legacy file and unpacks it into one folder. `cheese-card-svelte.js` at the root is the dashboard resource, the chunks it loads are in `chunks/`. The card's code only loads when a dashboard shows it.
- `cheese-card-svelte.js`: the legacy build, the same card in one file, for Marketplace and Home Assistant versions that can't install a zip. It loads everything up front.

Both install as `cheese-card-svelte.js`, so the dashboard resource is the same either way. A GitHub Action builds, tests and attaches both whenever a release is published.

### Manual

Unpack `cheese-card-svelte.zip` from a release (or copy `dist/` after `bun run build`) to `config/www/cheese-card-svelte/`, keeping the folders, and add `/local/cheese-card-svelte/cheese-card-svelte.js` as a dashboard resource of type JavaScript module.

Or copy only the legacy `cheese-card-svelte.js` from a release (or `dist-legacy/`) to the same place: one file, same resource.

## Development

```sh
bun install
bun run dev           # build to dist/ and rebuild on change
bun run build         # production build to dist/, legacy build to dist-legacy/
bun run package       # production builds, packed into release/
bun run test:release  # pack release/ and test both assets in Chrome
bun run check         # svelte-check and TypeScript
bun run lint          # Biome
```

The build (Vite) splits the card into chunks:

```
dist/
├── cheese-card-svelte.js           # entry point, registers the card (about 1 kB)
└── chunks/
    ├── card-<hash>.js              # loaded when a card is shown: Svelte, Tailwind CSS, the component
    ├── editor-<hash>.js            # loaded when the editor opens
    ├── language-<hash>.js          # shared by both
    └── translations/
        └── de-card-<hash>.js       # one per language and part
```

Chunks load relative to the entry point, so deploy all of `dist/` with its folders.

The legacy build in `dist-legacy/` is the same entry point without code splitting: `cheese-card-svelte.js` with the card, the editor and all translations inlined.

`test:release` installs each asset (the zip unpacked, the legacy file on its own), serves it under `/hacsfiles/cheese-card-svelte/` like the Marketplace, and in headless Chrome mounts the card in German (with a faked language context), hides the name and opens the editor. Any missing chunk or error fails it, and so does the legacy file loading anything besides itself. It needs Google Chrome, or a Chrome or Chromium at `CHROME_PATH`.

## How it works

- `src/index.ts` registers a small lazy element (`src/lib/lazy-card.ts`) without Svelte. The Svelte component in `src/CheeseCard.svelte` is mounted into its shadow root when the card is first shown (`src/card.ts`).
- Tailwind CSS is compiled into `src/app.css` and adopted by the shadow root. The variables of shadcn-svelte (`--card`, `--muted-foreground`, …) are mapped to the Home Assistant theme there, so the card follows light and dark mode. Tailwind's `@property` rules are registered in the document, since shadow roots ignore them.
- The language comes from Home Assistant's `hassInternationalization` context (`src/lib/language.ts`), the editor's from `<html lang>`.
- `src/translations/<language>.json` holds the strings of the card and the editor. `translations-plugin.ts` splits them into one chunk per language and part.
- The visual editor is a form schema (`getConfigForm()`, `src/editor.ts`), so it needs no editor element.

## shadcn-svelte

The components in `src/lib/components/ui/` come from shadcn-svelte (style Vega) and are kept in the project, like `shadcn-svelte add` does. `components.json` is set up for adding more:

```sh
bunx shadcn-svelte@latest add badge
```
