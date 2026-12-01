# cheese-card-svelte

Two Home Assistant cards about cheese, built with [Svelte](https://svelte.dev) and [shadcn-svelte](https://shadcn-svelte.com). A small example of cards released as a zip, next to [pokemon-card-lit](https://github.com/wendevlin/pokemon-card-lit).

A cheese and its name (`custom:cheese-card`):

```yaml
type: custom:cheese-card
cheese: gruyere # emmentaler, gruyere, appenzeller, raclette or tete_de_moine
show_name: false # defaults to true
```

Whether a cheese is stored at the right temperature (`custom:cheese-temperature-card`): the temperature of a sensor, the storage range of the cheese on a scale, and "Too cold", "Just right" or "Too warm". Sensors in °F get the range in °F.

```yaml
type: custom:cheese-temperature-card
entity: sensor.cheese_cellar_temperature
cheese: raclette
```

All options are in the visual editors. The cards and their editors are in English and German. The storage ranges in `src/lib/cheeses.ts` are rough values.

## Installation

### Marketplace

1. In the Marketplace, select **Add from link** and enter the URL of this repository.
2. Download **Cheese Cards (Svelte)** and reload the browser.

Every release has two assets:

- `cheese-card-svelte.zip`: named like the dashboard resource `cheese-card-svelte.js` (`filename` in `hacs.json`), so the Marketplace installs it instead of the legacy file and unpacks it into one folder. `cheese-card-svelte.js` at the root is the dashboard resource, the chunks it loads are in `chunks/`. A card's code only loads when a dashboard shows it.
- `cheese-card-svelte.js`: the legacy build, the same cards in one file, for Marketplace and Home Assistant versions that can't install a zip. It loads everything up front.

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

The build (Vite) mirrors `src/` in `dist/`:

```
dist/
├── cheese-card-svelte.js                     # entry point, registers the cards (about 2 kB)
└── chunks/
    ├── card-strings.svelte-<hash>.js         # shared: Svelte, Tailwind CSS, …
    ├── cards/
    │   ├── temperature/card-<hash>.js        # loaded when a card is shown
    │   ├── temperature/editor-<hash>.js      # loaded when its editor opens
    │   └── cheese/…
    └── translations/
        └── de-temperature-card-<hash>.js     # one per language, card and part
```

Chunks load relative to the entry point, so deploy all of `dist/` with its folders.

The legacy build in `dist-legacy/` is the same entry point without code splitting: `cheese-card-svelte.js` with every card, editor and translation inlined.

`test:release` installs each asset (the zip unpacked, the legacy file on its own), serves it under `/hacsfiles/cheese-card-svelte/` like the Marketplace, and in headless Chrome mounts both cards in German (with faked contexts for the language, the entity states and the formatters), hides the cheese's name, moves the temperature in and out of the storage range and opens both editors. Any missing chunk or error fails it, and so does the legacy file loading anything besides itself. It needs Google Chrome, or a Chrome or Chromium at `CHROME_PATH`.

## How it works

- `src/index.ts` registers a small lazy element per card (`src/lib/lazy-card.ts`) without Svelte. The Svelte component of a card (`src/cards/<card>/*.svelte`) is mounted into its shadow root when the card is first shown (`src/lib/mount-card.ts`).
- Tailwind CSS is compiled from `src/app.css` and adopted by the shadow roots. The variables of shadcn-svelte (`--card`, `--muted-foreground`, …) are mapped to the Home Assistant theme there, so the cards follow light and dark mode. Tailwind's `@property` rules are registered in the document, since shadow roots ignore them.
- The cards follow Home Assistant's contexts (`src/lib/context.ts`): `hassInternationalization` for the language, and for the temperature card `states` for the sensor and `hassFormatters` to format its state like everywhere else. The editors' language comes from `<html lang>`.
- `src/translations/<language>.json` holds the strings, shared ones in `common` and one section per card. `translations-plugin.ts` splits them into one chunk per language, section and part.
- The visual editors are form schemas (`getConfigForm()`, `src/cards/<card>/editor.ts`), so they need no editor element.

## shadcn-svelte

The components in `src/lib/components/ui/` (card, badge, skeleton) come from shadcn-svelte (style Vega) and are kept in the project, like `shadcn-svelte add` does. The badge has three more variants in the theme colors of Home Assistant: `success`, `warning` and `info`. `components.json` is set up for adding more:

```sh
bunx shadcn-svelte@latest add badge
```
