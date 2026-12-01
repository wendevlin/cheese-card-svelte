import { languages, loaders } from "translations:loaders";
import type en from "../translations/en.json";

// The strings live in src/translations/<language>.json. The build splits them
// into one chunk per language and part (see translations-plugin.ts), already
// completed with English, so only the chunks that are needed are fetched.

type Source = typeof en;

/** `card` for the card itself, `editor` for its visual editor. */
export type Part = keyof Source;

export type Strings<P extends Part> = Source[P];

/** Picks the language we have translations for: "de-CH" → "de", unknown → "en". */
const resolveLanguage = (language: string): string =>
  [language, language.split("-")[0]!].find((candidate) => languages.includes(candidate)) ?? "en";

const loadChunk = async (language: string, part: Part): Promise<Record<string, string>> => {
  const load = loaders[`${language}/${part}`];
  if (!load) {
    // Nothing to translate in this part.
    return {};
  }
  try {
    return (await load()).default;
  } catch (err) {
    if (language === "en") {
      throw err;
    }
    // E.g. the chunk could not be fetched; English is better than nothing.
    console.warn(`Failed to load "${language}" translations, using English`, err);
    return loadChunk("en", part);
  }
};

/**
 * Loads the strings of the card or its editor (`part`):
 *
 * ```ts
 * const strings = await loadTranslations("card", "de-CH");
 * strings.gruyere; // "Greyerzer"
 * ```
 *
 * The browser caches each chunk, so loading the same strings again is free.
 */
export const loadTranslations = async <P extends Part>(part: P, language: string): Promise<Strings<P>> =>
  // The build completes every chunk with English, so all keys of en.json are there.
  (await loadChunk(resolveLanguage(language), part)) as Strings<P>;

/** Replaces `{name}` placeholders in a translated string. */
export const format = (template: string, values: Readonly<Record<string, string>>): string =>
  template.replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder);
