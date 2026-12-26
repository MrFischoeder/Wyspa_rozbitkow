import { expect, test, type Page } from "@playwright/test";

// Gra bez wybranego języka jest po angielsku.
test.use({ storageState: { cookies: [], origins: [] } });

/** Polskie litery w tym, co widać na stronie. Skrypty mają w sobie oba języki, więc się nie liczą. */
const polish = (page: Page) => page.evaluate(() => [...document.querySelectorAll("body *")].filter((one) => one.nodeName !== "SCRIPT").flatMap((one) => [...[...one.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent!), ...["title", "aria-label", "placeholder"].map((name) => one.getAttribute(name) ?? "")]).filter((text) => /[ąćęłńśźż]/i.test(text.replaceAll("Wrońska", ""))));

test("gra jest po angielsku, a menu przełącza ją na polski i z powrotem", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("?heks=1&x=95&z=128&mam=axe,woodShield");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 90_000 });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#place-name")).toHaveText("Heart of the Island");
  await expect(page.locator("#bag-open")).toContainText("Backpack");
  expect(await polish(page)).toEqual([]);
  await page.locator("#bag-open").click();
  for (const tab of ["bag", "clothes", "craft"]) {
    await page.locator(`#tab-${tab}`).click();
    expect(await polish(page)).toEqual([]);
  }
  await page.locator("#panel-body input").fill("rope");
  await expect(page.locator("#panel-body")).toContainText("Rope");
  await page.screenshot({ path: `test-results/angielski-receptury-${info.project.name}.png` });

  await page.goto("./");
  const language = page.locator('#menu [data-key="language"]');
  await expect(page.locator("#menu-title")).toHaveText("Castaway Island", { timeout: 60_000 });
  const skip = page.locator("#film-skip");
  if (await skip.isVisible()) await skip.click();
  await expect(language).toContainText("Polski");
  expect(await polish(page)).toEqual([]);
  await language.click();
  await expect(page.locator("#menu-title")).toHaveText("Wyspa Rozbitków", { timeout: 60_000 });
  await expect(page).toHaveTitle("Wyspa Rozbitków");
  await expect(page.locator("#bag-open")).toContainText("Plecak");
  if (await skip.isVisible()) await skip.click();
  await expect(language).toContainText("English");
  await language.click();
  await expect(page.locator("#menu-title")).toHaveText("Castaway Island", { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test("poradnik i wspólna wyspa też są po angielsku", async ({ page }) => {
  await page.goto("razem/");
  await expect(page.locator("#lobby h1")).toHaveText("Together on the island");
  expect(await polish(page)).toEqual([]);
  await page.locator("#language").click();
  await expect(page.locator("#lobby h1")).toHaveText("Razem na wyspie");
  // Wybór działa na każdej stronie, a poradnik ma dla każdego języka osobny adres.
  await page.goto("poradnik/#fabula");
  await expect(page).toHaveURL(/poradnik\/pl\/#fabula$/);
  await expect(page.locator("h1")).toHaveText("Poradnik rozbitka");
  await page.locator("#language").click();
  await expect(page).toHaveURL(/poradnik\/(#fabula)?$/);
  await expect(page.locator("h1")).toHaveText("Castaway's Guide");
  expect(await polish(page)).toEqual([]);
});
