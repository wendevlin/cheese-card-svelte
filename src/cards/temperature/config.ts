import type { Cheese } from "../../lib/cheeses";
import type { BaseCardConfig } from "../../lib/lazy-card";

export interface TemperatureCardConfig extends BaseCardConfig {
  /** A temperature sensor. */
  entity?: string;
  /** Defaults to `emmentaler`. */
  cheese?: Cheese;
}
