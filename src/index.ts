import type { CheeseCardConfig } from "./config";
import { defineLazyCard } from "./lib/lazy-card";

// The entry point only registers the card. Its implementation, editor and
// translations are separate chunks, loaded when a dashboard or editor needs them.
defineLazyCard<CheeseCardConfig>({
  type: "cheese-card",
  name: "Cheese",
  description: "Shows a cheese and its name.",
  stubConfig: { cheese: "emmentaler", show_name: true },
  cardSize: 1,
  card: () => import("./card"),
  editor: () => import("./editor"),
});

console.info(
  `%c CHEESE-CARD %c ${__CARD_VERSION__} `,
  "color: #3d2c00; background: #ffc83d; font-weight: 700;",
  "color: #3d2c00; background: white; font-weight: 700;",
);
