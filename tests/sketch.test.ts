import { describe, expect, it } from "vitest";
import { Sketch } from "../src/render/sketch.ts";

type Point = [number, number, number];
type Packed = { pack(): Float32Array };
type Drawing = { solid(bottom: Point[], top: Point[], colour: number[], options: object): void; opaque: { position: Packed; normal: Packed } };

const outwardShare = (bottom: Point[], top: Point[]) => {
  const sketch = new Sketch() as unknown as Drawing;
  sketch.solid(bottom, top, [1, 1, 1], { lines: false, back: true });
  const [positions, normals] = [sketch.opaque.position.pack(), sketch.opaque.normal.pack()];
  const middle = [0, 1, 2].map((k) => [...bottom, ...top].reduce((sum, p) => sum + p[k]!, 0) / (bottom.length + top.length));
  let outward = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const centre = [0, 1, 2].map((k) => (positions[i + k]! + positions[i + 3 + k]! + positions[i + 6 + k]!) / 3);
    if ([0, 1, 2].reduce((sum, k) => sum + (centre[k]! - middle[k]!) * normals[i + k]!, 0) > 0) outward++;
  }
  return outward / (positions.length / 9);
};

describe("a solid that ends in a line", () => {
  const foot: Point[] = [[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0]];
  const ridge: Point[] = [[5, 0, 5], [5, 0, 5], [5, 10, 5], [5, 10, 5]];

  it("faces outward whichever way its ring runs", () => {
    expect(outwardShare(foot, ridge)).toBe(1);
    expect(outwardShare([...foot].reverse(), [...ridge].reverse())).toBe(1);
  });
});
