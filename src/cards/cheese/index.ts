import { defineLazyCard } from "../../lib/lazy-card";
import type { CheeseCardConfig } from "./config";

/** Shows a cheese and its name. Only this definition is in the entry point. */
export const defineCheeseCard = (): void =>
  defineLazyCard<CheeseCardConfig>({
    type: "cheese-card",
    name: "Cheese",
    description: "Shows a cheese and its name.",
    stubConfig: () => ({ cheese: "emmentaler", show_name: true }),
    cardSize: 1,
    card: () => import("./card"),
    editor: () => import("./editor"),
  });
