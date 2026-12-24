import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./helpers";

test.use({ deviceScaleFactor: 1 });
test.setTimeout(180_000);

const position = async (page: Page) => (await page.locator("body").getAttribute("data-pos"))!.split(",").map(Number) as [number, number];

test("bieg i skok: przyciski, klawisze i stamina", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), stamina = async () => Number(/\d+/.exec((await page.locator("#stamina").textContent())!)![0]);
  await page.goto("?heks=0&x=-150&z=0&kat=200&godzina=12&spokoj");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  const run = page.getByRole("button", { name: "Biegnij" }), sneak = page.getByRole("button", { name: "Skradaj się" });
  await expect(page.getByRole("button", { name: "Skok" })).toHaveCount(0);
  expect((await run.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await sneak.click();
  await run.click();
  // Biegnąc, nie da się skradać.
  await expect(sneak).toHaveAttribute("aria-pressed", "false");
  await expect(run).toHaveAttribute("aria-pressed", "true");
  const before = await position(page);
  await page.keyboard.down("KeyW");
  await expect(body).toHaveAttribute("data-pace", "bieg", { timeout: 20_000 });
  await expect.poll(stamina, { timeout: 60_000 }).toBeLessThan(95);
  await page.screenshot({ path: `test-results/bieg-${info.project.name}.png` });
  await page.keyboard.up("KeyW");
  await expect(body).toHaveAttribute("data-pace", "", { timeout: 20_000 });
  const after = await position(page);
  expect(Math.hypot(after[0] - before[0], after[1] - before[1])).toBeGreaterThan(5);
  await run.click();
  await expect(run).toHaveAttribute("aria-pressed", "false");
  // Skok trwa niecałą sekundę, więc pilnuje go sama strona, a nie wolny test.
  await page.evaluate(() => new MutationObserver(() => { const { pace, leaps } = document.body.dataset; if (pace === "skok") document.body.dataset.leaps = leaps ?? "1"; }).observe(document.body, { attributeFilter: ["data-pace"] }));
  // Spacja na zaznaczonym przycisku wciska ten przycisk, więc najpierw trzeba z niego zejść.
  await run.blur();
  await page.keyboard.press("Space");
  await expect(body).toHaveAttribute("data-leaps", "1", { timeout: 20_000 });
  await expect(body).toHaveAttribute("data-pace", "", { timeout: 20_000 });
  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyW");
  await expect(body).toHaveAttribute("data-pace", "bieg", { timeout: 20_000 });
  await page.keyboard.up("KeyW");
  await page.keyboard.up("ShiftLeft");
  expect(errors).toEqual([]);
});
