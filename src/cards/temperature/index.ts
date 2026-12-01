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
      // Not DEFAULT_CHEESE: lib/cheeses would then load with the entry point.
      cheese: "emmentaler",
    }),
    cardSize: 3,
    card: () => import("./card"),
    editor: () => import("./editor"),
  });
