import { expect, test, type Page } from "@playwright/test";
import { zones } from "../src/game/data/zones";
import { createField, fieldOptions } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { APOTHEM } from "../src/world/hex";
import { createWalker } from "../src/world/walker";
import { collectErrors } from "./helpers";

// Karta graficzna w teście jest programowa i wolna, więc rysujemy mniej pikseli.
test.use({ deviceScaleFactor: 1 });
test.setTimeout(90_000);

const field = createField(fieldOptions(7, 0));
const items = scatterField(field);

async function open(page: Page, query = "") {
  await page.goto(`./?debug${query}`);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
}
const position = async (page: Page) => (await page.locator("body").getAttribute("data-pos"))!.split(",").map(Number) as [number, number];

test("chodzenie, czytelny ekran i budżet wydajności", async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page);
  await expect(page.locator("#version")).toHaveText(/^v\d+\.\d+\.\d+ · \S+$/);
  await expect(page.getByRole("heading", { name: "Plaża Rozbitków" })).toBeVisible();
  await expect(page.locator("#debug")).toContainText("trójkątów", { timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/start-${info.project.name}.png` });

  const from = await position(page);
  if (info.project.name === "telefon") {
    const touch = await page.context().newCDPSession(page);
    const send = (type: string, x: number, y: number) => touch.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await send("touchStart", 90, 690);
    await send("touchMove", 90, 620);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: "test-results/marsz-telefon.png" });
    await send("touchEnd", 0, 0);
  } else {
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(4000);
    await page.keyboard.up("KeyW");
  }
  await page.waitForTimeout(700);
  const to = await position(page);
  expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeGreaterThan(5);
  await page.waitForTimeout(700);
  expect(await position(page)).toEqual(to);

  const [, triangles, calls] = (await page.locator("#debug").innerText()).split("\n").map((line) => parseInt(line, 10));
  expect(triangles).toBeLessThan(150_000);
  expect(calls).toBeLessThan(100);
  expect(errors).toEqual([]);
});

test("rąbanie, jedzenie i sen", async ({ page }) => {
  const errors = collectErrors(page);
  // Palma, przy której nic innego nie leży bliżej.
  const walker = createWalker(field, items);
  const palm = items.find((o) => o.kind === "palm" && field.shoreAt(o.x, o.z) < 60 && walker.nearest({ x: o.x, z: o.z + 1.6 })?.id === o.id)!;
  await open(page, `&x=${palm.x}&z=${palm.z + 1.6}&kat=0`);
  const wood = page.locator('[data-item="wood"] b');
  await expect(wood).toHaveText("3");
  await expect(page.locator("#action")).toContainText("Rąb");
  await page.locator("#action").click();
  await expect(wood).toHaveText(/^[45]$/, { timeout: 30_000 });
  // Rąbanie palmy zajmuje 35 minut.
  await expect(page.locator("#clock")).toHaveText("6:35");

  await page.getByRole("button", { name: "Zjedz: Kokos, sztuk: 2" }).click();
  await expect(page.getByRole("button", { name: "Zjedz: Kokos, sztuk: 1" })).toBeVisible();
  await page.locator("#sleep").click();
  await expect(page.locator("#log")).toContainText("jeszcze raz");
  await page.locator("#sleep").click();
  await expect(page.locator("#day")).toContainText("Dzień 2", { timeout: 15_000 });
  await expect(page.locator("#clock")).toHaveText("6:00");
  expect(errors).toEqual([]);
});

test("przejście do dżungli i z powrotem", async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page, `&x=${APOTHEM - 5}&z=20&kat=270`);
  await expect(page.locator("#notice")).toContainText("na wschód: nieznane miejsce");
  await page.getByRole("button", { name: "Idź dalej" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-zone", "1", { timeout: 40_000 });
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.getByRole("heading", { name: zones[1]!.name })).toBeVisible();
  await expect(page.locator("#clock")).toHaveText("6:20", { timeout: 15_000 });
  // Postać stoi przy zachodniej krawędzi, więc może od razu wrócić.
  expect((await position(page))[0]).toBeLessThan(-APOTHEM + 40);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/dzungla-${info.project.name}.png` });
  await expect(page.locator("#notice")).toContainText("na zachód: Plaża Rozbitków");
  await page.getByRole("button", { name: "Idź dalej" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-zone", "0", { timeout: 40_000 });
  expect(errors).toEqual([]);
});

test("woda i wąż w dżungli", async ({ page }) => {
  const errors = collectErrors(page);
  const jungle = createField(fieldOptions(7, 1)), things = scatterField(jungle), pond = jungle.pond!;
  await open(page, `&heks=1&x=${pond.x + 18}&z=${pond.z}`);
  await expect(page.locator("#action")).toContainText("Pij");
  await page.locator("#sleep").click();
  await page.locator("#sleep").click();
  await expect(page.locator("#thirst")).not.toContainText("100");
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Napojenie +");
  const snake = things.find((o) => o.kind === "snake")!;
  await open(page, `&heks=1&x=${snake.x + 0.5}&z=${snake.z}`);
  await expect(page.locator("#log")).toContainText("Ukąsił cię wąż");
  await expect(page.locator("#health")).not.toContainText("100");
  expect(errors).toEqual([]);
});

test("zmrok przerywa dzień, a sen zaczyna następny", async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page, "&godzina=19.98");
  await expect(page.locator("#night")).toBeHidden();
  await page.keyboard.down("KeyW");
  await expect(page.locator("#night")).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(1500);
  const stopped = await position(page);
  await page.waitForTimeout(700);
  expect(await position(page)).toEqual(stopped);
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/noc-${info.project.name}.png` });
  await page.getByRole("button", { name: "Zjedz: Kokos, sztuk: 2" }).click();
  await page.getByRole("button", { name: "Śpij do rana" }).click();
  await expect(page.locator("#day")).toContainText("Dzień 2", { timeout: 15_000 });
  await expect(page.locator("#night")).toBeHidden();
  expect(errors).toEqual([]);
});
