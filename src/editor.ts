import { CHEESES, type Cheese, type CheeseCardConfig } from "./config";
import { documentLanguage } from "./lib/language";
import { format, loadTranslations } from "./lib/localize";

/**
 * Minimal types for the form schema of the visual editor. The full types are
 * `HaFormSchema` and `Selector` in the Home Assistant frontend.
 */
interface SelectorField {
  name: keyof CheeseCardConfig & string;
  required?: boolean;
  default?: unknown;
  selector: Record<string, unknown>;
}

/** What `getConfigForm()` returns. */
interface ConfigForm {
  schema: SelectorField[];
  computeLabel?: (schema: { name: string }) => string | undefined;
  /** Throwing switches the editor to YAML until the config is valid again. */
  assertConfig?: (config: CheeseCardConfig) => void;
}

export const createConfigForm = async (): Promise<ConfigForm> => {
  const language = documentLanguage();
  // The cheese names are in the card's strings, which the preview loads anyway.
  const [strings, names] = await Promise.all([
    loadTranslations("editor", language),
    loadTranslations("card", language),
  ]);

  return {
    schema: [
      {
        name: "cheese",
        required: true,
        default: "emmentaler",
        selector: {
          select: {
            mode: "dropdown",
            options: CHEESES.map((value) => ({ value, label: names[value] })),
          },
        },
      },
      { name: "show_name", default: true, selector: { boolean: {} } },
    ],
    computeLabel: (schema) => (strings as Record<string, string>)[schema.name],
    assertConfig: (config) => {
      if (config.cheese !== undefined && !CHEESES.includes(config.cheese as Cheese)) {
        throw new Error(format(strings.invalid_cheese, { options: CHEESES.join(", ") }));
      }
    },
  };
};
