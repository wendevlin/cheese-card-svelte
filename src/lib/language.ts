/** Subset of the `hassInternationalization` context of the Home Assistant frontend. */
interface HassInternationalization {
  language: string;
  locale?: { language: string };
}

/**
 * Follows the user's language through the `hassInternationalization` context
 * of Home Assistant. Contexts use the community context protocol, a
 * `context-request` event, so this works without Lit.
 *
 * Home Assistant answers synchronously and again on every change. Returns a
 * function that ends the subscription.
 */
export const subscribeLanguage = (
  element: HTMLElement,
  callback: (language: string) => void,
): (() => void) => {
  let unsubscribe: (() => void) | undefined;
  const request = Object.assign(new Event("context-request", { bubbles: true, composed: true }), {
    // The frontend creates its context with this key.
    context: "hassInternationalization",
    contextTarget: element,
    subscribe: true,
    callback: (i18n: HassInternationalization, dispose?: () => void) => {
      unsubscribe = dispose;
      callback(i18n.locale?.language ?? i18n.language);
    },
  });
  element.dispatchEvent(request);
  return () => unsubscribe?.();
};

/**
 * The language before the context answers, and of the editor: static methods
 * like `getConfigForm()` get no context, but Home Assistant sets `<html lang>`
 * to the user's language.
 */
export const documentLanguage = (): string => document.documentElement.lang || "en";
