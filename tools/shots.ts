import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CASES, EXAMPLE_HASS, open } from "./stage.ts";

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const engine = args.includes("firefox") ? "firefox" : "chromium";
const house = option("--house");
const folder = option("--out") ? pathToFileURL(`${option("--out")}/`) : new URL("../build/shots/", import.meta.url);
mkdirSync(folder, { recursive: true });

if (house) {
  const { floors } = JSON.parse(readFileSync(`${house}/house.json`, "utf8")) as { floors: { id: string; name: string; short?: string; whole?: boolean }[] };
  const states = option("--states") ? JSON.parse(readFileSync(option("--states")!, "utf8")) : undefined;
  const stage = await open({ house, engine });
  if (states) await stage.page.evaluate((states) => Object.assign(window, { states }), states);
  await stage.show({ type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json", view: "2d" });
  await stage.settle();
  for (const style of ["Normal", "Outline"]) {
    await stage.press(style);
    for (const floor of floors.filter(({ whole }) => !whole)) {
      await stage.press(floor.short ?? floor.name);
      const path = fileURLToPath(new URL(`${floor.id}-${style.toLowerCase()}.png`, folder));
      await stage.page.screenshot({ path });
      console.log(path);
    }
  }
  if (floors.some(({ whole }) => whole)) {
    await stage.press("3D");
    await stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 60000 });
    await stage.settle();
    const path = fileURLToPath(new URL("3d.png", folder));
    await stage.page.screenshot({ path });
    console.log(path);
  }
  console.log(`errors: ${stage.errors.join(" | ") || "none"}`);
  await stage.browser.close();
  process.exit(0);
}

{
  const stage = await open({ engine, width: 390, height: 780, touch: true });
  await stage.page.evaluate((hass) => Object.assign(window, { hass }), EXAMPLE_HASS);
  await stage.show({ type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json" });
  await stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 60000 });
  await stage.settle();
  await stage.page.screenshot({ path: fileURLToPath(new URL("phone-3d.png", folder)) });
  await stage.press("2D");
  await stage.page.screenshot({ path: fileURLToPath(new URL("phone-2d.png", folder)) });
  await stage.browser.close();
}

for (const { name, config, files } of CASES.filter((one) => !one.init)) {
  const stage = await open({ files, engine });
  if (name === "example") await stage.page.evaluate((hass) => Object.assign(window, { hass }), EXAMPLE_HASS);
  await stage.show(config);
  const shoot = async (label: string) => {
    const path = fileURLToPath(new URL(`${label}.png`, folder));
    await stage.page.screenshot({ path });
    console.log(path);
  };
  if (name === "example") {
    await stage.settle();
    await shoot("example-first");
    await stage.press("Ground");
    await shoot("example-ground");
    await stage.tap(330, 230);
    await shoot("example-door-open");
    await stage.tap(575, 330);
    await shoot("example-living-room");
    await stage.press("Reset view");
    await stage.press("Outline");
    await shoot("example-outline");
    await stage.press("3D");
    await stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 60000 });
    for (const style of ["Solid", "Transparent", "Outline", "Wireframe"]) {
      await stage.press(style);
      await stage.page.waitForTimeout(800);
      await shoot(`example-3d-${style.toLowerCase()}`);
    }
    await stage.press("Solid");
    await stage.press("Roof");
    await stage.page.waitForTimeout(800);
    await shoot("example-3d-roof");
    await stage.press("Ground");
    await stage.press("Open doors");
    await stage.page.locator("house-card .orbit-time .chip").click();
    await stage.page.waitForTimeout(1200);
    await shoot("example-3d-doors-and-time");
  } else await shoot(name);
  await stage.browser.close();
}
