import { readFileSync, writeFileSync } from "node:fs";
import { CASES, EXAMPLE_HASS, open } from "./stage.ts";

const EXPECTED = new URL("./check.txt", import.meta.url);
const lines: string[] = [];
const NOON = new Date("2027-06-21T12:00:00Z");

for (const { name, config, files, init } of CASES) {
  const stage = await open({ files, init });
  await stage.page.clock.setFixedTime(NOON);
  if (name === "example") await stage.page.evaluate((hass) => Object.assign(window, { hass }), EXAMPLE_HASS);
  await stage.show(config);
  lines.push(`## ${name}`);
  if (name === "example") {
    await stage.settle();
    const note = async (what: string) => lines.push(`${what}: ${await stage.probe()}`);
    await note("opens");
    await stage.press("Ground");
    await note("the ground floor with its badges");
    const acted = async (what: string) => lines.push(`${what}: ${await stage.calls()}`);
    await stage.page.locator('house-card .badge[data-id="thermostat"]').click();
    await acted("tap on the thermostat badge");
    await stage.page.locator('house-card .badge[data-id="doorbell"]').click({ force: true });
    await acted("tap on the badge without an entity");
    await note("  it goes through to the front door behind it");
    await stage.tap(790, 590);
    await acted("tap on the floor lamp");
    await stage.tap(330, 230);
    const leaf = await stage.page.evaluate(() => (document.querySelector("house-card") as unknown as { locate(x: number, y: number): [number, number] }).locate(371, 271));
    await stage.page.mouse.move(leaf[0], leaf[1]);
    lines.push(`cursor over the leaf of the opened hall door: ${await stage.page.locator("house-card .plan").evaluate((plan) => getComputedStyle(plan).cursor)}`);
    await stage.page.mouse.click(leaf[0], leaf[1]);
    await stage.settle();
    await note("a tap on that leaf closes the door");
    await stage.hold(790, 590);
    await acted("hold on the floor lamp");
    await stage.tap(580, 630);
    await acted("tap on the window with the shutter");
    await stage.tap(330, 230);
    await note("tap on the hall door opens it");
    await stage.press("Open doors");
    await note("Open doors closes them when one is open");
    await stage.press("Open doors");
    await note("and opens all otherwise");
    await stage.press("Reset view");
    await stage.tap(760, 330);
    await acted("tap on the sofa, which has no entity");
    await note("  so the room zooms");
    await stage.page.keyboard.press("Escape");
    await stage.settle();
    await stage.entities({ "light.example_corner": { state: "on" }, "binary_sensor.example_router": { state: "unavailable" }, "climate.example": { state: "heat", attributes: { current_temperature: 19.4, temperature: 21, hvac_action: "heating" } } });
    await note("lamp on, router gone, heating");
    await stage.press("First");
    await stage.tap(575, 450);
    await note("tap on the bedroom");
    await stage.tap(575, 450);
    await note("tap on it again");
    await stage.tap(180, 330);
    await stage.press("Ground");
    await note("landing zoomed, then the ground floor");
    await stage.tap(575, 330);
    await stage.page.keyboard.press("Escape");
    await stage.settle();
    await note("living room zoomed, then Escape");
    await stage.press("Rotate right");
    lines.push(`room names after a quarter turn in 2D: ${await stage.page.locator("house-card .name").evaluateAll((names) => names.map((name) => `${name.textContent} ${Math.round(name.getBoundingClientRect().top)}`).join(", "))}`);
    await stage.press("Rotate left");
    await stage.press("Outline");
    await stage.press("Zoom in");
    await note("Outline and Zoom in");
    await stage.press("Reset view");
    await note("Reset view");
    const ready = () => stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 120000 });
    const shown = (selector: string) => stage.page.locator(`house-card ${selector}`).evaluateAll((all) => all.filter((one) => one.getBoundingClientRect().width).length);
    await stage.press("3D");
    await ready();
    await stage.settle();
    await note("3D");
    await stage.page.locator('house-card .badge[data-id="router"]').click();
    await acted("tap on the router badge in 3D");
    await stage.page.locator('house-card .stop[aria-label="light.example_corner"]').focus();
    await stage.page.keyboard.press("Enter");
    await acted("Enter on the floor lamp, reached with the keyboard");
    lines.push(`controls in Solid: walls ${await shown(".orbit-walls")}, lighting ${await shown(".orbit-light")}, time ${await shown(".orbit-time .chip")}, doors ${await shown(".orbit-doors")}, cube ${await shown(".view-cube")}`);
    lines.push(`text of the controls can be selected: ${await stage.page.locator("house-card .orbit-slice .mark").first().evaluate((mark) => getComputedStyle(mark).userSelect)}`);
    await stage.press("Roof");
    await stage.press("Outline");
    await note("Roof and Outline");
    lines.push(`controls in Outline: walls ${await shown(".orbit-walls")}, lighting ${await shown(".orbit-light")}, time ${await shown(".orbit-time .chip")}, doors ${await shown(".orbit-doors")}`);
    await stage.press("First");
    await note("First keeps the angle");
    await stage.press("Rotate right");
    await stage.press("Rotate right");
    await stage.press("Zoom in");
    await note("two quarter turns and Zoom in");
    await stage.press("Solid");
    await stage.press("Lower walls");
    await stage.press("Lighting");
    await stage.press("Open doors");
    await note("the three switches");
    await stage.page.locator("house-card .knob").press("End");
    await stage.settle();
    await note("slider to the end with the keyboard");
    await stage.page.locator("house-card .knob").press("Home");
    await stage.settle();
    await note("slider to the top with the keyboard");
    await stage.press("Ground");
    await stage.page.locator('house-card .view-cube .spot[data-view="0 0 1"]').click();
    await stage.settle();
    await note("Ground, cube on Top");
    const box = (await stage.page.locator("house-card .space").boundingBox())!;
    await stage.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await stage.page.mouse.down();
    await stage.page.mouse.move(box.x + box.width / 2 + 131, box.y + box.height / 2 + 60, { steps: 5 });
    await stage.page.mouse.up();
    await stage.settle();
    await note("dragged a tenth of the width");
    await stage.page.mouse.click(box.x + box.width / 2 + 60, box.y + box.height / 2);
    await stage.settle();
    await note("tap on a room");
    await stage.page.keyboard.press("Escape");
    await stage.settle();
    await note("Escape");
    await stage.show(config);
    await stage.settle();
    await stage.press("3D");
    await ready();
    await stage.settle();
    await note("opened again: style, switches and view are remembered");
    await stage.press("Reset view");
    await note("Reset view");
    await stage.press("2D");
    await note("back to 2D");
  } else if (name === "one-storey") {
    await stage.settle();
    await stage.press("3D");
    await stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 120000 });
    await stage.settle();
    lines.push(`3D: ${await stage.probe()}`);
    await stage.press("Roof");
    lines.push(`Roof: ${await stage.probe()}`);
    await stage.press("Ground");
    lines.push(`Ground: ${await stage.probe()}`);
    await stage.show({ ...config, floor: "whole" });
    await stage.settle();
    lines.push(`opened on the roof: ${await stage.probe()}`);
  } else if (name === "no-webgl") {
    await stage.settle();
    lines.push(`opens: ${await stage.probe()}`, `3D button: ${(await stage.page.locator("house-card button", { hasText: "3D" }).isDisabled()) ? "off" : "on"}`);
  } else lines.push(await stage.text());
  lines.push(`errors: ${stage.errors.filter((error) => !/404/.test(error)).map((error) => error.split("\n")[0]!.replace(/\. .*$/, ".")).join(" | ") || "none"}`, "");
  await stage.browser.close();
}

const stage = await open();
const refused = await stage.page.evaluate(() => {
  try {
    (document.createElement("house-card") as HTMLElement & { setConfig(config: object): void }).setConfig({ type: "custom:house-card" });
    return "accepted";
  } catch (error) {
    return (error as Error).message;
  }
});
const listed = await stage.page.evaluate(() => JSON.stringify((window as unknown as { customCards: object[] }).customCards));
lines.push("## configuration without a house", refused, "", "## card picker", listed, "");
await stage.browser.close();

const result = lines.join("\n");
if (process.argv.includes("--update")) {
  writeFileSync(EXPECTED, result);
  console.log("check.txt updated");
} else if (result === readFileSync(EXPECTED, "utf8").replaceAll("\r\n", "\n")) {
  console.log("check passed");
} else {
  console.log(result);
  console.error("check failed: the lines above differ from tools/check.txt");
  process.exitCode = 1;
}
