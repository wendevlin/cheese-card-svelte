import { type Component, mount } from "svelte";
import styles from "../app.css?inline";
import {
  type ContextCallbacks,
  documentLanguage,
  followContexts,
  type HassInternationalization,
  languageOf,
} from "./context";
import type { BaseCardConfig, CardController } from "./lazy-card";

// Tailwind and the theme, shared by all cards on the page.
const sheet = new CSSStyleSheet();
sheet.replaceSync(styles);

// Tailwind registers some variables with @property, for example the ones
// behind shadows and rings. @property is ignored in shadow roots, so they are
// registered in the document instead.
const properties = [...sheet.cssRules].filter((rule) => rule instanceof CSSPropertyRule);
if (properties.length) {
  const propertySheet = new CSSStyleSheet();
  propertySheet.replaceSync(properties.map((rule) => rule.cssText).join("\n"));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, propertySheet];
}

/** What the Svelte component of every card exports. */
export interface CardExports<C> {
  setConfig(config: C): void;
  setLanguage(language: string): void;
}

/**
 * Renders the Svelte component of a card in a shadow root of the lazy card
 * (`host`) and keeps its config and language up to date. `contexts` are more
 * Home Assistant contexts the card follows, like `states`.
 */
export const mountCard = <C extends BaseCardConfig, E extends CardExports<C>>(
  host: HTMLElement,
  // biome-ignore lint/complexity/noBannedTypes: the components take no props
  component: Component<{}, E>,
  config: C | undefined,
  contexts: (card: E) => ContextCallbacks = () => ({}),
): CardController<C> => {
  const root = host.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [sheet];
  const card = mount(component, { target: root });
  if (config) {
    card.setConfig(config);
  }
  // Until Home Assistant's language context answers, if it does.
  card.setLanguage(documentLanguage());

  return {
    setConfig: card.setConfig,
    ...followContexts(host, {
      hassInternationalization: (i18n: HassInternationalization) => card.setLanguage(languageOf(i18n)),
      ...contexts(card),
    }),
  };
};
