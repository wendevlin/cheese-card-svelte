/**
 * Tests both release assets the way the Marketplace installs them, in a folder
 * served under /hacsfiles/<repository>/:
 *
 * - `cheese-card-svelte.zip`, unpacked: the entry point at the root, the
 *   chunks in subfolders.
 * - `cheese-card-svelte.js`, the legacy single-file build for versions that
 *   can't install a zip: everything in one file, nothing else loads.
 *
 * ```sh
 * bun run test:release   # packs release/ first
 * ```
 *
 * In headless Chrome, it registers the card, mounts it in German (Home
 * Assistant's language context is faked), hides the name and opens the
 * editor. Any failed request, page error or console error fails the test, so
 * a chunk with a broken relative path is caught.
 *
 * Uses Google Chrome, or the Chrome or Chromium at `CHROME_PATH`.
 */
import { copyFile, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { $ } from "bun";
import { chromium } from "playwright-core";

const root = resolve(import.meta.dir, "..");
const release = join(root, "release");
const zip = join(release, "cheese-card-svelte.zip");
const BASE = "/hacsfiles/cheese-card-svelte/";
const ENTRY = "cheese-card-svelte.js";

const failures: string[] = [];
const check = (ok: boolean, message: string): void => {
  console.info(`${ok ? "✓" : "✗"} ${message}`);
  if (!ok) {
    failures.push(message);
  }
};

// --- Install both assets ----------------------------------------------------

if (!(await Bun.file(zip).exists())) {
  throw new Error(`${relative(root, zip)} is missing, run \`bun run package\` first`);
}
const assets = (await readdir(release)).sort();
check(
  JSON.stringify(assets) === JSON.stringify([ENTRY, "cheese-card-svelte.zip"]),
  `the release has the zip and the legacy file (${assets.join(", ")})`,
);

const listFiles = async (dir: string): Promise<string[]> =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();

const zipDir = await mkdtemp(join(tmpdir(), "cheese-card-svelte-zip-"));
await $`unzip -q ${zip} -d ${zipDir}`;
const zipFiles = await listFiles(zipDir);
console.info(`Zip contents (${zipFiles.length} files):\n${zipFiles.map((file) => `  ${file}`).join("\n")}`);
check(zipFiles.includes(ENTRY), `${ENTRY} is at the root of the zip`);
check(
  zipFiles.some((file) => file.startsWith("chunks/translations/")),
  "the chunks are in subfolders",
);

const legacyDir = await mkdtemp(join(tmpdir(), "cheese-card-svelte-legacy-"));
await copyFile(join(release, ENTRY), join(legacyDir, ENTRY));

// --- Serve it like the Marketplace ------------------------------------------

const page = `<!doctype html>
<html lang="de">
  <body>
    <script type="module">
      // Fakes Home Assistant's i18n context provider (context protocol).
      document.addEventListener("context-request", (event) => {
        if (event.context === "hassInternationalization") {
          event.stopPropagation();
          event.callback({ language: "de" }, () => {});
        }
      });
      await import("${BASE}${ENTRY}");
      window.loaded = true;
    </script>
  </body>
</html>`;

// The installed asset the server serves under BASE.
let dir = zipDir;

const server = Bun.serve({
  port: 0,
  fetch: async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname === "/") {
      return new Response(page, { headers: { "Content-Type": "text/html" } });
    }
    if (pathname === "/favicon.ico") {
      return new Response(null, { status: 204 });
    }
    if (pathname.startsWith(BASE)) {
      const file = Bun.file(join(dir, pathname.slice(BASE.length)));
      if (await file.exists()) {
        return new Response(file);
      }
    }
    return new Response("Not found", { status: 404 });
  },
});

// --- Test an installed asset ------------------------------------------------

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" },
);

const testInstall = async (name: string, installed: string, split: boolean): Promise<void> => {
  console.info(`\n--- ${name} ---`);
  dir = installed;
  const tab = await browser.newPage();
  const loaded: string[] = [];
  tab.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(BASE)) {
      loaded.push(pathname.slice(BASE.length));
    }
  });
  tab.on("requestfailed", (request) => failures.push(`${name}: request failed: ${request.url()}`));
  tab.on("response", (response) => {
    if (!response.ok()) {
      failures.push(`${name}: ${response.status()} ${response.url()}`);
    }
  });
  tab.on("pageerror", (error) => failures.push(`${name}: page error: ${error.message}`));
  tab.on("console", (message) => {
    if (message.type() === "error") {
      failures.push(`${name}: console error: ${message.text()}`);
    }
  });

  await tab.goto(`${server.url.origin}/`);
  await tab.waitForFunction(() => (window as { loaded?: boolean }).loaded);

  const registered = await tab.evaluate(() => window.customCards?.map((card) => card.type));
  check(JSON.stringify(registered) === '["cheese-card"]', `the card is registered (${registered})`);
  if (split) {
    check(
      JSON.stringify(loaded) === JSON.stringify([ENTRY]),
      "only the entry point loads before the card is shown",
    );
  }

  // The card, like Lovelace adds it.
  await tab.evaluate(() => {
    const card = document.createElement("cheese-card") as HTMLElement & { setConfig(config: object): void };
    card.setConfig({ type: "custom:cheese-card", cheese: "gruyere" });
    document.body.append(card);
  });
  const title = tab.locator("cheese-card [data-slot=card-title]");
  await title.waitFor();
  check((await title.textContent()) === "Greyerzer", `the name is German (${await title.textContent()})`);
  const card = tab.locator("cheese-card [data-slot=card]");
  const { boxShadow, borderRadius } = await card.evaluate((element) => getComputedStyle(element));
  check(boxShadow !== "none", `Tailwind's ring and shadow work in the shadow root (${boxShadow})`);
  check(borderRadius === "12px", `the card has Home Assistant's radius (${borderRadius})`);

  await tab.evaluate(() =>
    (document.querySelector("cheese-card") as HTMLElement & { setConfig(config: object): void }).setConfig({
      type: "custom:cheese-card",
      cheese: "gruyere",
      show_name: false,
    }),
  );
  await title.waitFor({ state: "detached" });
  check(true, "show_name: false hides the name");
  check(
    (await tab.locator("cheese-card [role=img]").getAttribute("aria-label")) === "Greyerzer",
    "without the name, the cheese is labeled with it",
  );

  // The visual editor, like Home Assistant opens it.
  const editor = await tab.evaluate(async () => {
    type Form = {
      schema: { name: string; selector: { select?: { options: { label: string }[] } } }[];
      computeLabel(schema: { name: string }): string;
      assertConfig(config: object): void;
    };
    const form = (await (
      customElements.get("cheese-card") as unknown as {
        getConfigForm(): Promise<Form>;
      }
    ).getConfigForm()) as Form;
    let error = "";
    try {
      form.assertConfig({ type: "custom:cheese-card", cheese: "cheddar" });
    } catch (err) {
      error = (err as Error).message;
    }
    return {
      labels: form.schema.map((field) => form.computeLabel(field)),
      options: form.schema[0]?.selector.select?.options.map((option) => option.label),
      error,
    };
  });
  check(
    JSON.stringify(editor.labels) === '["Käse","Name anzeigen"]',
    `the editor is German (${editor.labels.join(", ")})`,
  );
  check(
    editor.options?.includes("Greyerzer") ?? false,
    `the cheeses are German (${editor.options?.join(", ")})`,
  );
  check(editor.error.startsWith("Käse muss"), `an unknown cheese is an error (${editor.error})`);

  const files = [...new Set(loaded)];
  console.info(`Loaded from the ${name}:\n${files.map((file) => `  ${file}`).join("\n")}`);
  if (split) {
    check(
      files.some((file) => file.startsWith("chunks/card-")) &&
        files.some((file) => file.startsWith("chunks/editor-")) &&
        files.some((file) => file.startsWith("chunks/translations/de-")) &&
        !files.some((file) => file.startsWith("chunks/translations/en-")),
      "the card, the editor and only the German translations load as chunks",
    );
  } else {
    check(JSON.stringify(files) === JSON.stringify([ENTRY]), `only ${ENTRY} loads, it has everything in it`);
  }

  await tab.close();
};

try {
  await testInstall("zip", zipDir, true);
  await testInstall("legacy file", legacyDir, false);
} finally {
  await browser.close();
  server.stop(true);
  await rm(zipDir, { recursive: true, force: true });
  await rm(legacyDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n${failures.map((f) => `  ${f}`).join("\n")}`);
  process.exit(1);
}
console.info("\nBoth release assets work.");
