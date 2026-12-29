import { readFileSync } from "node:fs";
import { open } from "./stage.ts";

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const engine = args.includes("firefox") ? "firefox" : "chromium";
const house = option("--house");
const [x, y] = (option("--room") ?? "575,330").split(",").map(Number) as [number, number];

const stage = await open({ engine, house, width: 1920, height: 1200, scale: 1.5 });
await stage.show({ type: "custom:house-card", house: "/house/house.json", devices: "/house/devices.json" });
await stage.settle();
if (house) {
  const { floors, floor } = JSON.parse(readFileSync(`${house}/house.json`, "utf8")) as { floor?: string; floors: { id: string; name: string; short?: string }[] };
  const start = floors.find(({ id }) => id === floor) ?? floors[0]!;
  await stage.press(start.short ?? start.name);
}

const watch = () => stage.page.evaluate(() => new Promise<number[]>((done) => {
  const times: number[] = [];
  const began = performance.now();
  const tick = (now: number) => {
    times.push(now);
    if (now - began < 700) requestAnimationFrame(tick);
    else done(times.slice(1).map((time, at) => time - times[at]!));
  };
  requestAnimationFrame(tick);
}));
const at = await stage.page.evaluate(([x, y]) => (document.querySelector("house-card") as unknown as { locate(x: number, y: number): [number, number] }).locate(x!, y!), [x, y]);

for (const direction of ["zoom in", "zoom out"]) {
  const watching = watch();
  await stage.page.mouse.click(at[0], at[1]);
  const gaps = await watching;
  const sorted = [...gaps].sort((a, b) => a - b);
  console.log(`${engine}, ${direction}: ${gaps.length} frames in 0.7 s, median ${sorted[Math.floor(sorted.length / 2)]!.toFixed(1)} ms, longest ${sorted.at(-1)!.toFixed(1)} ms`);
  await stage.settle();
}
const cost = await stage.page.evaluate(() => {
  const card = document.querySelector("house-card") as unknown as { redraw(): void };
  const began = performance.now();
  for (let at = 0; at < 30; at++) card.redraw();
  return (performance.now() - began) / 30;
});
console.log(`${engine}: drawing the floor once takes ${cost.toFixed(2)} ms at 2880 x 1800`);
await stage.browser.close();
