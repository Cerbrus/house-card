import { readFileSync, writeFileSync } from "node:fs";
import { CASES, open } from "./stage.ts";

const EXPECTED = new URL("./check.txt", import.meta.url);
const lines: string[] = [];

for (const { name, config, files } of CASES) {
  const stage = await open({ files });
  await stage.show(config);
  lines.push(`## ${name}`);
  if (name === "example") {
    await stage.settle();
    const note = async (what: string) => lines.push(`${what}: ${await stage.probe()}`);
    await note("opens");
    await stage.tap(575, 330);
    await note("tap on the bedroom");
    await stage.tap(575, 330);
    await note("tap on it again");
    await stage.tap(180, 330);
    await stage.press("Ground");
    await note("landing zoomed, then the ground floor");
    await stage.tap(575, 330);
    await stage.page.keyboard.press("Escape");
    await stage.settle();
    await note("living room zoomed, then Escape");
    await stage.press("Outline");
    await stage.press("Zoom in");
    await note("Outline and Zoom in");
    await stage.press("Reset view");
    await note("Reset view");
    await stage.press("3D");
    await stage.page.waitForFunction(() => (document.querySelector("house-card") as unknown as { probe(): { ready?: boolean } }).probe().ready, undefined, { timeout: 120000 });
    await note("3D");
    await stage.press("Roof");
    await stage.press("Transparent");
    await note("Roof and Transparent");
    await stage.press("First");
    await stage.press("Reset view");
    await note("First and Reset view");
    await stage.press("2D");
    await note("back to 2D");
  } else lines.push(await stage.text());
  lines.push(`errors: ${stage.errors.filter((error) => !/404/.test(error)).join(" | ") || "none"}`, "");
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
