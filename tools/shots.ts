import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CASES, open } from "./stage.ts";

const engine = process.argv[2] === "firefox" ? "firefox" : "chromium";
const folder = new URL("../build/shots/", import.meta.url);
mkdirSync(folder, { recursive: true });

for (const { name, config, files } of CASES) {
  const stage = await open({ files, engine });
  await stage.show(config);
  const path = fileURLToPath(new URL(`${name}.png`, folder));
  await stage.page.screenshot({ path });
  console.log(path);
  await stage.browser.close();
}
