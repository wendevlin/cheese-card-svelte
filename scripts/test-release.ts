/**
 * Tests the release zip the way the Marketplace installs it: unpacked in a
 * folder served under /hacsfiles/<repository>/, the entry point at the root,
 * the chunks in subfolders.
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
import { mkdtemp, readdir, rm } from "node:fs/promises";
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
  JSON.stringify(assets) === JSON.stringify(["cheese-card-svelte.zip"]),
  `the release has only the zip (${assets.join(", ")})`,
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

// --- Serve it like the Marketplace ------------------------------------------

const page = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <!-- A font the cards must take over, like Home Assistant's. -->
    <style>
      body {
        font-family: "Cheese Sans", monospace;
      }
    </style>
  </head>
  <body>
    <script type="module">
      // Fakes Home Assistant's context providers (context protocol). provide()
      // changes a value and tells the subscribers, like Home Assistant does.
      const values = {
        hassInternationalization: { language: "de" },
        states: {},
        hassFormatters: {
          formatEntityStateToParts: (stateObj, state = stateObj.state) => [
            { type: "value", value: state.replace(".", ",") },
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

// The unpacked zip, served under BASE.
const dir = zipDir;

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

const testInstall = async (name: string): Promise<void> => {
  console.info(`\n--- ${name} ---`);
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
  // Plus the list of cheeses, which setConfig() needs to validate configs.
  check(
    loaded.length === 2 && loaded[0] === ENTRY && /^chunks\/cheeses-[\w-]+\.js$/.test(loaded[1]!),
    `only the entry point and the list of cheeses load before a card is shown (${loaded.join(", ")})`,
  );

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
  check(borderRadius === "12px", `the card has its own radius (${borderRadius})`);
  const fonts = await card.evaluate((element) => [
    getComputedStyle(element).fontFamily,
    getComputedStyle(document.body).fontFamily,
  ]);
  check(fonts[0] === fonts[1], `the card uses the font of the page (${fonts[0]})`);
  const documentSheets = await tab.evaluate(() => document.adoptedStyleSheets.length);
  check(documentSheets === 0, `the cards add no styles to the page (${documentSheets} adopted sheets)`);

  const configError = await tab.evaluate(() => {
    const card = document.querySelector("cheese-card") as HTMLElement & { setConfig(config: object): void };
    try {
      card.setConfig({ type: "custom:cheese-card", cheese: "cheddar" });
      return "";
    } catch (err) {
      return (err as Error).message;
    }
  });
  check(
    configError.startsWith("cheese must be one of"),
    `an unknown cheese in YAML is a config error (${configError})`,
  );

  await setConfig("cheese-card", { cheese: "gruyere", show_name: false });
  await title.waitFor({ state: "detached" });
  check(true, "show_name: false hides the name");
  check(
    (await tab.locator("cheese-card [role=img]").getAttribute("aria-label")) === "Greyerzer",
    "without the name, the cheese is labeled with it",
  );

  // --- Temperature card
  const temperature = tab.locator("cheese-temperature-card");

  // WCAG AA for the small text of the verdict badge, in the light and a dark
  // theme. The browser resolves the colors (color-mix, alpha) on a canvas.
  const checkContrast = async (name: string): Promise<void> => {
    for (const [theme, vars] of [
      ["light", ""],
      ["dark", "--primary-text-color: #e1e1e1; --card-background-color: #1c1c1c;"],
    ] as const) {
      const ratio = await temperature.evaluate((host, vars) => {
        host.setAttribute("style", vars);
        const badge = host.shadowRoot!.querySelector<HTMLElement>("[data-slot=badge]")!;
        // The badge animates color changes; measure the final colors.
        badge.style.transition = "none";
        const card = host.shadowRoot!.querySelector("[data-slot=card]")!;
        const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const pixel = (...fills: string[]): number[] => {
          for (const fill of fills) {
            context.fillStyle = fill;
            context.fillRect(0, 0, 1, 1);
          }
          return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        };
        const cardColor = getComputedStyle(card).backgroundColor;
        const background = pixel(cardColor, getComputedStyle(badge).backgroundColor);
        const text = pixel(cardColor, getComputedStyle(badge).color);
        const luminance = (rgb: number[]): number => {
          const [r, g, b] = rgb.map((c) => {
            const v = c / 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const [light, dark] = [luminance(background), luminance(text)].sort((a, b) => b - a);
        host.removeAttribute("style");
        return (light! + 0.05) / (dark! + 0.05);
      }, vars);
      check(ratio >= 4.5, `${name} is readable in the ${theme} theme (contrast ${ratio.toFixed(2)})`);
    }
  };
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
  await checkContrast("the warning badge");
  await provideStates("unavailable");
  await expectText(["Nicht verfügbar"], "an unavailable sensor is shown as such");
  await provideStates("50", "°F");
  await setConfig("cheese-temperature-card", { entity: "sensor.kaesekeller", cheese: "raclette" });
  await expectText(
    ["Raclette", "Genau richtig", "Lagern bei 43 °F bis 50 °F"],
    "Fahrenheit converts the range",
  );
  await provideStates("54", "°F");
  await setConfig("cheese-temperature-card", { entity: "sensor.kaesekeller", cheese: "emmentaler" });
  await expectText(
    ["Zu warm", "Lagern bei 46 °F bis 54 °F"],
    "Fahrenheit compares unrounded, 54 °F is above 12 °C",
  );
  await provideStates("283.15", "K");
  await setConfig("cheese-temperature-card", { entity: "sensor.kaesekeller", cheese: "raclette" });
  await expectText(["Genau richtig", "Lagern bei 279 K bis 283 K"], "Kelvin converts the range");
  await checkContrast("the success badge");

  const moreInfo = await tab.evaluate(async () => {
    const opened = new Promise<string>((resolve) =>
      document.addEventListener(
        "hass-more-info",
        (event) => resolve((event as CustomEvent).detail.entityId),
        {
          once: true,
        },
      ),
    );
    const card = document
      .querySelector("cheese-temperature-card")
      ?.shadowRoot?.querySelector("[data-slot=card]") as HTMLElement;
    card.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    return opened;
  });
  check(moreInfo === "sensor.kaesekeller", `Enter on the card opens the more-info dialog (${moreInfo})`);

  await provideStates("40", "%");
  await expectText(
    ["Käsekeller misst nicht in °C, °F oder K."],
    "a unit that isn't a temperature is explained",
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

  await tab.close();
};

try {
  await testInstall("zip");
} finally {
  await browser.close();
  server.stop(true);
  await rm(zipDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n${failures.map((f) => `  ${f}`).join("\n")}`);
  process.exit(1);
}
console.info("\nThe release zip works.");
