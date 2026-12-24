import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

test.use({ deviceScaleFactor: 1 });
test.setTimeout(180_000);

test("wersja deweloperska: pusta mapa, stawianie, podnoszenie i czyszczenie", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), menu = page.locator("#lab"), open = page.locator("#lab-open");
  // Krótki adres przenosi do gry z menu.
  await page.goto("warsztat/index.html");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 90_000 });
  expect(page.url()).toContain("?warsztat");
  await expect(body).toHaveAttribute("data-beasts", "");
  const put = async (shelf: string, name: string | RegExp) => {
    await open.click();
    await menu.getByRole("button", { name: shelf, exact: true }).click();
    await menu.locator("#lab-body").getByRole("button", { name }).first().click();
    await expect(menu).toBeHidden();
  };
  await open.click();
  for (const button of await menu.getByRole("button").all()) { const box = (await button.boundingBox())!; expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44); }
  await page.screenshot({ path: `test-results/warsztat-menu-${info.project.name}.png` });
  await menu.getByRole("button", { name: "Świat i ustawienia" }).click();
  await menu.getByRole("button", { name: "Nikt nie atakuje" }).click();
  await expect(menu.getByRole("button", { name: "Nikt nie atakuje" })).toHaveAttribute("aria-pressed", "true");
  await menu.getByRole("button", { name: "Zamknij" }).click();
  await put("Zwierzęta", /Jaguar$/);
  await expect(body).toHaveAttribute("data-beasts", /^jaguar:/, { timeout: 20_000 });
  await put("Świat i ustawienia", "Usuń stworzenia i ludzi");
  await expect(body).toHaveAttribute("data-beasts", "", { timeout: 20_000 });
  // Wszystkie rośliny naraz, a potem znów pusta mapa.
  await put("Rośliny", /Postaw wszystko/);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/warsztat-rosliny-${info.project.name}.png` });
  await put("Świat i ustawienia", "Wyczyść całą mapę");
  // Narzędzie leży przed graczem: trzeba podejść i podnieść.
  await put("Narzędzia i broń", /Młotek$/);
  await expect(body).toHaveAttribute("data-laid", "hammer:1", { timeout: 20_000 });
  await page.keyboard.down("KeyW");
  await expect(page.locator("#action")).toContainText("Podnieś", { timeout: 60_000 });
  await page.keyboard.up("KeyW");
  await page.locator("#action").click();
  await expect(body).toHaveAttribute("data-bag", /hammer:1/, { timeout: 20_000 });
  expect(errors).toEqual([]);
});
