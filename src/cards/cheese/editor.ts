import { documentLanguage } from "../../lib/context";
import { assertCheese, type ConfigForm, cheeseField, fieldText } from "../../lib/editor-form";
import { loadTranslations } from "../../lib/localize";
import type { CheeseCardConfig } from "./config";

export const createConfigForm = async (): Promise<ConfigForm<CheeseCardConfig>> => {
  const language = documentLanguage();
  // The cheese names are in the card strings, which the preview loads anyway.
  const [strings, names] = await Promise.all([
    loadTranslations("cheese", "editor", language),
    loadTranslations("cheese", "card", language),
  ]);

  return {
    schema: [cheeseField(names), { name: "show_name", default: true, selector: { boolean: {} } }],
    computeLabel: fieldText(strings),
    assertConfig: (config) => assertCheese(config, strings),
  };
};
