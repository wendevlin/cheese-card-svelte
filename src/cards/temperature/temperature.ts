import { type Cheese, STORAGE_TEMPERATURE } from "../../lib/cheeses";

export type Verdict = "too_cold" | "just_right" | "too_warm";

export type Range = readonly [min: number, max: number];

/** The storage temperatures of a cheese in the unit of the sensor, °C or °F. */
export const storageRange = (cheese: Cheese, unit: string | undefined): Range => {
  const [min, max] = STORAGE_TEMPERATURE[cheese];
  return unit === "°F" ? [Math.round((min * 9) / 5 + 32), Math.round((max * 9) / 5 + 32)] : [min, max];
};

export const verdictOf = (temperature: number, [min, max]: Range): Verdict =>
  temperature < min ? "too_cold" : temperature > max ? "too_warm" : "just_right";

/**
 * Where a temperature sits on the scale of the card, in percent. The scale
 * shows the storage range in its middle third, with as much room below and
 * above it; temperatures beyond that stick to the ends.
 */
export const scalePosition = (temperature: number, [min, max]: Range): number => {
  const span = max - min;
  const position = ((temperature - (min - span)) / (3 * span)) * 100;
  return Math.min(100, Math.max(0, position));
};
