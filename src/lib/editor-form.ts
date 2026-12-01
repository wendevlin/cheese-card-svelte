import { CHEESES, DEFAULT_CHEESE, isCheese } from "./cheeses";
import { type CommonStrings, format } from "./localize";

// Shared by the editors only, so it lives in their chunks, not in the cards'.

/**
 * Minimal types for the form schema of the visual editor. The full types are
 * `HaFormSchema` and `Selector` in the Home Assistant frontend.
 */
export interface SelectorField<C> {
  name: keyof C & string;
  required?: boolean;
  default?: unknown;
  selector: Record<string, unknown>;
}

/** What `getConfigForm()` returns. */
export interface ConfigForm<C> {
  schema: SelectorField<C>[];
  computeLabel?: (schema: { name: string }) => string | undefined;
  computeHelper?: (schema: { name: string }) => string | undefined;
  /** Throwing switches the editor to YAML until the config is valid again. */
  assertConfig?: (config: C) => void;
}

/** Looks up `<field>` (labels) or `<field><suffix>` (e.g. `_helper`) in the editor strings. */
export const fieldText =
  (strings: object, suffix = "") =>
  (schema: { name: string }): string | undefined =>
    (strings as Record<string, string>)[`${schema.name}${suffix}`];

/** Picks one of the cheeses, by their names in the card strings. */
export const cheeseField = <C extends { cheese?: string }>(
  names: CommonStrings<"card">,
): SelectorField<C> => ({
  name: "cheese" as keyof C & string,
  required: true,
  default: DEFAULT_CHEESE,
  selector: {
    select: {
      mode: "dropdown",
      options: CHEESES.map((value) => ({ value, label: names[value] })),
    },
  },
});

export const assertCheese = (config: { cheese?: string }, strings: CommonStrings<"editor">): void => {
  if (config.cheese !== undefined && !isCheese(config.cheese)) {
    throw new Error(format(strings.invalid_cheese, { options: CHEESES.join(", ") }));
  }
};
