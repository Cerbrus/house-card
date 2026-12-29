import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { open } from "./stage.ts";

interface Shot {
  name: string;
  floor: string;
  style: string;
  turn: number;
  tilt: number;
  zoom: number;
  target?: [number, number, number];
  time?: string;
  lower?: boolean;
}

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const [house, old, out] = [option("--house"), option("--old"), option("--out")];
if (!house || !old || !out) {
  console.error("usage: node tools/compare.ts --house <result folder> --old <folder with shots.json, states.json and the old pictures> --out <folder>");
  process.exit(2);
}

const { shots, size, place } = JSON.parse(readFileSync(join(old, "shots.json"), "utf8")) as { shots: Shot[]; size: [number, number]; place: { latitude: number; longitude: number } };
const states = JSON.parse(readFileSync(join(old, "states.json"), "utf8"));
const { floors } = JSON.parse(readFileSync(join(house, "house.json"), "utf8")) as { floors: { id: string; name: string; short?: string }[] };
mkdirSync(out, { recursive: true });

const stage = await open({ house, width: size[0] + 300, height: size[1] + 100 });
await stage.page.evaluate(([states, place, cardSize]) => Object.assign(window, { hass: { states, config: place }, cardSize }), [states, place, size] as const);
await stage.show({ type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json" });
await stage.settle();
await stage.page.locator("house-card button", { hasText: "3D" }).click();
await stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 120000 });

const rows: string[] = [];
let current: string | undefined;
let look: string | undefined;
for (const shot of shots) {
  if (shot.style !== look) await stage.press(shot.style);
  look = shot.style;
  if (shot.floor !== current) {
    const floor = floors.find(({ id }) => id === shot.floor)!;
    await stage.press(floor.short ?? floor.name);
  }
  current = shot.floor;
  await stage.page.evaluate(({ turn, tilt, zoom, target, time, lower }) => {
    const card = document.querySelector("house-card") as unknown as { pose(pose: object): void };
    card.pose({ turn, tilt, zoom, ...(target && { target }), time: time ?? null, lighting: time !== undefined, lower: lower ?? true });
  }, shot);
  await stage.page.waitForTimeout(1300);
  const fresh = Buffer.from((await stage.page.evaluate(() => (document.querySelector("house-card") as unknown as { picture(): string }).picture())).split(",")[1]!, "base64");
  writeFileSync(join(out, `${shot.name}-new.png`), fresh);
  const before = readFileSync(join(old, `${shot.name}.png`));
  const result = await stage.page.evaluate(async ([a, b]) => {
    const load = async (data: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      return image;
    };
    const [was, now] = await Promise.all([load(a!), load(b!)]);
    const [width, height] = [Math.min(was.width, now.width), Math.min(was.height, now.height)];
    const pixels = (image: HTMLImageElement) => {
      const canvas = Object.assign(document.createElement("canvas"), { width, height });
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, width, height);
    };
    const [p, q] = [pixels(was), pixels(now)];
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const ctx = canvas.getContext("2d")!;
    const diff = ctx.createImageData(width, height);
    let differing = 0;
    let largest = 0;
    for (let at = 0; at < p.data.length; at += 4) {
      const delta = Math.max(Math.abs(p.data[at]! - q.data[at]!), Math.abs(p.data[at + 1]! - q.data[at + 1]!), Math.abs(p.data[at + 2]! - q.data[at + 2]!), Math.abs(p.data[at + 3]! - q.data[at + 3]!));
      if (delta > 2) differing += 1;
      largest = Math.max(largest, delta);
      diff.data.set(delta > 2 ? [255, 0, 80, 255] : [p.data[at]! / 3, p.data[at + 1]! / 3, p.data[at + 2]! / 3, 255], at);
    }
    ctx.putImageData(diff, 0, 0);
    return { png: canvas.toDataURL("image/png").split(",")[1]!, differing, total: width * height, largest, sizes: [was.width, was.height, now.width, now.height] };
  }, [before.toString("base64"), fresh.toString("base64")]);
  writeFileSync(join(out, `${shot.name}-diff.png`), Buffer.from(result.png, "base64"));
  writeFileSync(join(out, `${shot.name}-old.png`), before);
  const share = ((100 * result.differing) / result.total).toFixed(3);
  console.log(`${shot.name}: ${result.differing} of ${result.total} pixels differ (${share}%), largest step ${result.largest}, sizes ${result.sizes.join(" ")}`);
  rows.push(`<h2>${shot.name}: ${share}% differs</h2><div><img src="${shot.name}-old.png"><img src="${shot.name}-new.png"><img src="${shot.name}-diff.png"></div>`);
}
writeFileSync(join(out, "index.html"), `<!doctype html><meta charset="utf-8"><title>Old and new</title><style>body{background:#222;color:#eee;font-family:sans-serif}div{display:flex;gap:8px}img{width:33%;height:auto}</style><p>Old, new, difference (red is a pixel that differs by more than 2 of 255)</p>${rows.join("")}`);
console.log(`errors: ${stage.errors.join(" | ") || "none"}`);
await stage.browser.close();
