import type { AtRule, Plugin } from "postcss";

/**
 * Makes Tailwind's CSS work in a shadow root without touching the page.
 *
 * Tailwind registers some variables with `@property`, for example the ones
 * behind shadows and rings, to give them initial values. Browsers ignore
 * `@property` in shadow roots, so these utilities would break. Registering
 * them in the document would work, but changes the page for everyone.
 *
 * Tailwind already has a fallback for browsers without `@property`: a rule in
 * `@layer properties` that sets the initial values on every element, wrapped
 * in an `@supports` for those browsers. This plugin removes the `@property`
 * rules and unwraps the fallback, so it applies everywhere. The card stays
 * self-contained: all its CSS lives in its shadow root.
 */
export const shadowRootCss = (): Plugin => ({
  postcssPlugin: "shadow-root-css",
  OnceExit(root) {
    let properties = 0;
    root.walkAtRules("property", (rule) => {
      properties++;
      rule.remove();
    });

    let fallbacks = 0;
    root.walkAtRules("supports", (rule) => {
      const parent = rule.parent as AtRule | undefined;
      if (parent?.type === "atrule" && parent.name === "layer" && parent.params === "properties") {
        fallbacks++;
        rule.replaceWith(rule.nodes ?? []);
      }
    });

    if (properties && !fallbacks) {
      // A Tailwind update changed the fallback: fail instead of shipping broken shadows.
      throw new Error(
        "[shadow-root-css] Removed Tailwind's @property rules, but found no fallback in @layer properties",
      );
    }
  },
});
