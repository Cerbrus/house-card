import { readFileSync } from "node:fs";
import * as drawn from "@mdi/js";
import { type Browser, type Page, chromium, firefox } from "playwright";

const ROOT = new URL("../", import.meta.url);
const ORIGIN = "http://house.test";
const ICONS = "/icon/";
const pathOf = (icon: string) => (drawn as Record<string, string>)[icon.replace(/^mdi:/, "mdi-").replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())] ?? "";
const TYPES: Record<string, string> = { html: "text/html", js: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png", webp: "image/webp" };
const PAGE = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; background: var(--primary-background-color); font-family: sans-serif; --primary-background-color: #111; --card-background-color: #1c1c1c; --primary-text-color: #e1e1e1; --divider-color: #444; --primary-color: #03a9f4; --header-height: 56px; }
  @media (max-width: 870px) { aside { display: none; } }
  aside { flex: 0 0 256px; background: #1c1c1c; border-right: 1px solid var(--divider-color); }
  main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  header { flex: 0 0 var(--header-height); background: #1c1c1c; border-bottom: 1px solid var(--divider-color); }
  section { flex: 1; min-height: 0; overflow: auto; }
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
    static observedAttributes = ["icon"];

    constructor() {
      super();
      this.attachShadow({ mode: "open" }).innerHTML = '<style>:host { display: inline-flex; width: var(--mdc-icon-size, 24px); height: var(--mdc-icon-size, 24px); }</style><svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor"><path/></svg>';
    }

    attributeChangedCallback(attribute, before, name) {
      this.icon = name;
    }

    set icon(name) {
      fetch("/icon/" + name).then((answer) => answer.text()).then((path) => this.shadowRoot.querySelector("path").setAttribute("d", path));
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
  calls: () => Promise<string>;
  hold: (x: number, y: number) => Promise<void>;
  entities: (states: Record<string, { state: string; attributes?: Record<string, unknown> }>) => Promise<void>;
}

export interface StageOptions {
  width?: number;
  height?: number;
  engine?: "chromium" | "firefox";
  files?: Record<string, unknown>;
  house?: string;
  scale?: number;
  init?: string;
  touch?: boolean;
}

export async function open({ width = 1310, height = 760, engine = "chromium", files = {}, house, scale = 1, init, touch = false }: StageOptions = {}): Promise<Stage> {
  const browser = await (engine === "firefox" ? firefox.launch({ firefoxUserPrefs: { "widget.windows.window_occlusion_tracking.enabled": false, "privacy.reduceTimerPrecision": false } }) : chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] }));
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch && engine !== "firefox" });
  if (init) await page.addInitScript(init);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => /error|warn/.test(message.type()) && errors.push(message.text().slice(0, 300)));
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: TYPES.html, body: PAGE });
    if (path.startsWith(ICONS)) return route.fulfill({ contentType: "text/plain", body: pathOf(decodeURIComponent(path.slice(ICONS.length))) });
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
      const calls: string[] = ((window as unknown as { calls?: string[] }).calls ??= []);
      if (!(window as unknown as { listening?: boolean }).listening) {
        Object.assign(window, { listening: true });
        document.addEventListener("hass-more-info", (event) => calls.push(`info ${(event as CustomEvent).detail.entityId}`));
        window.addEventListener("location-changed", () => calls.push(`navigate ${location.pathname}`));
      }
      const given = hass ?? (states ? { states } : undefined);
      if (given) {
        (card as unknown as { hass: object }).hass = {
          formatEntityState: ({ state, attributes }: { state: string; attributes: Record<string, unknown> }) => [state, attributes.unit_of_measurement].filter((part) => part !== undefined).join(" "),
          formatEntityAttributeValue: ({ attributes }: { attributes: Record<string, unknown> }, name: string) => `${attributes[name]}${({ temperature: " °C", current_temperature: " °C", current_position: "%" } as Record<string, string>)[name] ?? ""}`,
          callService: async (domain: string, service: string, data?: object, target?: object) => void calls.push(`call ${domain}.${service} ${JSON.stringify({ ...data, ...target })}`),
          ...given,
        };
      }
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
    const exactly = new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);
    await page.locator("house-card button:not(.badge)", { hasText: exactly }).or(page.locator(`house-card button[aria-label="${name}"]:not(.badge)`)).filter({ visible: true }).first().click();
    await settle();
  };
  const calls = () => page.evaluate(() => (window as unknown as { calls?: string[] }).calls?.splice(0).join(", ") || "nothing");
  const hold = async (x: number, y: number) => {
    const at = await page.evaluate(([x, y]) => (document.querySelector("house-card") as unknown as { locate(x: number, y: number): [number, number] }).locate(x!, y!), [x, y]);
    await page.mouse.move(at[0], at[1]);
    await page.mouse.down();
    await page.waitForTimeout(650);
    await page.mouse.up();
    await settle();
  };
  const entities: Stage["entities"] = async (states) => {
    await page.evaluate((states) => {
      const card = document.querySelector("house-card") as unknown as { hass: { states: object } };
      const full = Object.fromEntries(Object.entries(states).map(([id, entity]) => [id, { entity_id: id, attributes: {}, ...entity }]));
      card.hass = { ...card.hass, states: { ...card.hass.states, ...full } };
    }, states);
    await settle();
  };
  return { browser, page, errors, show, text, probe, tap, press, settle, calls, hold, entities };
}

export const EXAMPLE_HASS = {
  config: { latitude: 52.1, longitude: 5.1 },
  states: {
    "climate.example": { entity_id: "climate.example", state: "heat", attributes: { current_temperature: 20.5, temperature: 21, hvac_action: "idle" } },
    "binary_sensor.example_router": { entity_id: "binary_sensor.example_router", state: "on", attributes: {} },
    "light.example_corner": { entity_id: "light.example_corner", state: "off", attributes: {} },
    "cover.example_front": { entity_id: "cover.example_front", state: "open", attributes: { current_position: 80 } },
    "weather.example": { entity_id: "weather.example", state: "sunny", attributes: { cloud_coverage: 0 } },
  },
};

export const NO_WEBGL = `{
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    return /webgl/.test(type) ? null : get.call(this, type, ...rest);
  };
}`;

export const CASES: { name: string; config: object; files?: Record<string, unknown>; init?: string }[] = [
  { name: "example", config: { type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json", floor: "first", view: "2d" } },
  {
    name: "broken",
    config: { type: "custom:house-card", house: "/broken/house.json", devices: "/broken/devices.json" },
    files: {
      "/broken/house.json": { format: 1, name: "Broken house", width: 800, height: 600, wallHeight: 250, models: ["missing.json", "newer.json"], floors: [{ id: "ground", name: "Ground floor" }] },
      "/broken/newer.json": { format: 2, models: {} },
      "/broken/devices.json": "{ not json",
    },
  },
  { name: "no-webgl", config: { type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json" }, init: NO_WEBGL },
  { name: "no-house", config: { type: "custom:house-card", house: "/nowhere/house.json" } },
  {
    name: "no-roof",
    config: { type: "custom:house-card", house: "/roofless/house.json" },
    files: { "/roofless/house.json": { format: 1, width: 400, height: 300, wallHeight: 250, floors: [{ id: "ground", name: "Ground floor", walls: [{ id: "front", x1: 0, y1: 0, x2: 400, y2: 0, thickness: 30 }] }] } },
  },
  {
    name: "one-storey",
    config: { type: "custom:house-card", house: "/bungalow/house.json" },
    files: {
      "/bungalow/house.json": {
        format: 1,
        width: 460,
        height: 360,
        wallHeight: 250,
        floors: [
          {
            id: "ground",
            name: "Ground floor",
            short: "Ground",
            storey: 275,
            walls: [
              { id: "back", x1: 30, y1: 30, x2: 430, y2: 30, thickness: 30 },
              { id: "right", x1: 430, y1: 30, x2: 430, y2: 330, thickness: 30 },
              { id: "front", x1: 430, y1: 330, x2: 30, y2: 330, thickness: 30 },
              { id: "left", x1: 30, y1: 330, x2: 30, y2: 30, thickness: 30 },
            ],
            areas: [{ id: "room", name: "Room", points: [{ x: 45, y: 45 }, { x: 415, y: 45 }, { x: 415, y: 315 }, { x: 45, y: 315 }], color: "#c9a877" }],
          },
          { id: "whole", name: "Whole house", short: "Roof", whole: true, roof: { base: 275, pitch: { eave: 0, ridge: 130, from: 30, to: 330 }, sides: [15, 445], overhang: 20, thickness: 12 } },
        ],
      },
    },
  },
  {
    name: "mistakes",
    config: { type: "custom:house-card", house: "/mistakes/house.json" },
    files: {
      "/mistakes/house.json": { format: 1, width: 800, height: 600, floors: [{ id: "ground", name: "Ground floor", walls: [{ id: "front", x1: 0, y1: 0, x2: "800", y2: 0, thickness: 30, colour: "#fff" }] }] },
    },
  },
];
