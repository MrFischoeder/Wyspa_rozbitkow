import { expect, test, type Page } from "@playwright/test";
import { createField } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { startField } from "../src/world/fields";
import { APOTHEM } from "../src/world/hex";
import { createWalker } from "../src/world/walker";
import { collectErrors } from "./helpers";

// Karta graficzna w teście jest programowa i wolna, więc rysujemy mniej pikseli.
test.use({ deviceScaleFactor: 1 });
test.setTimeout(90_000);

const field = createField(startField(7));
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
  await expect(page.locator("#energy")).toContainText("3/4", { timeout: 30_000 });
  await expect(wood).toHaveText(/^[56]$/);

  await page.getByRole("button", { name: "Zjedz: Kokos, sztuk: 2" }).click();
  await expect(page.getByRole("button", { name: "Zjedz: Kokos, sztuk: 1" })).toBeVisible();
  await page.locator("#sleep").click();
  await expect(page.locator("#day")).toContainText("Dzień 2");
  await expect(page.locator("#energy")).toContainText("4/4");
  expect(errors).toEqual([]);
});

test("na skraju heksu gra zapowiada następny", async ({ page }) => {
  await open(page, `&x=${APOTHEM - 5}&z=20&kat=270`);
  await expect(page.locator("#notice")).toContainText("na wschód");
});
