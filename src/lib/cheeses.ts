export const CHEESES = ["emmentaler", "gruyere", "appenzeller", "raclette", "tete_de_moine"] as const;
export type Cheese = (typeof CHEESES)[number];

export const DEFAULT_CHEESE: Cheese = "emmentaler";

export const isCheese = (value: unknown): value is Cheese => CHEESES.includes(value as Cheese);

/** For `validateConfig` of the cards: an unknown cheese is a config error. */
export const validateCheese = (config: { cheese?: unknown }): void => {
  if (config.cheese !== undefined && !isCheese(config.cheese)) {
    throw new Error(`cheese must be one of: ${CHEESES.join(", ")}`);
  }
};

/**
 * Rough storage temperatures in °C, in a cheese cellar or the vegetable
 * drawer of the fridge: hard cheeses like it a bit warmer than soft ones.
 */
export const STORAGE_TEMPERATURE: Readonly<Record<Cheese, readonly [min: number, max: number]>> = {
  emmentaler: [8, 12],
  gruyere: [8, 12],
  appenzeller: [8, 12],
  raclette: [6, 10],
  tete_de_moine: [6, 10],
};
