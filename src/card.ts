import { mount } from "svelte";
import styles from "./app.css?inline";
import CheeseCard from "./CheeseCard.svelte";
import type { CheeseCardConfig } from "./config";
import { documentLanguage, subscribeLanguage } from "./lib/language";
import type { CardController } from "./lib/lazy-card";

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

/** Renders the Svelte component in a shadow root of the lazy card (`host`). */
export const createCard = (
  host: HTMLElement,
  config?: CheeseCardConfig,
): CardController<CheeseCardConfig> => {
  const root = host.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [sheet];
  const card = mount(CheeseCard, { target: root });
  if (config) {
    card.setConfig(config);
  }
  // Until Home Assistant's language context answers, if it does.
  card.setLanguage(documentLanguage());

  let unsubscribe = subscribeLanguage(host, card.setLanguage);
  return {
    setConfig: card.setConfig,
    connected: () => {
      unsubscribe = subscribeLanguage(host, card.setLanguage);
    },
    disconnected: () => unsubscribe(),
  };
};
