import { type Cheese, STORAGE_TEMPERATURE } from "../../lib/cheeses";

export type Verdict = "too_cold" | "just_right" | "too_warm";

export type Range = readonly [min: number, max: number];

/** Converts °C to the units Home Assistant has for temperatures. */
const FROM_CELSIUS: Readonly<Record<string, (celsius: number) => number>> = {
  "°C": (celsius) => celsius,
  "°F": (celsius) => (celsius * 9) / 5 + 32,
  K: (celsius) => celsius + 273.15,
};

/**
 * The storage temperatures of a cheese in the unit of the sensor, or
 * `undefined` for a unit that isn't a temperature. Not rounded, so the verdict
 * is the same in every unit; round only to show them.
 */
export const storageRange = (cheese: Cheese, unit: string | undefined): Range | undefined => {
  const convert = unit === undefined ? undefined : FROM_CELSIUS[unit];
  if (!convert) {
    return undefined;
  }
  const [min, max] = STORAGE_TEMPERATURE[cheese];
  return [convert(min), convert(max)];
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
