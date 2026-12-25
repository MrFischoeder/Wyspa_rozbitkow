import { createRequire } from "node:module";
import { expect, it, vi } from "vitest";

vi.mock("../src/assets/film/intro-pion.mp4", () => ({ default: "pion.mp4" }));
vi.mock("../src/assets/film/intro-poziom.mp4", () => ({ default: "poziom.mp4" }));

it("każde ujęcie intra ma swój podpis, który mieści się w jego czasie", async () => {
  const { captions } = await import("../src/ui/film"), { shots } = createRequire(import.meta.url)("../tools/film/shots.cjs") as { shots: { seconds: number }[] };
  expect(captions).toHaveLength(shots.length);
  let start = 0;
  shots.forEach(({ seconds }, i) => {
    expect(captions[i]![0]).toBeGreaterThanOrEqual(start);
    expect(captions[i]![0]).toBeLessThan(start + 1);
    start += seconds - 0.4;
  });
});
