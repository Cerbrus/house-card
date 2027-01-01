const ADAPTED = 0.6;
const WHITE = 255;
const [COLDEST, WARMEST] = [12000, 1000];

const glowing = (kelvin: number): [number, number, number] => {
  const heat = kelvin / 100;
  const red = heat <= 66 ? WHITE : 329.698727446 * (heat - 60) ** -0.1332047592;
  const green = heat <= 66 ? 99.4708025861 * Math.log(heat) - 161.1195681661 : 288.1221695283 * (heat - 60) ** -0.0755148492;
  const blue = heat >= 66 ? WHITE : heat <= 19 ? 0 : 138.5177312231 * Math.log(heat - 10) - 305.0447927307;
  return [red, green, blue];
};

export function colourOf(kelvin: number): string {
  const seen = glowing(Math.min(COLDEST, Math.max(WARMEST, kelvin))).map((share) => Math.round(Math.min(WHITE, Math.max(0, share)) * (1 - ADAPTED) + WHITE * ADAPTED));
  return `#${seen.map((share) => share.toString(16).padStart(2, "0")).join("")}`;
}
