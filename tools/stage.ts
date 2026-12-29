import { readFileSync } from "node:fs";
import { type Browser, type Page, chromium, firefox } from "playwright";

const ROOT = new URL("../", import.meta.url);
const ORIGIN = "http://house.test";
const TYPES: Record<string, string> = { html: "text/html", js: "text/javascript", json: "application/json" };
const PAGE = `<!doctype html>
<meta charset="utf-8">
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; background: var(--primary-background-color); font-family: sans-serif; --primary-background-color: #111; --card-background-color: #1c1c1c; --primary-text-color: #e1e1e1; --divider-color: #444; --primary-color: #03a9f4; --header-height: 56px; }
  aside { flex: 0 0 256px; background: #1c1c1c; border-right: 1px solid var(--divider-color); }
  main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  header { flex: 0 0 var(--header-height); background: #1c1c1c; border-bottom: 1px solid var(--divider-color); }
  section { flex: 1; min-height: 0; overflow: auto; padding: 8px; }
</style>
<aside></aside>
<main><header></header><section></section></main>
<script type="module">
  customElements.define("ha-card", class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = '<style>:host { display: block; overflow: hidden; border-radius: 12px; border: var(--ha-card-border-width, 1px) solid var(--divider-color); background: var(--card-background-color); }</style><slot></slot>';
    }
  });
  customElements.define("ha-icon", class extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = '<style>:host { display: inline-flex; width: var(--mdc-icon-size, 24px); height: var(--mdc-icon-size, 24px); }</style><svg viewBox="0 0 24 24" width="100%" height="100%"><circle cx="12" cy="12" r="7" fill="currentColor"/></svg>';
    }
  });
</script>`;

export interface Stage {
  browser: Browser;
  page: Page;
  errors: string[];
  show: (config: object) => Promise<void>;
  text: () => Promise<string>;
  probe: () => Promise<string>;
  tap: (x: number, y: number) => Promise<void>;
  press: (name: string) => Promise<void>;
  settle: () => Promise<void>;
}

export interface StageOptions {
  width?: number;
  height?: number;
  engine?: "chromium" | "firefox";
  files?: Record<string, unknown>;
  house?: string;
  scale?: number;
}

export async function open({ width = 1310, height = 760, engine = "chromium", files = {}, house, scale = 1 }: StageOptions = {}): Promise<Stage> {
  const browser = await (engine === "firefox" ? firefox.launch({ firefoxUserPrefs: { "widget.windows.window_occlusion_tracking.enabled": false, "privacy.reduceTimerPrecision": false } }) : chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] }));
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => /error|warn/.test(message.type()) && errors.push(message.text().slice(0, 300)));
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: TYPES.html, body: PAGE });
    if (path in files) return route.fulfill({ contentType: TYPES.json, body: typeof files[path] === "string" ? (files[path] as string) : JSON.stringify(files[path]) });
    const file = path === "/house-card.js" ? "build/house-card.js" : path.startsWith("/house/") ? `build/example${path.slice("/house".length)}` : undefined;
    try {
      if (!file) throw new Error("unknown");
      const body = house && path.startsWith("/house/") ? readFileSync(`${house}${path.slice("/house".length)}`) : readFileSync(new URL(file, ROOT));
      return route.fulfill({ contentType: TYPES[file.split(".").at(-1) ?? ""] ?? "text/plain", body });
    } catch {
      return route.fulfill({ status: 404, body: "Not found" });
    }
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ type: "module", url: "/house-card.js" });
  await page.waitForFunction(() => customElements.get("house-card"));
  const show = async (config: object) => {
    await page.evaluate((config) => {
      const card = document.createElement("house-card") as HTMLElement & { setConfig(config: object): void };
      card.setConfig(config);
      document.querySelector("section")!.replaceChildren(card);
      const { states, hass, cardSize } = window as unknown as { states?: object; hass?: object; cardSize?: [number, number] };
      if (cardSize) {
        card.style.width = `${cardSize[0]}px`;
        card.style.setProperty("--house-card-height", `${cardSize[1]}px`);
        card.style.setProperty("--ha-card-border-width", "0px");
      }
      if (hass ?? states) (card as unknown as { hass: object }).hass = hass ?? { states };
    }, config);
    await page.waitForFunction(() => !document.querySelector("house-card")!.shadowRoot!.querySelector("ha-card.loading"));
  };
  const text = () => page.evaluate(() => {
    const card = document.querySelector("house-card")!.shadowRoot!.querySelector("ha-card")!;
    return [...card.querySelectorAll("h2, li, p")].map((line) => line.textContent).join("\n");
  });
  const probe = () => page.evaluate(() => JSON.stringify((document.querySelector("house-card") as unknown as { probe(): object }).probe()));
  const settle = async () => {
    await page.waitForFunction(() => {
      const card = document.querySelector("house-card") as unknown as { probe(): object } & { last?: string };
      const now = JSON.stringify(card.probe());
      const same = now === card.last;
      card.last = now;
      return same;
    }, undefined, { polling: 150 });
    await page.waitForTimeout(450);
  };
  const tap = async (x: number, y: number) => {
    const at = await page.evaluate(([x, y]) => (document.querySelector("house-card") as unknown as { locate(x: number, y: number): [number, number] }).locate(x!, y!), [x, y]);
    await page.mouse.click(at[0], at[1]);
    await settle();
  };
  const press = async (name: string) => {
    await page.locator("house-card button", { hasText: name }).or(page.locator(`house-card button[aria-label="${name}"]`)).filter({ visible: true }).first().click();
    await settle();
  };
  return { browser, page, errors, show, text, probe, tap, press, settle };
}

export const CASES: { name: string; config: object; files?: Record<string, unknown> }[] = [
  { name: "example", config: { type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json", floor: "first" } },
  {
    name: "broken",
    config: { type: "custom:house-card", house: "/broken/house.json", devices: "/broken/devices.json" },
    files: {
      "/broken/house.json": { format: 1, name: "Broken house", width: 800, height: 600, wallHeight: 250, models: ["missing.json", "newer.json"], floors: [{ id: "ground", name: "Ground floor" }] },
      "/broken/newer.json": { format: 2, models: {} },
      "/broken/devices.json": "{ not json",
    },
  },
  { name: "no-house", config: { type: "custom:house-card", house: "/nowhere/house.json" } },
  {
    name: "mistakes",
    config: { type: "custom:house-card", house: "/mistakes/house.json" },
    files: {
      "/mistakes/house.json": { format: 1, width: 800, height: 600, floors: [{ id: "ground", name: "Ground floor", walls: [{ id: "front", x1: 0, y1: 0, x2: "800", y2: 0, thickness: 30, colour: "#fff" }] }] },
    },
  },
];
