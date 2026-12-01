/** Subset of the `hassInternationalization` context of the Home Assistant frontend. */
export interface HassInternationalization {
  language: string;
  locale?: { language: string };
}

/** The language of the user. */
export const languageOf = (i18n: HassInternationalization): string => i18n.locale?.language ?? i18n.language;

/**
 * The language before the context answers, and of the editor: static methods
 * like `getConfigForm()` get no context, but Home Assistant sets `<html lang>`
 * to the user's language.
 */
export const documentLanguage = (): string => document.documentElement.lang || "en";

/**
 * Subscribes to a context of Home Assistant, like `hassInternationalization`
 * or `states`. Contexts use the community context protocol, a
 * `context-request` event, so this works without Lit.
 *
 * Home Assistant answers synchronously and again on every change. Returns a
 * function that ends the subscription.
 */
const subscribeContext = <T>(
  element: HTMLElement,
  context: string,
  callback: (value: T) => void,
): (() => void) => {
  let unsubscribe: (() => void) | undefined;
  const request = Object.assign(new Event("context-request", { bubbles: true, composed: true }), {
    context,
    contextTarget: element,
    subscribe: true,
    callback: (value: T, dispose?: () => void) => {
      unsubscribe = dispose;
      callback(value);
    },
  });
  element.dispatchEvent(request);
  return () => unsubscribe?.();
};

/** Context key → what to do with its value. */
// biome-ignore lint/suspicious/noExplicitAny: each callback knows the type of its context
export type ContextCallbacks = Record<string, (value: any) => void>;

/**
 * Follows the contexts while `element` is on the page. Subscribes right away,
 * since the element is connected when its card is created.
 */
export const followContexts = (
  element: HTMLElement,
  callbacks: ContextCallbacks,
): { connected(): void; disconnected(): void } => {
  let unsubscribes: (() => void)[] = [];
  const connected = (): void => {
    unsubscribes = Object.entries(callbacks).map(([context, callback]) =>
      subscribeContext(element, context, callback),
    );
  };
  connected();
  return {
    connected,
    disconnected: () => {
      for (const unsubscribe of unsubscribes) {
        unsubscribe();
      }
      unsubscribes = [];
    },
  };
};
