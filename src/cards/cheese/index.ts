import { DEFAULT_CHEESE, validateCheese } from "../../lib/cheeses";
import { defineLazyCard } from "../../lib/lazy-card";
import type { CheeseCardConfig } from "./config";

/** Shows a cheese and its name. Only this definition is in the entry point. */
export const defineCheeseCard = (): void =>
  defineLazyCard<CheeseCardConfig>({
    type: "cheese-card",
    name: "Cheese",
    description: "Shows a cheese and its name.",
    stubConfig: () => ({ cheese: DEFAULT_CHEESE, show_name: true }),
    validateConfig: (config) => {
      validateCheese(config);
      if (config.show_name !== undefined && typeof config.show_name !== "boolean") {
        throw new Error("show_name must be true or false");
      }
    },
    // About 80 px high, in rows of 50 px of the masonry view.
    cardSize: 2,
    // Half a section, two cheeses next to each other. Narrower, the name
    // wraps below the cheese.
    gridOptions: { columns: 6, min_columns: 4 },
    card: () => import("./card"),
    editor: () => import("./editor"),
  });
