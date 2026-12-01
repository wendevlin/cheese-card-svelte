# Cheese cards

Two Home Assistant cards about cheese, built with [Svelte](https://svelte.dev) and [shadcn-svelte](https://shadcn-svelte.com). A small example of cards released as a zip file.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/preview-dark.png" />
  <img alt="Three cheese temperature cards, too cold, just right and too warm, and two cheese cards" src="images/preview-light.png" />
</picture>

[Try the live demo](https://wendevlin.github.io/cheese-card-svelte/)

## Cheese card

A cheese and its name.

```yaml
type: custom:cheese-card
cheese: gruyere # emmentaler, gruyere, appenzeller, raclette or tete_de_moine
show_name: false # optional, defaults to true
```

## Cheese temperature card

Whether a cheese is stored at the right temperature, from a temperature sensor. The storage ranges are rough values.

```yaml
type: custom:cheese-temperature-card
entity: sensor.cheese_cellar_temperature
cheese: raclette
```

Both cards have a visual editor and are in English, German and French.

<!-- ha-marketplace:exclude-start -->

## Installation

Requires Home Assistant 2026.12 or newer.

In the Marketplace, select **Add from link**, enter `https://github.com/wendevlin/cheese-card-svelte`, and download **Cheese Cards (Svelte)**.

Every release has one file, `cheese-card-svelte.zip`. The Marketplace unpacks it, so a card's code only loads when a dashboard shows it.

## Development

```sh
bun install
bun run dev           # build to dist/ on every change
bun run check         # svelte-check and TypeScript
bun run lint          # Biome
bun run test:release  # build the release zip and test it in Chrome
bun run preview       # take the images above from demo/index.html
```

Publishing a release on GitHub builds, tests and attaches the zip. Every push to `main` publishes the live demo to GitHub Pages.

<!-- ha-marketplace:exclude-end -->
