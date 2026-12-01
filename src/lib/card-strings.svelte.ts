import { loadTranslations, type Section, type Strings } from "./localize";

/**
 * The card strings of a section in the current language, for a Svelte
 * component. Create it while the component initializes; it loads the strings
 * again whenever `language()` changes.
 */
export class CardStrings<S extends Section> {
  /** `undefined` until the first strings are loaded. */
  current = $state.raw<Strings<S, "card">>();

  constructor(section: S, language: () => string | undefined) {
    $effect(() => {
      const lang = language();
      if (!lang) {
        return;
      }
      let latest = true;
      // Translations fall back to English, so this only fails if even
      // English can't be fetched.
      loadTranslations(section, "card", lang).then(
        (strings) => {
          if (latest) {
            this.current = strings;
          }
        },
        (err) => console.warn(`[${section}] Failed to load the translations`, err),
      );
      return () => {
        latest = false;
      };
    });
  }
}
