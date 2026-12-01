import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Plugin } from "vite";

/** Virtual modules of the plugin start with this. */
const PREFIX = "\0translations:";

/** Whether a chunk holds the strings of one language, section and part, for naming it. */
export const isTranslationsChunk = (moduleId: string | null | undefined): boolean =>
  Boolean(moduleId?.startsWith(PREFIX) && moduleId !== `${PREFIX}loaders`);

/**
 * Splits the translation files into chunks that load on demand.
 *
 * `src/translations/<language>.json` holds all strings of one language:
 *
 * ```json
 * { "common": { "card": {…}, "editor": {…} }, "temperature": { "card": {…}, "editor": {…} } }
 * ```
 *
 * Every language × section × part ("de" × "temperature" × "card") becomes its
 * own chunk, so a card only downloads its own strings, in one language. Missing strings are filled
 * in from English at build time (with a warning), so a chunk is always
 * complete and the browser never loads two languages.
 *
 * Virtual modules:
 * - `translations:loaders`: the available languages and a dynamic import per chunk
 * - `translations:<language>/<section>/<part>`: the strings of one chunk
 */
export const translationsPlugin = (dir: string): Plugin => {
  type Strings = Record<string, string>;
  type Translations = Record<string, Record<string, Strings>>;

  const read = async (language: string): Promise<Translations> =>
    JSON.parse(await readFile(join(dir, `${language}.json`), "utf8")) as Translations;

  const languages = async (): Promise<string[]> =>
    (await readdir(dir)).filter((file) => file.endsWith(".json")).map((file) => basename(file, ".json"));

  const loadLoaders = async (): Promise<string> => {
    const en = await read("en");
    const loaders: string[] = [];
    for (const language of await languages()) {
      for (const [section, parts] of Object.entries(en)) {
        for (const [part, strings] of Object.entries(parts)) {
          // Nothing to translate, nothing to load.
          if (Object.keys(strings).length) {
            const key = `${language}/${section}/${part}`;
            loaders.push(`${JSON.stringify(key)}: () => import(${JSON.stringify(`translations:${key}`)})`);
          }
        }
      }
    }
    return `export const languages = ${JSON.stringify(await languages())};
export const loaders = {\n${loaders.join(",\n")}\n};`;
  };

  const loadChunk = async (language: string, section: string, part: string): Promise<string> => {
    const source = (await read("en"))[section]?.[part] ?? {};
    const translated = (await read(language))[section]?.[part] ?? {};

    const strings: Strings = {};
    for (const [key, english] of Object.entries(source)) {
      if (translated[key] === undefined) {
        console.warn(`[translations] ${language}: missing ${section}.${part}.${key}, using English`);
      }
      strings[key] = translated[key] ?? english;
    }
    for (const key of Object.keys(translated)) {
      if (!(key in source)) {
        console.warn(`[translations] ${language}: ${section}.${part}.${key} is not in en.json, ignored`);
      }
    }
    return `export default ${JSON.stringify(strings)};`;
  };

  return {
    name: "translations",
    enforce: "pre",
    resolveId(id) {
      return id.startsWith("translations:") ? `\0${id}` : undefined;
    },
    async load(id) {
      if (!id.startsWith(PREFIX)) {
        return undefined;
      }
      // Rebuild in watch mode when a translation file changes.
      for (const language of await languages()) {
        this.addWatchFile(join(dir, `${language}.json`));
      }
      const name = id.slice(PREFIX.length);
      if (name === "loaders") {
        return loadLoaders();
      }
      const [language, section, part] = name.split("/");
      if (!language || !section || !part) {
        throw new Error(`Unknown translations module: ${id}`);
      }
      return loadChunk(language, section, part);
    },
  };
};

/** The chunk name of a translations chunk: `de-temperature-card`. */
export const translationsChunkName = (moduleId: string): string =>
  moduleId.slice(PREFIX.length).replaceAll("/", "-");
