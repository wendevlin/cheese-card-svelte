import type { Cheese } from "../../lib/cheeses";
import type { BaseCardConfig } from "../../lib/lazy-card";

export interface CheeseCardConfig extends BaseCardConfig {
  /** Defaults to `emmentaler`. */
  cheese?: Cheese;
  /** Defaults to `true`. */
  show_name?: boolean;
}
