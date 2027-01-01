import { expect, test } from "vitest";
import { colourOf } from "../src/render/kelvin.ts";

const shares = (colour: string) => [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16));

test("a warm lamp is orange, daylight is close to white and a cold lamp is blue", () => {
  const [warm, day, cold] = [2700, 6500, 9000].map((kelvin) => shares(colourOf(kelvin)));
  expect(warm![0]).toBe(255);
  expect(warm![2]).toBeLessThan(warm![1]!);
  expect(Math.max(...day!) - Math.min(...day!)).toBeLessThan(6);
  expect(cold![2]).toBe(255);
  expect(cold![0]).toBeLessThan(cold![2]!);
});

test("a warmer lamp has less blue", () => {
  const blue = [2200, 2700, 3000, 4000, 5000].map((kelvin) => shares(colourOf(kelvin))[2]!);
  expect(blue).toEqual([...blue].sort((a, b) => a - b));
});
