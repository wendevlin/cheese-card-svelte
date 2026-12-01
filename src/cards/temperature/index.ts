import { DEFAULT_CHEESE, validateCheese } from "../../lib/cheeses";
import { defineLazyCard } from "../../lib/lazy-card";
import type { TemperatureCardConfig } from "./config";

/** Whether a cheese is stored at the right temperature. Only this definition is in the entry point. */
export const defineTemperatureCard = (): void =>
  defineLazyCard<TemperatureCardConfig>({
    type: "cheese-temperature-card",
    name: "Cheese temperature",
    description: "Shows whether a cheese is stored at the right temperature.",
    stubConfig: (hass) => ({
      entity: Object.values(hass.states).find(
        ({ entity_id, attributes }) =>
          entity_id.startsWith("sensor.") && attributes.device_class === "temperature",
      )?.entity_id,
      cheese: DEFAULT_CHEESE,
    }),
    validateConfig: (config) => {
      if (config.entity !== undefined && typeof config.entity !== "string") {
        throw new Error("entity must be an entity ID, like sensor.cellar_temperature");
      }
      validateCheese(config);
    },
    // About 180 px high, in rows of 50 px of the masonry view.
    cardSize: 4,
    card: () => import("./card"),
    editor: () => import("./editor"),
  });
