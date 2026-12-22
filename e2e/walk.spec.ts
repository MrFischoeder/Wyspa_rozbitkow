import { expect, test } from "@playwright/test";
import { zones } from "../src/game/data/zones";
import { collectErrors } from "./helpers";

// Test przechodzi 25 stref na programowej karcie graficznej, więc rysuje mniej pikseli.
test.use({ deviceScaleFactor: 1 });

test("da się przejść całą wyspę", async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./?debug");
  const size = 5;
  for (let step = 0; step < zones.length; step++) {
    const row = Math.floor(step / size), column = step % size;
    const zone = row * size + (row % 2 ? size - 1 - column : column);
    if (step > 0) await page.locator(`.pin[data-zone="${zone}"]`).click();
    await expect(page.locator("body")).toHaveAttribute("data-zone", String(zone), { timeout: 30_000 });
    await expect(page.locator("#place-name")).toHaveText(zones[zone]!.name);
    if (process.env.SHOTS) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `test-results/strefy/${info.project.name}-${String(zone).padStart(2, "0")}.png` });
    }
  }
  await expect(page.locator("#progress")).toHaveText("Odkryte miejsca: 25 z 25");

  // Oddalenie: cała odkryta wyspa w budżecie z planu.
  await page.locator("#scene").hover({ position: { x: 190, y: 300 } });
  if (info.project.name === "komputer") for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 400);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `test-results/wyspa-${info.project.name}.png` });
  const [, triangles, calls] = (await page.locator("#debug").innerText()).split("\n").map((line) => parseInt(line, 10));
  expect(triangles).toBeLessThan(150_000);
  expect(calls).toBeLessThan(100);
  expect(errors).toEqual([]);
});
