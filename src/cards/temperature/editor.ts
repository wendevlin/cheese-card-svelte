import { documentLanguage } from "../../lib/context";
import { assertCheese, type ConfigForm, cheeseField, fieldText } from "../../lib/editor-form";
import { loadTranslations } from "../../lib/localize";
import type { TemperatureCardConfig } from "./config";

export const createConfigForm = async (): Promise<ConfigForm<TemperatureCardConfig>> => {
  const language = documentLanguage();
  // The cheese names are in the card strings, which the preview loads anyway.
  const [strings, names] = await Promise.all([
    loadTranslations("temperature", "editor", language),
    loadTranslations("temperature", "card", language),
  ]);

  return {
    schema: [
      {
        name: "entity",
        required: true,
        selector: { entity: { filter: { domain: "sensor", device_class: "temperature" } } },
      },
      cheeseField(names),
    ],
    computeLabel: fieldText(strings),
    assertConfig: (config) => assertCheese(config, strings),
  };
};
