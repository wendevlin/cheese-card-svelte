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
 * In headless Chrome, it registers both cards and mounts them in German. Home
 * Assistant's contexts (language, entity states, formatters) are faked. It
 * hides the cheese's name, moves the temperature in and out of the storage
 * range and opens both editors. Any failed request, page error or console
 * error fails the test, so a chunk with a broken relative path is caught.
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
  <head>
    <meta charset="utf-8" />
  </head>
  <body>
    <script type="module">
      // Fakes Home Assistant's context providers (context protocol). provide()
      // changes a value and tells the subscribers, like Home Assistant does.
      const values = {
        hassInternationalization: { language: "de" },
        states: {},
        hassFormatters: {
          formatEntityStateToParts: (stateObj) => [
            { type: "value", value: stateObj.state.replace(".", ",") },
            { type: "literal", value: " " },
            { type: "unit", value: stateObj.attributes.unit_of_measurement },
          ],
        },
      };
      const subscribers = {};
      document.addEventListener("context-request", (event) => {
        if (event.context in values) {
          event.stopPropagation();
          (subscribers[event.context] ??= []).push(event.callback);
          event.callback(values[event.context], () => {});
        }
      });
      window.provide = (context, value) => {
        values[context] = value;
        for (const callback of subscribers[context] ?? []) {
          callback(value, () => {});
        }
      };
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
  check(
    JSON.stringify(registered) === '["cheese-card","cheese-temperature-card"]',
    `both cards are registered (${registered})`,
  );
  if (split) {
    check(
      JSON.stringify(loaded) === JSON.stringify([ENTRY]),
      "only the entry point loads before a card is shown",
    );
  }

  // Sets the states of the sensors, like Home Assistant on every change.
  const provideStates = (cellar: string, unit = "°C") =>
    tab.evaluate(
      ([cellar, unit]) =>
        (window as unknown as { provide(context: string, value: unknown): void }).provide("states", {
          "sensor.kaesekeller": {
            entity_id: "sensor.kaesekeller",
            state: cellar,
            attributes: {
              friendly_name: "Käsekeller",
              unit_of_measurement: unit,
              device_class: "temperature",
            },
          },
          "sensor.power": { entity_id: "sensor.power", state: "100", attributes: { device_class: "power" } },
        }),
      [cellar, unit],
    );
  await provideStates("9.5");

  // The cards, like Lovelace adds them.
  await tab.evaluate(() => {
    for (const [type, config] of [
      ["cheese-card", { cheese: "gruyere" }],
      ["cheese-temperature-card", { entity: "sensor.kaesekeller", cheese: "gruyere" }],
    ] as const) {
      const card = document.createElement(type) as HTMLElement & { setConfig(config: object): void };
      card.setConfig({ type: `custom:${type}`, ...config });
      document.body.append(card);
    }
  });
  const setConfig = (type: string, config: object) =>
    tab.evaluate(
      ([type, config]) =>
        (document.querySelector(type) as HTMLElement & { setConfig(config: object): void }).setConfig({
          type: `custom:${type}`,
          ...config,
        }),
      [type, config] as const,
    );

  // --- Cheese card
  const title = tab.locator("cheese-card [data-slot=card-title]");
  await title.waitFor();
  check((await title.textContent()) === "Greyerzer", `the name is German (${await title.textContent()})`);
  const card = tab.locator("cheese-card [data-slot=card]");
  const { boxShadow, borderRadius } = await card.evaluate((element) => getComputedStyle(element));
  check(boxShadow.includes("1px"), `Tailwind's ring and shadow work in the shadow root (${boxShadow})`);
  check(borderRadius === "12px", `the card has Home Assistant's radius (${borderRadius})`);

  await setConfig("cheese-card", { cheese: "gruyere", show_name: false });
  await title.waitFor({ state: "detached" });
  check(true, "show_name: false hides the name");
  check(
    (await tab.locator("cheese-card [role=img]").getAttribute("aria-label")) === "Greyerzer",
    "without the name, the cheese is labeled with it",
  );

  // --- Temperature card
  const temperature = tab.locator("cheese-temperature-card");
  const text = async (): Promise<string> =>
    ((await temperature.locator("[data-slot=card]").textContent()) ?? "").replace(/\s+/g, " ");
  const expectText = async (expected: string[], message: string): Promise<void> => {
    await tab
      .waitForFunction(
        (expected) => {
          const card = document
            .querySelector("cheese-temperature-card")
            ?.shadowRoot?.querySelector("[data-slot=card]");
          const text = card?.textContent?.replace(/\s+/g, " ") ?? "";
          return expected.every((part) => text.includes(part));
        },
        expected,
        { timeout: 5000 },
      )
      .catch(() => undefined);
    const shown = await text();
    check(
      expected.every((part) => shown.includes(part)),
      `${message} (${shown})`,
    );
  };

  await expectText(
    ["Greyerzer", "Käsekeller", "Genau richtig", "9,5", "°C", "Lagern bei 8 °C bis 12 °C"],
    "the temperature card shows the cheese, the sensor and the verdict in German",
  );
  await provideStates("14.2");
  await expectText(["Zu warm", "14,2"], "a state change updates the card");
  await provideStates("unavailable");
  await expectText(["Nicht verfügbar"], "an unavailable sensor is shown as such");
  await provideStates("50", "°F");
  await setConfig("cheese-temperature-card", { entity: "sensor.kaesekeller", cheese: "raclette" });
  await expectText(
    ["Raclette", "Genau richtig", "Lagern bei 43 °F bis 50 °F"],
    "Fahrenheit converts the range",
  );
  await setConfig("cheese-temperature-card", { entity: "sensor.gone", cheese: "raclette" });
  await expectText(["Entität nicht gefunden: sensor.gone"], "a missing entity is explained");
  await setConfig("cheese-temperature-card", {});
  await expectText(
    ["Wähle im Karteneditor einen Temperatursensor aus."],
    "without an entity, the card asks for one",
  );

  // --- The visual editors and the card picker, like Home Assistant opens them
  const editors = await tab.evaluate(async () => {
    type Form = {
      schema: { name: string; selector: { select?: { options: { label: string }[] } } }[];
      computeLabel(schema: { name: string }): string;
      assertConfig(config: object): void;
    };
    type CardClass = { getConfigForm(): Promise<Form>; getStubConfig(hass: object): object };
    const open = async (type: string) => {
      const form = await (customElements.get(type) as unknown as CardClass).getConfigForm();
      let error = "";
      try {
        form.assertConfig({ type: `custom:${type}`, cheese: "cheddar" });
      } catch (err) {
        error = (err as Error).message;
      }
      return {
        labels: form.schema.map((field) => form.computeLabel(field)),
        cheeses: form.schema
          .find((field) => field.name === "cheese")
          ?.selector.select?.options.map((o) => o.label),
        error,
      };
    };
    const stub = (customElements.get("cheese-temperature-card") as unknown as CardClass).getStubConfig({
      states: {
        "sensor.power": { entity_id: "sensor.power", attributes: { device_class: "power" } },
        "sensor.kaesekeller": {
          entity_id: "sensor.kaesekeller",
          attributes: { device_class: "temperature" },
        },
      },
    });
    return { cheese: await open("cheese-card"), temperature: await open("cheese-temperature-card"), stub };
  });
  check(
    JSON.stringify(editors.cheese.labels) === '["Käse","Name anzeigen"]',
    `the cheese editor is German (${editors.cheese.labels.join(", ")})`,
  );
  check(
    JSON.stringify(editors.temperature.labels) === '["Temperatursensor","Käse"]',
    `the temperature editor is German (${editors.temperature.labels.join(", ")})`,
  );
  check(
    editors.temperature.cheeses?.includes("Greyerzer") ?? false,
    `the cheeses are German (${editors.temperature.cheeses?.join(", ")})`,
  );
  check(
    editors.cheese.error.startsWith("Käse muss"),
    `an unknown cheese is an error (${editors.cheese.error})`,
  );
  check(
    JSON.stringify(editors.stub) === '{"entity":"sensor.kaesekeller","cheese":"emmentaler"}',
    `the card picker suggests a temperature sensor (${JSON.stringify(editors.stub)})`,
  );

  const files = [...new Set(loaded)];
  console.info(`Loaded from the ${name}:\n${files.map((file) => `  ${file}`).join("\n")}`);
  if (split) {
    check(
      ["cheese", "temperature"].every(
        (card) =>
          files.some((file) => file.startsWith(`chunks/cards/${card}/card-`)) &&
          files.some((file) => file.startsWith(`chunks/cards/${card}/editor-`)),
      ) &&
        files.some((file) => file.startsWith("chunks/translations/de-common-card-")) &&
        files.some((file) => file.startsWith("chunks/translations/de-temperature-card-")) &&
        !files.some((file) => file.startsWith("chunks/translations/en-")),
      "cards, editors and only the German translations load as chunks from their subfolders",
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
