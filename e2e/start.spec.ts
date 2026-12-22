import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

test("wyspa się wyświetla, a kliknięcie strefy prowadzi postać", async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto("./?debug");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.locator("#version")).toHaveText(/^v\d+\.\d+\.\d+ · \S+$/);
  await expect(page.locator("#debug")).toContainText("trójkątów", { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Plaża Rozbitków" })).toBeVisible();
  await expect(page.locator(".pin")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `test-results/start-${info.project.name}.png` });

  // Dotknięcie samego terenu obok znacznika, nie przycisku.
  const pin = (await page.locator('.pin[data-zone="1"]').boundingBox())!;
  await page.mouse.click(pin.x + 24, pin.y + 24 + 42);
  await expect(page.locator("body")).toHaveAttribute("data-zone", "1", { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Palmowy Gaj" })).toBeVisible();
  expect(errors).toEqual([]);
});
