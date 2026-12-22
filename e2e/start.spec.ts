import { expect, test } from "@playwright/test";

test("strona startowa działa i pokazuje wersję", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  await page.goto("./?debug");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("heading", { name: "Wyspa Rozbitków" })).toBeVisible();
  await expect(page.locator("#version")).toHaveText(/^v\d+\.\d+\.\d+ · \S+$/);
  await expect(page.locator("#debug")).toContainText("trójkątów");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.screenshot({ path: `test-results/start-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
