/** What `getStubConfig()` gets from the frontend that the cards use. */
export interface StubHass {
  states: Record<string, { entity_id: string; attributes: { device_class?: string } }>;
}

/** Options every card supports. */
export interface BaseCardConfig {
  type: string;
}

/**
 * The implementation of a card, rendered in the lazy card's shadow root once
 * the card is first added to the page.
 */
export interface CardController<C> {
  setConfig(config: C): void;
  /** The lazy card was added to the page again. */
  connected(): void;
  /** The lazy card was removed from the page. */
  disconnected(): void;
}

export interface LazyCardDefinition<C extends BaseCardConfig> {
  /** Tag name, without `custom:`. */
  type: string;
  /** Shown in the card picker. */
  name: string;
  description: string;
  /** Starting config in the card picker, without the `type`. */
  stubConfig: (hass: StubHass) => Omit<C, "type">;
  /**
   * Checks a config from YAML or the editor. Throwing makes Home Assistant
   * show its error card with the message. Runs in the entry point, so the
   * messages are English: translations load later.
   */
  validateConfig: (config: C) => void;
  cardSize: number;
  /** The size in a section, in its grid of 12 columns. Without it, a card takes all 12. */
  gridOptions?: { columns?: number; min_columns?: number; rows?: number | "auto"; min_rows?: number };
  /** Dynamic import of the module with the implementation. */
  card: () => Promise<{ createCard: (host: HTMLElement, config?: C) => CardController<C> }>;
  /** Dynamic import of the module with the visual editor. */
  editor: () => Promise<{ createConfigForm: () => Promise<object> }>;
}

/**
 * Registers a card whose code only loads when it is needed.
 *
 * Home Assistant loads every resource on every dashboard, so the entry point
 * only contains this small element per card: what the card picker and Lovelace
 * need synchronously. It doesn't use Svelte. The implementation (a Svelte
 * component, Svelte itself, the styles, translations) loads when the card is
 * first added to a page, and the editor when it is opened. A dashboard
 * without the card never loads its code.
 */
export const defineLazyCard = <C extends BaseCardConfig>(definition: LazyCardDefinition<C>): void => {
  if (customElements.get(definition.type)) {
    return;
  }

  class LazyCard extends HTMLElement {
    static getStubConfig(hass: StubHass): Omit<C, "type"> {
      return definition.stubConfig(hass);
    }

    static async getConfigForm(): Promise<object> {
      const { createConfigForm } = await definition.editor();
      return createConfigForm();
    }

    #config?: C;
    #card?: CardController<C>;
    #loading = false;

    setConfig(config: C): void {
      if (!config) {
        throw new Error("Invalid configuration");
      }
      definition.validateConfig(config);
      this.#config = config;
      this.#card?.setConfig(config);
    }

    getCardSize(): number {
      return definition.cardSize;
    }

    getGridOptions(): LazyCardDefinition<C>["gridOptions"] {
      return definition.gridOptions;
    }

    connectedCallback(): void {
      if (this.#card) {
        this.#card.connected();
      } else {
        void this.#load();
      }
    }

    disconnectedCallback(): void {
      this.#card?.disconnected();
    }

    async #load(): Promise<void> {
      if (this.#loading) {
        return;
      }
      this.#loading = true;
      try {
        const { createCard } = await definition.card();
        // The config is set before the element connects, where it starts loading.
        this.#card = createCard(this, this.#config);
        if (!this.isConnected) {
          // Removed while loading.
          this.#card.disconnected();
        }
      } catch (err) {
        // Most likely the chunk could not be fetched; the next connect retries.
        console.error(`[${definition.type}] Failed to load the card`, err);
        this.#showLoadError();
      } finally {
        this.#loading = false;
      }
    }

    /**
     * Without its code, the card can't render or translate anything, so this
     * is plain English text. A successful load replaces it.
     */
    #showLoadError(): void {
      const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
      const message = document.createElement("p");
      message.style.cssText = "margin: 0; padding: 16px; color: var(--error-color, #db4437);";
      message.textContent = "The card could not be loaded. Check the connection and reload the page.";
      root.replaceChildren(message);
    }
  }

  customElements.define(definition.type, LazyCard);

  window.customCards ??= [];
  window.customCards.push({
    type: definition.type,
    name: definition.name,
    description: definition.description,
    preview: true,
  });
};
