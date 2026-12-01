/**
 * Takes the preview images of the README, images/preview-light.png and
 * images/preview-dark.png, from the demo page (demo/index.html) with the
 * current build:
 *
 * ```sh
 * bun run preview   # builds first
 * ```
 *
 * The demo page loads the live demo of Home Assistant from
 * demo.home-assistant.io, so this needs the internet. Uses Google Chrome, or
 * the Chrome or Chromium at `CHROME_PATH`.
 */
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve(import.meta.dir, "..");

// The demo page next to the build, like on GitHub Pages.
const server = Bun.serve({
  port: 0,
  fetch: async (request) => {
    const { pathname } = new URL(request.url);
    const file = Bun.file(
      pathname === "/" ? join(root, "demo/index.html") : join(root, "dist", pathname.slice(1)),
    );
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
  },
});

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
  // Behind a proxy, the demo site goes through it, the local server doesn't.
  ...(process.env.HTTPS_PROXY
    ? { proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } }
    : {}),
});
try {
  for (const colorScheme of ["light", "dark"] as const) {
    const page = await browser.newPage({
      viewport: { width: 760, height: 800 },
      deviceScaleFactor: 2,
      colorScheme,
    });
    await page.goto(server.url.href);
    // Every card has rendered its card.
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll("ha-embed-card")].every((card) =>
          card.shadowRoot
            ?.querySelector("hui-card")
            ?.querySelector("*")
            ?.shadowRoot?.querySelector("[data-slot=card]"),
        ),
      null,
      { timeout: 30_000 },
    );
    // Fonts and the translations of the cards.
    await page.waitForTimeout(2000);
    const path = join(root, "images", `preview-${colorScheme}.png`);
    await page.locator("#preview").screenshot({ path });
    console.info(`Saved ${path}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.stop(true);
}
