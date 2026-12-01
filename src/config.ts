import type { BaseCardConfig } from "./lib/lazy-card";

export const CHEESES = ["emmentaler", "gruyere", "appenzeller", "raclette", "tete_de_moine"] as const;
export type Cheese = (typeof CHEESES)[number];

export interface CheeseCardConfig extends BaseCardConfig {
  /** Defaults to `emmentaler`. */
  cheese?: Cheese;
  /** Defaults to `true`. */
  show_name?: boolean;
}

export const cheeseOf = (config: CheeseCardConfig): Cheese => config.cheese ?? "emmentaler";
