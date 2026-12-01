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

// Tailwind and the theme, shared by all cards on the page. Only shadow roots
// use it, nothing is added to the page (see shadow-root-css.ts).
const sheet = new CSSStyleSheet();
sheet.replaceSync(styles);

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
  // The lazy card may have shown an error in it before, if loading failed.
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  root.replaceChildren();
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
