import { loadTranslations, type Section, type Strings } from "./localize";

/** Shown when even English can't be fetched, so it can't be translated. */
export const STRINGS_LOAD_ERROR = "The texts of the card could not be loaded. Reload the page to try again.";

/**
 * The card strings of a section in the current language, for a Svelte
 * component. Create it while the component initializes; it loads the strings
 * again whenever `language()` changes.
 */
export class CardStrings<S extends Section> {
  /** `undefined` until the first strings are loaded. */
  current = $state.raw<Strings<S, "card">>();
  /** Loading failed, show `STRINGS_LOAD_ERROR` instead of waiting forever. */
  failed = $state(false);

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
            this.failed = false;
          }
        },
        (err) => {
          console.error(`[${section}] Failed to load the translations`, err);
          if (latest) {
            this.failed = true;
          }
        },
      );
      return () => {
        latest = false;
      };
    });
  }
}
