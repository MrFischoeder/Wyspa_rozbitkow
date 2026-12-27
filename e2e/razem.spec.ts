import { expect, test, type Page } from "@playwright/test";

const enter = async (page: Page, look: string, code: string | null) => {
  await page.goto(`razem/?serwer=ws://localhost:4180${code ? `&wyspa=${code}` : ""}`);
  await page.locator(`[data-look="${look}"]`).click();
  await page.getByRole("button", { name: code ? "Dołącz" : "Nowa wyspa" }).click();
};
const isReady = (page: Page) => expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 90_000 });

test("dwie osoby spotykają się na jednej wyspie, widzą się i dzielą rzeczami", async ({ page, browser }, info) => {
  test.setTimeout(480_000);
  page.setDefaultTimeout(45_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enter(page, "bearded", null);
  await expect(page).toHaveURL(/wyspa=[A-Z0-9]{5}/, { timeout: 60_000 });
  const code = new URL(page.url()).searchParams.get("wyspa")!;
  await isReady(page);
  await expect(page.locator("#notice")).toContainText(code);
  // Zaproszenie nie wisi na ekranie, tylko czeka w plecaku.
  await expect(page.locator("#invite")).toHaveCount(0);
  await page.locator("#bag-open").click();
  await page.locator("#tab-isle").click();
  await expect(page.locator("#panel-body")).toContainText(code);
  await expect(page.locator("#invite")).toBeVisible();
  await page.screenshot({ path: `test-results/razem-zakladka-${info.project.name}.png` });
  // Receptury mają kwadraty z układem, a „Ułóż” otwiera siatkę ze wzorem.
  await page.locator("#tab-craft").click();
  await expect(page.locator("#panel .sketch").first()).toBeVisible();
  await page.screenshot({ path: `test-results/razem-receptury-${info.project.name}.png` });
  await page.locator('[data-key="lay-blade"]').click();
  await expect(page.locator("#panel .cell")).toHaveCount(11);
  await expect(page.locator("#panel")).toContainText("Wzór:");
  await page.screenshot({ path: `test-results/razem-siatka-${info.project.name}.png` });
  await page.locator("#panel-close").click();
  const { viewport, isMobile, hasTouch, deviceScaleFactor, baseURL } = info.project.use, other = await (await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor, baseURL: baseURL ?? "http://localhost:4173/Wyspa_rozbitkow/" })).newPage();
  other.on("pageerror", (error) => errors.push(error.message));
  // Zajęta postać odpada, a po wybraniu innej można wejść.
  await enter(other, "bearded", code);
  await expect(other.locator("#lobby-note")).toContainText("Tą postacią gra już", { timeout: 60_000 });
  await other.screenshot({ path: `test-results/razem-wejscie-${info.project.name}.png` });
  await other.locator('[data-look="curly"]').click();
  await other.getByRole("button", { name: "Dołącz" }).click();
  // Morze wyrzuciło drugą osobę razem z rzeczami, a pierwsza dostaje o tym wiadomość.
  await expect(page.locator("#log")).toContainText("Morze wyrzuciło na plażę", { timeout: 60_000 });
  await isReady(other);
  await expect(page.locator("body")).toHaveAttribute("data-mates", /curly:/);
  await expect(other.locator("body")).toHaveAttribute("data-mates", /bearded:/);
  await expect(other.locator("body")).toHaveAttribute("data-bag", "compass:1 hidePack:1");
  await expect(other.locator("#compass")).toBeVisible();
  await expect(other.locator("#action")).toContainText("Podnieś", { timeout: 20_000 });
  await other.screenshot({ path: `test-results/razem-szczatki-${info.project.name}.png` });
  await other.locator("#action").click();
  await expect(other.locator("body")).toHaveAttribute("data-bag", /coconut/);
  // Druga osoba idzie, a pierwsza widzi ją w tym samym miejscu.
  await other.keyboard.down("KeyW");
  await other.waitForTimeout(1500);
  await other.keyboard.up("KeyW");
  await expect(async () => {
    const seen = (await page.locator("body").getAttribute("data-mates"))!.split(":")[1]!.split(",").map(Number), real = (await other.locator("body").getAttribute("data-pos"))!.split(",").map(Number);
    expect(Math.hypot(seen[0]! - real[0]!, seen[1]! - real[1]!)).toBeLessThan(0.6);
  }).toPass({ timeout: 20_000 });
  await page.screenshot({ path: `test-results/razem-${info.project.name}.png` });
  // Kokosy położone przez jedną osobę leżą także u drugiej.
  await other.locator("#bag-open").click();
  // Plecak to kafelki, a przyciski widać dopiero po dotknięciu rzeczy.
  await expect(other.locator("#panel .picked")).toHaveCount(0);
  await other.screenshot({ path: `test-results/razem-kafelki-${info.project.name}.png` });
  await other.locator('[data-key="pick-coconut"]').click();
  await other.screenshot({ path: `test-results/razem-wybrana-${info.project.name}.png` });
  await other.locator('[data-key^="drop-coconut"]').click();
  await other.locator('[data-key="toss-all"]').click();
  await other.locator('[data-key="toss-go"]').click();
  await expect(other.locator("body")).not.toHaveAttribute("data-bag", /coconut/);
  await other.screenshot({ path: `test-results/razem-plecak-${info.project.name}.png` });
  // Zdjęty plecak leży na ziemi u obojga i oboje mogą do niego zaglądać naraz.
  await other.locator("#tab-clothes").click();
  await other.locator('[data-key="spot-back"]').click();
  await other.locator('[data-key="pack-off"]').click();
  await other.locator("#panel-close").click();
  await expect(page.locator("body")).toHaveAttribute("data-stores", "hidePack");
  // Kokosy leżące bliżej niż plecak podnosi się najpierw.
  await expect(async () => {
    if (!(await other.locator("#box-open").isVisible())) await other.locator("#action").click({ timeout: 20_000 });
    await expect(other.locator("#box-open")).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 120_000 });
  await other.locator("#box-open").click();
  await expect(other.locator("#panel-body")).toContainText("Dotknij rzeczy, żeby ją przenieść");
  await other.screenshot({ path: `test-results/razem-skrzynia-${info.project.name}.png` });
  await other.locator('[data-key="pack-on"]').click();
  await expect(page.locator("body")).toHaveAttribute("data-stores", "");
  await other.locator("#panel-close").click();
  const [triangles, calls] = (await page.locator("body").getAttribute("data-cost"))!.split(",").map(Number);
  expect(triangles).toBeLessThan(150_000);
  expect(calls).toBeLessThan(100);
  // Kto wyjdzie i wróci, dostaje swoją postać.
  await other.reload();
  await expect(page.locator("#notice")).toContainText("brak połączenia", { timeout: 20_000 });
  // Telefon pamięta wyspę i sam proponuje powrót.
  await expect(other.locator(`[data-isle="${code}"]`)).toContainText("Wróć na wyspę");
  await other.screenshot({ path: `test-results/razem-powrot-${info.project.name}.png` });
  await other.locator(`[data-isle="${code}"]`).click();
  await isReady(other);
  await expect(page.locator("#notice")).not.toContainText("brak połączenia");
  await expect(other.locator("body")).toHaveAttribute("data-mates", /bearded:/);
  // Wyjście do menu: założyciel ma swoją wyspę na liście i może ją usunąć, a drugiej osobie znika od razu.
  expect((await page.locator("#to-menu").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.locator("#to-menu").click();
  await page.locator("#quit").click();
  await expect(page.locator("#lobby-saves")).toContainText("Założone przez ciebie", { timeout: 20_000 });
  await expect(page.locator(`[data-isle="${code}"]`)).toContainText("Gra teraz: Podróżniczka", { timeout: 20_000 });
  await page.screenshot({ path: `test-results/razem-lista-${info.project.name}.png` });
  await page.locator(`[data-drop="${code}"]`).click();
  await expect(page.locator(`[data-isle="${code}"]`)).toBeVisible();
  await page.locator(`[data-drop="${code}"]`).click();
  await expect(page.locator("#lobby-note")).toContainText("usunięta");
  await expect(page.locator(`[data-isle="${code}"]`)).toHaveCount(0);
  await expect(other.locator("#lobby-note")).toContainText("usunęła osoba, która ją założyła", { timeout: 20_000 });
  await expect(other.locator(`[data-isle="${code}"]`)).toHaveCount(0);
  await other.close();
  expect(errors).toEqual([]);
});
