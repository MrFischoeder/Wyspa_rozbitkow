import { wares } from "../src/game/data/market";
import { TRAPPING } from "../src/game/data/traps";
import { VILLAGE_ZONE } from "../src/game/data/tribe";
import { milestoneIds } from "../src/game/data/milestones";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { placeIslands, zoneCenter, zones } from "../src/game/data/zones";
import { wrecks } from "../src/game/data/wrecks";
import { insideKey, OLD_SITES, sites } from "../src/game/data/sites";
import { recipes, type BuildingId, type RecipeId } from "../src/game/data/recipes";
import { placeHouse } from "../src/game/house";
import { piecesOf, templates } from "../src/game/plan";
import { SAVE_KEY, SAVE_VERSION } from "../src/game/save";
import { wait } from "../src/game/actions";
import { newGame, type GameState } from "../src/game/state";
import { rollLayout } from "../src/game/layout";
import { createLand } from "../src/world/field";
import { cratesAshore } from "../src/game/crates";
import { fromCrate } from "../src/world/crates";
import { idInZone, scatterField } from "../src/world/fieldItems";
import { fromHulk } from "../src/world/hulks";
import { crownOf, findsOn, hangingOn } from "../src/world/finds";
import { APOTHEM } from "../src/world/hex";
import { createWalker } from "../src/world/walker";
import { castSpot } from "../src/world/angling";
import { createOcean, launchPoint, seaward } from "../src/world/ocean";
import { PIER, mooring, pierEnds, pierSpot } from "../src/world/pier";
import { createSeabed } from "../src/world/seabed";
import { spawnInside } from "../src/world/creatures";
import { doorwaysOf, interiorBelow } from "../src/world/doors";
import { createInterior, furnish } from "../src/world/interior";
import { CRATER_ZONE } from "../src/game/eruption";
import { gaugeOf, PEN } from "../src/world/ruins";
import { placeMurals } from "../src/world/murals";

import { couple } from "../src/game/coupling";
import { finished, raftTemplates, setDeck, toggleTop, traitsOf } from "../src/game/raftPlan";
import { wetSpot, shoreProblem } from "../src/world/shore";
import { raftOf, sleep as sleepThrough } from "../tests/helpers";
import { collectErrors } from "./helpers";

// Karta graficzna w teście jest programowa i wolna, więc rysujemy mniej pikseli.
test.use({ deviceScaleFactor: 1 });
test.setTimeout(180_000);

placeIslands(rollLayout(7));
const field = createLand(7), ocean = createOcean(field);
const items = scatterField(field, 0), jungleItems = scatterField(field, 1);
/** Pierwszego dnia pod palmami leżą też liście i kokosy. */
const lying = [...items, ...findsOn(field, 0, items, { storms: 0, day: 1 })];
/** Adres testowy liczy miejsce od środka heksu, a świat od środka mapy. */
const at = (zone: number, { x, z }: { x: number; z: number }) => { const c = zoneCenter(zone); return `&heks=${zone}&x=${x - c.x}&z=${z - c.z}`; };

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
  await expect(page.locator("#debug")).toContainText("trójkątów", { timeout: 60_000 });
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
    // Wolny komputer rysuje mało klatek, więc czekamy na drogę, a nie na czas.
    await expect.poll(async () => { const now = await position(page); return Math.hypot(now[0] - from[0], now[1] - from[1]); }, { timeout: 40_000 }).toBeGreaterThan(5);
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

/** Godzina z ekranu w minutach od północy. */
const clock = async (page: Page) => { const [h, m] = (await page.locator("#clock").innerText()).split(":").map(Number); return h! * 60 + m!; };
const sleep = async (page: Page) => {
  await page.locator("#sleep").click();
  await page.locator("#bed-sleep").click();
};

test("rąbanie, jedzenie i sen", async ({ page }, info) => {
  const errors = collectErrors(page);
  // Palma, przy której nic innego nie leży bliżej.
  const walker = createWalker(field, lying);
  const palm = items.find((o) => o.kind === "palm" && field.shoreAt(o.x, o.z) < 60 && walker.nearest({ x: o.x, z: o.z + 1.6 })?.id === o.id)!;
  await resume(page, { health: 97, position: { x: palm.x, z: palm.z + 1.6 }, hand: "axe", inventory: [{ id: "coconut", quantity: 2 }, { id: "wood", quantity: 3 }, { id: "axe", quantity: 1 }] });
  await carries(page, "wood", 3);
  await expect(page.locator("#action")).toContainText("Rąb");
  // Praca trwa kilka sekund i nie przesuwa zegara. Płynie on swoim tempem, trochę ponad minutę na sekundę.
  await expect(page.locator("#action")).toContainText("Palma · 8 s");
  const start = Date.now(), before = await clock(page);
  await page.locator("#action").click();
  await expect(page.locator("#work")).toBeVisible();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `test-results/rabanie-${info.project.name}.png` });
  // Palma leży na ziemi, a do plecaka nic samo nie wpada.
  await expect(page.locator("body")).toHaveAttribute("data-laid", /trunk:1/, { timeout: 60_000 });
  await expect(page.locator("body")).toHaveAttribute("data-laid", /leaf:[4-6]/);
  await carries(page, "wood", 3);
  expect((await clock(page)) - before).toBeLessThanOrEqual(((Date.now() - start) / 1000) * 1.2 + 3);
  // Rąbanie zabiera staminę, a ta sama wraca.
  await expect(page.locator("#stamina")).not.toContainText("100");
  await expect(page.locator("#stamina")).toContainText("100", { timeout: 60_000 });

  // Ikon rzeczy nie ma na ekranie. Widać je dopiero w plecaku.
  await expect(page.locator("#top")).not.toContainText("🥥");
  await page.locator("#bag-open").click();
  await page.locator('#panel [data-key="pick-coconut"]').click();
  await page.locator('#panel [data-key="eat-coconut"]').click();
  await carries(page, "coconut", 1);
  await page.locator("#panel-close").click();
  // Okno snu zatrzymuje zegar.
  await page.locator("#sleep").click();
  await expect(page.locator("#bed")).toBeVisible();
  // Na wolnym komputerze zegar może jeszcze doliczyć minutę sprzed otwarcia okna. Idący zegar przez 1,5 sekundy przesunąłby się o kilka.
  let paused = 0;
  await expect(async () => {
    paused = await clock(page);
    await page.waitForTimeout(1500);
    expect(await clock(page)).toBe(paused);
  }).toPass({ timeout: 20_000 });
  await page.getByRole("button", { name: "Jeszcze nie" }).click();
  await expect(page.locator("#bed")).toBeHidden();
  await sleep(page);
  await expect(page.locator("#log")).toContainText("Sen pod gołym niebem", { timeout: 60_000 });
  // Wyspany w dzień budzi się sam.
  await expect(page.locator("body")).not.toHaveClass(/asleep/);
  await expect(page.locator("#health")).toContainText("100");
  await expect.poll(() => clock(page), { timeout: 45_000 }).toBeGreaterThanOrEqual(paused + 30);
  expect(errors).toEqual([]);
});

test("śpiącą postać widać, zdrowie wraca po trochu, a wstać można w każdej chwili", async ({ page }, info) => {
  const errors = collectErrors(page);
  await resume(page, { minute: 600, health: 20 });
  const from = await clock(page), lying = await position(page);
  await sleep(page);
  await expect(page.locator("body")).toHaveClass(/asleep/);
  await expect(page.locator("#action")).toContainText("Wstań");
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.locator("#sleep")).toBeHidden();
  const health = async () => parseInt((await page.locator("#health").innerText()).replace(/\D+/, ""));
  await expect.poll(health, { timeout: 60_000 }).toBeGreaterThanOrEqual(22);
  // Zegar biegnie przez sen szybciej niż zwykle: zdrowie wróciło w pół godziny gry. Na ekranie dogania ją z małym opóźnieniem.
  await expect.poll(() => clock(page), { timeout: 3000 }).toBeGreaterThanOrEqual(from + 25);
  expect(await position(page)).toEqual(lying);
  expect((await page.locator("#action").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/sen-${info.project.name}.png` });
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Sen pod gołym niebem: zdrowie +");
  await expect(page.locator("body")).not.toHaveClass(/asleep/);
  expect(await health()).toBeLessThan(80);
  await page.keyboard.down("KeyS");
  await expect.poll(async () => (await position(page)).join(), { timeout: 60_000 }).not.toBe(lying.join());
  await page.keyboard.up("KeyS");
  expect(errors).toEqual([]);
});

test("na sąsiedni heks po prostu się wchodzi, bez przerwy i bez kosztu", async ({ page }, info) => {
  const errors = collectErrors(page);
  const walker = createWalker(field, [...items, ...jungleItems]), border = zoneCenter(0).x + APOTHEM;
  // Prosta droga przez granicę, na której nic nie stoi.
  const z = Array.from({ length: 120 }, (_, i) => i - 60).find((z) => {
    let p = { x: border - 6, z };
    for (let i = 0; i < 100; i++) p = walker.step(p, { x: 1, z: 0 }, 0.05);
    return p.x > border + 13 && Math.abs(p.z - z) < 0.3;
  })!;
  await open(page, `${at(0, { x: border - 6, z })}&kat=270`);
  await expect(page.locator("body")).toHaveAttribute("data-zone", "0");
  const from = await clock(page);
  await page.keyboard.down("KeyW");
  await expect(page.locator("body")).toHaveAttribute("data-zone", "1", { timeout: 40_000 });
  // Żadnej zasłony ani przycisku przejścia.
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.getByRole("heading", { name: zones[1]!.name })).toBeVisible();
  await expect(page.locator("#log")).toContainText(`Nowe miejsce: ${zones[1]!.name}`);
  await page.keyboard.up("KeyW");
  const [x] = await position(page);
  expect(x).toBeGreaterThan(border);
  expect(x).toBeLessThan(border + 40);
  expect((await clock(page)) - from).toBeLessThan(20);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/dzungla-${info.project.name}.png` });
  await page.keyboard.down("KeyS");
  await expect(page.locator("body")).toHaveAttribute("data-zone", "0", { timeout: 40_000 });
  await page.keyboard.up("KeyS");
  expect(errors).toEqual([]);
});

test("woda i wąż w dżungli", async ({ page }) => {
  const errors = collectErrors(page);
  const things = jungleItems, pond = field.fields[1]!.pond!;
  await resume(page, { zone: 1, position: { x: pond.x + 18, z: pond.z }, thirst: 40 });
  await expect(page.locator("#action")).toContainText("Pij");
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Napojenie +", { timeout: 45_000 });
  const snake = things.find((o) => o.kind === "snake")!;
  await open(page, at(1, { x: snake.x + 0.5, z: snake.z }));
  await expect(page.locator("#log")).toContainText(/Ukąsił cię wąż|Jad krąży/);
  await expect(page.locator("#health")).not.toContainText("100");
  expect(errors).toEqual([]);
});

test("zegar płynie także na postoju", async ({ page }) => {
  await open(page, "&godzina=9");
  const from = await clock(page), before = await position(page);
  await expect.poll(() => clock(page), { timeout: 60_000 }).toBeGreaterThan(from + 5);
  expect(await position(page)).toEqual(before);
  await book(page);
  await page.waitForTimeout(700);
  const paused = await clock(page);
  await page.waitForTimeout(1500);
  expect(await clock(page)).toBe(paused);
});

test("przed nocą jest ostrzeżenie", async ({ page }) => {
  await open(page, "&godzina=18.98");
  await expect(page.locator("#log")).toContainText("Robi się późno", { timeout: 40_000 });
});

test("noc jest grywalna: zmrok, pochodnia, chodzenie i sen", async ({ page }, info) => {
  const errors = collectErrors(page);
  // Pełny obóz tuż obok, żeby żadne zwierzę nie przerwało testu.
  await resume(page, { minute: 1198, inventory: [{ id: "torch", quantity: 2 }], buildings: (["shelter", "campfire"] as const).map((id, i) => ({ id, zone: 0, x: beach.x + 5 - i * 9, z: beach.z + 3, turn: 0 })) });
  await expect(page.locator("#log")).toContainText("Zapadła noc", { timeout: 40_000 });
  await expect(page.locator("#log")).toContainText("Tu jest bezpiecznie");
  await page.locator("#bag-open").click();
  await page.locator('#panel [data-key="pick-torch"]').click();
  await page.locator('#panel [data-key="palm-left"]').click();
  await page.locator("#panel-close").click();
  await expect(page.locator("#log")).toContainText("Zapalasz pochodnię");
  await carries(page, "torch", 1);
  const from = await position(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => { const to = await position(page); return Math.hypot(to[0] - from[0], to[1] - from[1]); }, { timeout: 60_000 }).toBeGreaterThan(2);
  await page.keyboard.up("KeyW");
  await page.locator("#sleep").click();
  await expect(page.locator("#bed-text")).toContainText(/Zdrowie \d+ → \d+/);
  for (const box of await page.locator("#bed button:not([hidden])").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/noc-${info.project.name}.png` });
  await page.locator("#bed-sleep").click();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `test-results/sen-noca-${info.project.name}.png` });
  await expect(page.locator("#day")).toContainText("Dzień 2", { timeout: 120_000 });
  await expect(page.locator("#bed")).toBeHidden();
  expect(errors).toEqual([]);
});

test("bez staminy trzeba odpocząć przed ciężką pracą", async ({ page }) => {
  const tree = createWalker(field, lying), palm = items.find((o) => o.kind === "palm" && tree.nearest({ x: o.x, z: o.z + 1.6 })?.id === o.id)!;
  await resume(page, { position: { x: palm.x, z: palm.z + 1.6 }, stamina: 0, hand: "axe", inventory: [{ id: "axe", quantity: 1 }] });
  await expect(page.locator("#stamina")).toHaveClass("low");
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Brak tchu");
  await carries(page, "wood", 0);
});

/** Punkt na plaży kilka metrów od wody, przy którym mieści się tratwa i obóz. */
const beach = (() => {
  const walker = createWalker(field, items);
  for (let x = zoneCenter(0).x - 280; x < zoneCenter(0).x; x += 3) for (let z = -60; z < 60; z += 3) {
    const shore = field.shoreAt(x, z), p = { x, z };
    if (shore > 8 && shore < 13 && !walker.nearest(p) && walker.clearSpot(p, { x: 0, z: -1 }, 2.1) && walker.arrival(p).x === x) return p;
  }
  throw new Error("Brak miejsca na plaży");
})();

/** Czeka, aż gracz ma tę rzecz przy sobie. Bez liczby wystarczy jedna sztuka. */
async function carries(page: Page, id: string, count?: number, timeout = 10_000) {
  const bag = expect(page.locator("body"));
  if (count === 0) return bag.not.toHaveAttribute("data-bag", new RegExp(`\\b${id}:`), { timeout });
  await bag.toHaveAttribute("data-bag", new RegExp(`\\b${id}:${count ?? "\\d+"}(?!\\d)`), { timeout });
}
/** Otwiera plecak na księdze receptur. */
/** Obraca się, aż cień budowli będzie zielony. */
async function stepUntilFree(page: Page) {
  const action = page.locator("#action");
  await expect(action).toContainText(/Postaw tu|Rozstaw tu/, { timeout: 45_000 });
  for (let i = 0; i < 24 && (await action.textContent())!.includes("nie da"); i++) {
    await page.keyboard.press(i % 6 === 5 ? "KeyS" : "KeyD", { delay: 250 });
    // Na wolnej maszynie klatka trwa długo, a kamera jeszcze chwilę się obraca.
    await page.waitForTimeout(1000);
  }
  await expect(action).not.toContainText("nie da");
}
async function book(page: Page) {
  await page.locator("#bag-open").click();
  await page.locator("#tab-craft").click();
}

/** Stół projektowy w zasięgu, ale poza polem, na którym stanie budowla. */
const desk = (at: { x: number; z: number }, x: number, z: number) => ({ id: "drafting" as const, zone: 0, x: at.x + x, z: at.z + z, turn: 0 });
/** Otwiera okno stołu projektowego z księgi. */
async function design(page: Page) {
  await book(page);
  await page.getByRole("button", { name: "Obóz" }).click();
  await page.locator("[data-key=plans]").click();
}

/** Wczytuje przygotowany zapis, tak jak po powrocie na stronę. */
/** Czeka, aż podpłynie ryba. Czasem nic nie bierze i trzeba zacząć od nowa. */
async function untilThrow(page: Page) {
  await expect.poll(async () => {
    if (!(await page.evaluate(() => document.body.dataset.fishing))) await page.locator("#fish").click({ timeout: 3000 }).catch(() => {});
    return page.evaluate(() => document.body.dataset.fishing);
  }, { timeout: 120_000, intervals: [200] }).toBe("aim");
}

async function resume(page: Page, changes: Partial<GameState>) {
  const state: GameState = { ...newGame(7), weather: "sunny", position: beach, milestones: [...milestoneIds], mastered: Object.keys(recipes) as RecipeId[], ...changes };
  await page.goto("./?debug");
  // Ładowanie mogło już zacząć własną grę, więc podmieniamy zapis po jej starcie i blokujemy ostatni zapis starej strony.
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
  await page.evaluate(([key, value]) => {
    const set = Storage.prototype.setItem;
    set.call(localStorage, key!, value!);
    Storage.prototype.setItem = () => {};
  }, [SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state })]);
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
}

test("narzędzia, obóz i powrót do zapisanej gry", async ({ page }, info) => {
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { inventory: [{ id: "stick", quantity: 16 }, { id: "stone", quantity: 8 }, { id: "leaf", quantity: 10 }, { id: "rope", quantity: 3 }, { id: "knife", quantity: 1 }, { id: "hammer", quantity: 1 }, { id: "fish", quantity: 1 }, { id: "sharpStick", quantity: 1 }, { id: "shell", quantity: 4 }], health: 94 });
  await book(page);
  await expect(page.getByRole("button", { name: "Zrób: Siekiera" })).toBeEnabled();
  for (const box of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shot("tworzenie");
  await page.getByRole("button", { name: "Jedzenie" }).click();
  await expect(page.getByRole("button", { name: "Ugotuj: Gotowana ryba" })).toBeDisabled();
  await page.getByRole("button", { name: "Narzędzia" }).click();
  await page.getByRole("button", { name: "Zrób: Siekiera" }).click();
  await carries(page, "axe", undefined, 45_000);
  await expect(page.locator("#panel")).toContainText("Siekiera (masz)");
  await page.getByRole("button", { name: "Obóz" }).click();

  await page.getByRole("button", { name: "Zbuduj: Schronienie" }).click();
  // Najpierw cień: budowla stanie dokładnie tam, gdzie leży.
  await stepUntilFree(page);
  await shot("cien");
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Gotowe: Schronienie", { timeout: 45_000 });
  await expect(page.locator("#panel")).toBeHidden();
  await book(page);
  await page.getByRole("button", { name: "Zbuduj: Ognisko", exact: true }).click();
  await stepUntilFree(page);
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Gotowe: Ognisko", { timeout: 45_000 });
  await page.waitForTimeout(1500);
  await shot("oboz");
  // Przy ognisku duży przycisk sam proponuje gotowanie.
  // Ułożone ognisko trzeba jeszcze rozpalić.
  // Przy cieniu postać mogła stanąć obok muszli albo patyka, a wtedy przycisk najpierw podnosi znalezisko.
  await expect(async () => {
    if ((await page.locator("#action").textContent())?.includes("Podnieś")) await page.locator("#action").click();
    await expect(page.locator("#action")).toContainText("Rozpal", { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await page.locator("#action").click();
  await expect(page.locator("#action")).toContainText("Użyj", { timeout: 20_000 });
  await page.locator("#action").click();
  // Rybę najpierw nabija się na patyk na siatce, a potem trzyma w ręce.
  await page.getByRole("button", { name: /Nabij: Ryba na patyku/ }).click();
  await shot("gotowanie-wybor");
  await page.getByRole("button", { name: "Przedmiot: Zaostrzony patyk" }).click();
  await page.getByRole("button", { name: "Przedmiot: Ryba" }).click();
  await page.locator('#panel [data-key="grid-go"]').click();
  await carries(page, "fishOnStick", undefined, 45_000);
  if (await page.getByRole("button", { name: "Zamknij" }).isVisible()) await page.getByRole("button", { name: "Zamknij" }).click();
  await expect(page.locator("#action")).toContainText("Upiecz", { timeout: 20_000 });
  await page.locator("#action").click();
  await expect(page.locator("#stove")).toBeVisible();
  await takeOff(page);
  await carries(page, "cookedFish", undefined, 45_000);

  await page.locator("#bag-open").click();
  await shot("ekwipunek");
  await page.locator("[data-key=pick-shell]").click();
  await page.locator(".picked").getByRole("button", { name: "Wyrzuć" }).click();
  // Kilka muszli wyrzuca się po wybraniu liczby, a jedną po potwierdzeniu.
  await page.locator('#panel [data-key="toss-all"]').or(page.locator(".picked").getByRole("button", { name: "Na pewno?" })).first().click();
  if (await page.locator('#panel [data-key="toss-go"]').isVisible()) await page.locator('#panel [data-key="toss-go"]').click();
  await carries(page, "shell", 0);
  await page.getByRole("button", { name: "Zamknij" }).click();

  const saved = await clock(page), before = await position(page);
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
  const loaded = await clock(page);
  expect(loaded).toBeGreaterThanOrEqual(saved);
  expect(loaded).toBeLessThan(saved + 30);
  await carries(page, "axe");
  const after = await position(page);
  expect(Math.hypot(after[0] - before[0], after[1] - before[1])).toBeLessThan(3);
  // Schronienie po wczytaniu nadal stoi i działa.
  await sleep(page);
  await expect(page.locator("#log")).toContainText("Sen w schronieniu", { timeout: 60_000 });
  expect(errors).toEqual([]);
});

/** Stawia gracza na plaży, z której miejsce na małą tratwę wypada dokładnie przed nim. */
const slipway = (() => {
  const { plan } = raftTemplates.small, walker = createWalker(field, items), reach = traitsOf(plan).radius + 4;
  for (let x = zoneCenter(0).x - 280; x < zoneCenter(0).x; x += 3) for (let z = -60; z < 60; z += 3) {
    // Po wczytaniu kamera patrzy pod kątem 200 stopni, więc gracz też.
    const yaw = (200 * Math.PI) / 180, p = { x, z }, spot = { x: x - Math.sin(yaw) * reach, z: z - Math.cos(yaw) * reach }, place = { ...spot, turn: seaward(ocean, spot) };
    if (!walker.nearest(p) && walker.arrival(p).x === x && shoreProblem(field, plan, place, walker.obstacles(place)) === null) return p;
  }
  throw new Error("Brak miejsca na tratwę");
})();

test("dłubanka: miejsce, budowa i pierwszy rejs", async ({ page }, info) => {
  const errors = collectErrors(page), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` }), action = page.locator("#action");
  const log = (x: number) => ({ itemId: "trunk" as const, site: null, x: slipway.x + x, y: 0, z: slipway.z, quantity: 1, turn: 0 });
  await resume(page, { position: slipway, dropped: [log(-1), log(1)], inventory: [{ id: "stick", quantity: 5 }, { id: "plank", quantity: 1 }, { id: "rope", quantity: 1 }, { id: "axe", quantity: 1 }] });
  await book(page);
  await page.getByRole("button", { name: "Obóz" }).click();
  await page.locator('[data-key="canoe"]').scrollIntoViewIfNeeded();
  await shot("dlubanka-panel");
  await page.locator('[data-key="canoe"]').click();
  await expect(action).toContainText("Dłubanka ·", { timeout: 45_000 });
  await shot("dlubanka-miejsce");
  await action.click();
  await expect(action).toContainText("Buduj", { timeout: 45_000 });
  await action.click();
  await expect(page.locator("#log")).toContainText("Dłubanka gotowa", { timeout: 60_000 });
  await shot("dlubanka");
  await setSail(page);
  await expect(page.locator("body")).toHaveAttribute("data-sailing", "0", { timeout: 40_000 });
  await expect(page.locator("#notice")).toContainText("Kadłub 40/40");
  expect(errors).toEqual([]);
});
test("plan, budowa i rozbudowa tratwy", async ({ page }, info) => {
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  const back = toLand(4);
  await resume(page, { position: slipway, buildings: [desk(slipway, back.x, back.z)], inventory: [{ id: "wood", quantity: 12 }, { id: "plank", quantity: 14 }, { id: "rope", quantity: 6 }, { id: "stick", quantity: 4 }, { id: "twine", quantity: 2 }, { id: "sailcloth", quantity: 1 }, { id: "axe", quantity: 1 }, { id: "hammer", quantity: 1 }] });
  // Zakładki z łodziami już nie ma: plan rysuje się przy stole projektowym.
  await expect(page.locator("#tab-boats")).toHaveCount(0);
  await design(page);
  await expect(page.locator("#panel")).toContainText("Nowa tratwa");
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shot("tratwa-panel");
  await page.locator("[data-key=raft]").click();
  await expect(page.locator("#plan-title")).toHaveText("Plan tratwy");
  await expect(page.locator("#plan-go")).toBeDisabled();
  // Pokład maluje się przeciągnięciem palca.
  const cell = async (n: number) => { const box = (await page.locator(`#plan-board [data-cell="${n}"]`).boundingBox())!; return [box.x + box.width / 2, box.y + box.height / 2] as const; };
  await page.mouse.move(...(await cell(16)));
  await page.mouse.down();
  for (const n of [17, 22, 21]) await page.mouse.move(...(await cell(n)));
  await page.mouse.up();
  await expect(page.locator("#plan-board .room")).toHaveCount(4);
  await expect(page.locator("#plan-note")).toContainText("Dodaj wiosło, żagiel albo silnik");
  await page.locator("#tool-oar").click();
  await expect(page.locator("#plan-board .free")).toHaveCount(4);
  for (const n of [16, 17]) await page.mouse.click(...(await cell(n)));
  await expect(page.locator("#plan-note")).toContainText("Kadłub 60");
  // Pole z bambusa jest lżejsze i słabsze, a dotknięcie kłodami je przywraca.
  await page.locator("#tool-bamboo").click();
  await page.mouse.click(...(await cell(21)));
  await expect(page.locator("#plan-board .bamboo")).toHaveCount(1);
  await expect(page.locator("#plan-note")).toContainText("Kadłub 55");
  await page.locator("#tool-deck").click();
  await page.mouse.click(...(await cell(21)));
  await expect(page.locator("#plan-note")).toContainText("Kadłub 60");
  for (const box of await page.locator("#planner button:visible").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#planner").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shot("tratwa-plan");
  await page.locator("#plan-go").click();
  await expect(page.locator("#action")).toContainText("Postaw tu");
  await expect(page.locator("#action")).toContainText("Tratwa ·", { timeout: 45_000 });
  await page.waitForTimeout(1200);
  await shot("tratwa-miejsce");
  await page.locator("#action").click();
  for (let i = 0; i < 2; i++) {
    await expect(page.locator("#action")).toContainText("Buduj", { timeout: 45_000 });
    await page.locator("#action").click();
    await expect(page.locator("#work")).toBeVisible();
    await page.waitForTimeout(2500);
    await shot(`budowa-tratwy-${i}`);
    await expect(page.locator("#work")).toBeHidden({ timeout: 45_000 });
  }
  await expect(page.locator("#log")).toContainText("Tratwa już pływa", { timeout: 45_000 });
  await expect(page.locator("#action")).toContainText("Zepchnij", { timeout: 45_000 });
  // Rozbudowa o żagiel i dodatkowe pole.
  await design(page);
  await shot("stol-projektowy");
  await page.getByRole("button", { name: "Przebuduj" }).click();
  await expect(page.locator("#plan-title")).toHaveText("Przebudowa tratwy");
  await page.mouse.click(...(await cell(12)));
  await page.locator("#tool-sail").click();
  await page.mouse.click(...(await cell(12)));
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();
  await expect(page.locator("#action")).toContainText("Buduj", { timeout: 45_000 });
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Tratwa gotowa", { timeout: 45_000 });
  await page.waitForTimeout(800);
  await shot("tratwa");
  expect(errors).toEqual([]);
});

test("plecak, skrzynia i przekładanie rzeczy", async ({ page }, info) => {
  const errors = collectErrors(page), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { position: slipway, inventory: [{ id: "wood", quantity: 20 }, { id: "plank", quantity: 20 }, { id: "leaf", quantity: 16 }, { id: "rope", quantity: 8 }, { id: "coconut", quantity: 2 }, { id: "axe", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "hammer", quantity: 1 }] });
  const room = page.locator("#bag-room"), action = page.locator("#action"), log = page.locator("#log"), panel = page.locator("#panel");
  await expect(room).toContainText("8/24");
  await book(page);
  await page.getByRole("button", { name: "Skrzynie i meble" }).click();
  await page.locator('#panel [data-key="backpack"]').click();
  await expect(room).toContainText("7/32", { timeout: 60_000 });
  if (!(await panel.isVisible())) await book(page);
  await page.locator('#panel [data-key="chest"]').click();
  await stepUntilFree(page);
  await page.locator("#action").click();
  await expect(log).toContainText("Gotowe: Skrzynia", { timeout: 60_000 });
  await expect(action).toContainText("Skrzynia 0/16");
  await page.waitForTimeout(800);
  await shot("skrzynia");
  await action.click();
  await page.locator("#box-open").click();
  await expect(panel).toContainText("Plecak 7/32");
  // Dotknięcie przekłada stos, a przycisk wszystkie materiały.
  await page.getByRole("button", { name: "Schowaj: Kokos, sztuk: 2" }).click();
  await expect(panel).toContainText("Skrzynia 1/16");
  await page.getByRole("button", { name: "Schowaj materiały" }).click();
  await expect(panel).toContainText("Skrzynia 4/16");
  await expect(room).toContainText("3/32");
  await page.getByRole("button", { name: "Wyjmij: Kokos, sztuk: 2" }).click();
  await expect(panel).toContainText("Plecak 4/32");
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shot("skrzynia-otwarta");
  // Materiały ze skrzyni obok liczą się przy wytwarzaniu.
  await page.locator("#tab-craft").click();
  await expect(page.locator('#panel [data-key="chest"]')).toBeEnabled();
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
  await expect(action).toContainText("Skrzynia 3/16");
  await expect(room).toContainText("4/32");
  expect(errors).toEqual([]);
});

/** Zdejmuje danie z ognia. Patrzy na nie sama strona, klatka po klatce, bo na wolnym komputerze test nie trafiłby w chwilę. */
const takeOff = (page: Page) => page.evaluate(() => new Promise<void>((done) => {
  const look = () => {
    if (document.body.dataset.stove === "good" || document.body.dataset.stove === "best") { document.querySelector<HTMLElement>("#action")!.click(); return done(); }
    requestAnimationFrame(look);
  };
  look();
}));
/** Trzyma klawisz i puszcza go w tej samej klatce, w której gracz zanurkuje. Na wolnym komputerze test puściłby go za późno i popłynął za daleko. */
const swimUnder = async (page: Page, code: string) => {
  await page.keyboard.down(code);
  await page.evaluate((code) => new Promise<void>((done) => {
    const look = () => { if (!document.body.dataset.dive) return void requestAnimationFrame(look); window.dispatchEvent(new KeyboardEvent("keyup", { code })); done(); };
    look();
  }), code);
  await page.keyboard.up(code);
};
/** Wraca pod przycisk z podanym napisem i tam się zatrzymuje. Co chwilę wybiera klawisz, który przybliża do celu, bo nurek mógł przepłynąć obok. */
const swimBack = (page: Page, goal: { x: number; z: number }, label: string) => page.evaluate(({ goal, label }) => new Promise<void>((done, fail) => {
  const action = document.querySelector<HTMLElement>("#action")!, keys = ["KeyS", "KeyA", "KeyW", "KeyD"], started = performance.now();
  const press = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: keys[0] })), away = () => { const [x, z] = document.body.dataset.pos!.split(",").map(Number); return Math.hypot(x! - goal.x, z! - goal.z); };
  let since = started, before = away();
  // R wynosi na powierzchnię, bo z głębi nie da się wejść na tratwę, a widok może być pochylony.
  const rise = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: "KeyR" }));
  rise("keydown");
  press("keydown");
  const look = () => {
    const now = performance.now();
    if (!action.hidden && action.textContent!.includes(label)) { press("keyup"); rise("keyup"); return done(); }
    if (now - started > 60_000) { press("keyup"); rise("keyup"); return fail(new Error(`Nie udało się wrócić, zostało ${away()} m`)); }
    if (now - since > 700) {
      if (away() > before - 0.2) { press("keyup"); keys.push(keys.shift()!); press("keydown"); }
      since = now;
      before = away();
    }
    requestAnimationFrame(look);
  };
  look();
}), { goal, label });
/** Spycha tratwę z plaży, aż zacznie pływać, i wypływa. */
const setSail = async (page: Page, shot?: () => Promise<unknown>, start?: Locator) => {
  const action = page.locator("#action"), body = page.locator("body");
  if (start) {
    await start.click();
    await expect(page.locator("#panel")).toBeHidden();
  } else {
    await expect(action).toContainText("Zepchnij", { timeout: 45_000 });
    await action.click();
  }
  await expect(body).toHaveAttribute("data-haul", "raft:0");
  await expect(action).toContainText("Puść");
  // Bez sił postać puszcza tratwę, więc czasem trzeba odpocząć i złapać ją znowu.
  await expect(async () => {
    if (await action.filter({ hasText: "Zepchnij" }).isVisible()) await action.click({ timeout: 1000 });
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(1200);
    await shot?.();
    shot = undefined;
    await page.keyboard.up("KeyW");
    await expect(action).toContainText("Wypłyń", { timeout: 300 });
  }).toPass({ timeout: 90_000, intervals: [100] });
  await action.click();
};
test("skrzyni się nie pcha, a łóżko można złapać, przesunąć i puścić", async ({ page }, info) => {
  const errors = collectErrors(page), haul = page.locator("#haul"), { x, z } = toLand(9), at = { x: slipway.x + x, z: slipway.z + z };
  // Po wczytaniu gracz patrzy pod kątem 200 stopni.
  const way = (200 * Math.PI) / 180 + Math.PI;
  await resume(page, { position: at, stores: [{ kind: "chest", zone: 0, x: at.x + Math.sin(way) * 1.3, z: at.z + Math.cos(way) * 1.3, turn: 0, items: [{ id: "wood", quantity: 3 }] }] });
  // Jeden duży przycisk, a pod tym samym kciukiem dwie ikony.
  await expect(page.locator("#action")).toContainText("Skrzynia 1/16");
  await expect(page.locator("#haul")).toBeHidden();
  await page.locator("#action").click();
  await expect(page.locator("#box-push")).toHaveCount(0);
  for (const id of ["#box-open", "#box-carry"]) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/menu-skrzyni-${info.project.name}.png` });
  await resume(page, { position: at, stores: [{ kind: "bunk", zone: 0, x: at.x + Math.sin(way) * 1.5, z: at.z + Math.cos(way) * 1.5, turn: 0, items: [] }] });
  await expect.poll(async () => (await haul.boundingBox())?.height ?? 0, { timeout: 20_000 }).toBeGreaterThanOrEqual(44);
  await haul.click();
  await expect(page.locator("body")).toHaveAttribute("data-haul", "store:0");
  const from = await position(page), away = async () => { const to = await position(page); return Math.hypot(to[0] - from[0], to[1] - from[1]); };
  await expect(async () => {
    for (const key of ["KeyW", "KeyS", "KeyA"]) if ((await away()) < 1) { await page.keyboard.down(key); await page.waitForTimeout(1500); await page.keyboard.up(key); }
    expect(await away()).toBeGreaterThan(1);
  }).toPass({ timeout: 40_000 });
  await page.screenshot({ path: `test-results/pchanie-lozka-${info.project.name}.png` });
  // Łóżko jest dalej tuż przy graczu.
  await page.locator("#action").click();
  await expect(page.locator("body")).toHaveAttribute("data-haul", "");
  await expect(haul).toBeVisible();
  expect(errors).toEqual([]);
});
test("pełną skrzynię bierze się w ręce, niesie i stawia gdzie indziej", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), lift = page.locator("#box-carry"), { x, z } = toLand(9), at = { x: slipway.x + x, z: slipway.z + z }, way = (200 * Math.PI) / 180 + Math.PI;
  const placed = { x: at.x + Math.sin(way) * 1.3, z: at.z + Math.cos(way) * 1.3 };
  await resume(page, { position: at, hand: "axe", inventory: [{ id: "axe", quantity: 1 }], stores: [{ kind: "chest", zone: 0, ...placed, turn: 0, items: [{ id: "wood", quantity: 3 }] }] });
  await page.locator("#action").click();
  await expect(lift).toBeVisible();
  // Przyciski rozwijają się z małych, więc mierzymy je dopiero, gdy urosną.
  await expect.poll(async () => (await lift.boundingBox())?.height ?? 0, { timeout: 20_000 }).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/przy-skrzyni-${info.project.name}.png` });
  await page.locator("#bag-open").click();
  await expect(page.locator(".grip")).toContainText("Siekiera");
  await page.screenshot({ path: `test-results/w-rekach-${info.project.name}.png` });
  // Z siekierą w ręce skrzyni się nie podniesie.
  await page.locator('[data-key="lift"]').click();
  await expect(page.locator("#log")).toContainText("obu pustych rąk");
  await expect(body).toHaveAttribute("data-arms", "");
  await page.locator(".grip").getByRole("button", { name: "Schowaj" }).click();
  await page.locator('[data-key="lift"]').click();
  await expect(body).toHaveAttribute("data-arms", "0");
  await expect(page.locator("#action")).toContainText("Połóż");
  const from = await position(page), away = async () => { const to = await position(page); return Math.hypot(to[0] - from[0], to[1] - from[1]); };
  await expect(async () => {
    for (const key of ["KeyW", "KeyA", "KeyS"]) if ((await away()) < 2) { await page.keyboard.down(key); await page.waitForTimeout(1800); await page.keyboard.up(key); }
    expect(await away()).toBeGreaterThan(2);
  }).toPass({ timeout: 60_000 });
  await page.screenshot({ path: `test-results/niesienie-skrzyni-${info.project.name}.png` });
  // Okienko mówi, co jest w rękach, i też pozwala to odłożyć.
  await page.locator("#bag-open").click();
  await expect(page.locator(".grip")).toContainText("Skrzynia");
  await page.screenshot({ path: `test-results/skrzynia-w-rekach-${info.project.name}.png` });
  await page.locator('[data-key="set-down"]').click();
  await expect(body).toHaveAttribute("data-arms", "");
  await expect(page.locator("#action")).toContainText("Skrzynia 1/16");
  await expect.poll(async () => page.evaluate((key) => { const { stores, hand } = JSON.parse(localStorage.getItem(key)!).state as GameState; return { x: stores[0]!.x, items: stores[0]!.items, hand }; }, SAVE_KEY)).toMatchObject({ items: [{ id: "wood", quantity: 3 }], hand: null });
  expect(errors).toEqual([]);
});
test("rejs tratwą i przybicie do innej wyspy", async ({ page }, info) => {
  const errors = collectErrors(page);
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  const spot = createWalker(field, items).clearSpot(beach, { x: -1, z: 0 }, 2)!;
  await resume(page, { boats: [raftOf("small", { ...spot, turn: -1.5 })] });
  await setSail(page, () => shot("pchanie-tratwy"));
  await expect(page.locator("body")).toHaveAttribute("data-sailing", "0", { timeout: 40_000 });
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.getByRole("heading", { name: "Otwarte morze" })).toBeVisible();
  await expect(page.locator("#notice")).toContainText("Kadłub 60/60");
  // Tuż po wypłynięciu można od razu wrócić.
  await expect(page.locator("#action")).toContainText("Przybij");
  const from = await position(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => { const to = await position(page); return Math.hypot(to[0] - from[0], to[1] - from[1]); }, { timeout: 40_000 }).toBeGreaterThan(8);
  await shot("rejs");
  await page.keyboard.up("KeyW");
  // Po odświeżeniu strony gracz nadal jest na morzu.
  await page.goto("./?debug");
  await expect(page.locator("body")).toHaveAttribute("data-sailing", "0", { timeout: 45_000 });

  // Rejs jest długi, więc dalszą część zaczynamy tuż przy Żółwiej Plaży.
  const shore = launchPoint(ocean, { x: zoneCenter(16).x - 130, z: zoneCenter(16).z + 30 });
  await resume(page, { sailing: 0, position: shore, boats: [raftOf()] });
  await expect(page.locator("#action")).toContainText("Nieznany brzeg");
  await shot("przy-brzegu");
  await page.locator("#action").click();
  await expect(page.locator("body")).toHaveAttribute("data-zone", "16", { timeout: 40_000 });
  await expect(page.locator("#log")).toContainText("Nowa wyspa: Wyspa Żółwia");
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.locator("#minimap")).toBeHidden();
  // Łódź stoi obok i czeka.
  await expect(page.locator("#action")).toContainText(/Zepchnij|Podnieś/, { timeout: 45_000 });
  await page.waitForTimeout(1200);
  await shot("nowa-wyspa");
  expect(errors).toEqual([]);
});

test("zderzenie ze skałą i zatonięcie", async ({ page }) => {
  const errors = collectErrors(page);
  // Po wczytaniu łódź patrzy od lądu, więc stajemy między wyspą a skałą.
  const run = (rock: { x: number; z: number; radius: number }) => {
    const away = rock.radius + 14;
    return Array.from({ length: 48 }, (_, i) => ({ x: rock.x + Math.sin(i * 0.131) * away, z: rock.z + Math.cos(i * 0.131) * away })).find((p) => {
      const way = seaward(field, p), d = Math.hypot(rock.x - p.x, rock.z - p.z);
      return field.shoreAt(p.x, p.z) < -20 && (Math.sin(way) * (rock.x - p.x) + Math.cos(way) * (rock.z - p.z)) / d > 0.998;
    });
  };
  const start = ocean.items.filter((o) => o.radius > 0).map(run).find((p) => p !== undefined)!;
  await resume(page, { sailing: 0, position: start, boats: [raftOf("home", { hull: 5 })], inventory: [{ id: "tar", quantity: 2 }] });
  await page.keyboard.down("KeyW");
  await expect(page.locator("#log")).toContainText("Uderzasz w skałę", { timeout: 40_000 });
  await page.keyboard.up("KeyW");
  await expect(page.locator("body")).toHaveAttribute("data-sailing", "", { timeout: 60_000 });
  await expect(page.locator("#fade")).not.toHaveClass("on", { timeout: 40_000 });
  await expect(page.locator("#health")).toContainText("75");
  await carries(page, "tar");
  await expect(page.locator("#minimap")).toBeHidden();
  const ashore = await position(page);
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(2000);
  await page.keyboard.up("KeyS");
  const walked = await position(page);
  expect(Math.hypot(walked[0] - ashore[0], walked[1] - ashore[1])).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test("noc na kotwicy", async ({ page }, info) => {
  const shore = launchPoint(ocean, { x: zoneCenter(8).x, z: zoneCenter(8).z - 130 });
  await resume(page, { sailing: 0, position: shore, minute: 1200, boats: [raftOf("home")] });
  await page.locator("#sleep").click();
  await expect(page.locator("#bed-text")).toContainText("Na wodzie zwierzęta ci nie grożą");
  await page.locator("#bed-sleep").click();
  await expect(page.locator("body")).toHaveClass(/asleep/);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `test-results/sen-kajuta-${info.project.name}.png` });
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Sen w kajucie");
  await expect(page.locator("body")).toHaveAttribute("data-sailing", "0");
});

test("powrót do domu rozbudowaną tratwą i nowa gra", async ({ page }, info) => {
  const errors = collectErrors(page);
  const spot = createWalker(field, items).clearSpot(beach, { x: -1, z: 0 }, 2.3)!;
  await resume(page, { day: 9, boats: [raftOf("home", { food: 300, ...spot, turn: -1.5 })], inventory: [{ id: "cookedFish", quantity: 2 }] });
  await page.locator("#boat-open").click();
  await expect(page.getByRole("button", { name: "Wróć do domu" })).toBeDisabled();
  await expect(page.locator("#panel")).toContainText("Zapas na powrót 300/360");
  await page.getByRole("button", { name: "Zapakuj: Gotowana ryba" }).click();
  await page.screenshot({ path: `test-results/dom-panel-${info.project.name}.png` });
  await page.getByRole("button", { name: "Wróć do domu" }).click();
  await expect(page.locator("body")).toHaveClass(/cinematic/, { timeout: 10_000 });
  await expect(page.locator("#action")).toBeHidden();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `test-results/odplyniecie-${info.project.name}.png` });
  await expect(page.getByRole("heading", { name: "Udało się! Wracasz do domu" })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("#end")).toContainText("9. dniu");
  await expect(page.locator("#end")).toContainText("Odkryte wyspy: 1 z 9");
  await page.locator("#again").click();
  await expect(page.locator("#date")).toContainText("Dzień 1", { timeout: 45_000 });
  await expect(page.locator("#end")).toBeHidden();
  expect(errors).toEqual([]);
});

test("nowa gra z panelu zaczyna od dnia 1 i zostaje po odświeżeniu", async ({ page }) => {
  await resume(page, { day: 9 });
  await expect(page.locator("#date")).toContainText("Dzień 9");
  await page.locator("#bag-open").click();
  await page.getByRole("button", { name: "Menu: zapisz" }).click();
  await page.locator('#menu [data-key="new"]').click();
  await expect(page.locator('#menu [data-key="new"]')).toContainText("Na pewno");
  await page.locator('#menu [data-key="new"]').click();
  await page.locator('#menu [data-key="mode-hard"]').click();
  await expect(page.locator("#date")).toContainText("Dzień 1", { timeout: 45_000 });
  await page.reload();
  await expect(page.locator("#date")).toContainText("Dzień 1", { timeout: 45_000 });
});

/** Losowość, przy której zwierzę szybko zaatakuje śpiącego. Zasypia przed zmrokiem, bo w nocy samo czekanie też losuje. Nie wiadomo, o której dokładnie, więc sprawdzamy kilka godzin. */
const attackedAsleep = (night: Partial<GameState>) => Array.from({ length: 9999 }, (_, i) => i + 1).find((rng) => [0, 1, 2.5, 4, 6, 9].every((late) => {
  const { state, events } = sleepThrough({ ...newGame(7), ...night, minute: night.minute! + late, rng });
  return events.some((e) => e.type === "attacked") && state.day === 1 && state.minute < 1290;
}))!;

for (const [name, zone] of [["dzik na plaży", 0], ["pantera w dżungli", 1]] as const) {
  test(`nocny atak: ${name}`, async ({ page }, info) => {
    const errors = collectErrors(page);
    const place = zone === 0 ? beach : createWalker(field, jungleItems).arrival({ x: zoneCenter(1).x + 20, z: zoneCenter(1).z + 60 });
    const night: Partial<GameState> = { zone, position: place, minute: 1180, weather: "sunny" };
    const rng = attackedAsleep(night);
    await resume(page, { ...night, rng });
    await page.locator("#sleep").click();
    await expect(page.locator("#bed-text")).toContainText(zone === 0 ? "Dzik może zaatakować, ryzyko średnie" : "Pantera może zaatakować, ryzyko duże");
    await page.locator("#bed-sleep").click();
    // Komunikat znika po trzech sekundach, a na wolnej maszynie sam zrzut trwa dłużej, więc strona zapamiętuje wszystko, co się pojawiło.
    await page.evaluate(() => {
      const log = document.querySelector("#log")!, seen: string[] = [];
      new MutationObserver((changes) => { for (const { addedNodes } of changes) for (const node of addedNodes) seen.push(node.textContent ?? ""); document.body.dataset.said = seen.join(" | "); }).observe(log, { childList: true, subtree: true });
    });
    await expect(page.locator("body")).toHaveClass(/cinematic/, { timeout: 60_000 });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `test-results/atak-bieg-${zone}-${info.project.name}.png` });
    await expect(page.locator("body")).toHaveAttribute("data-said", /Nocny atak.*Sen pod gołym niebem/s, { timeout: 60_000 });
    await page.screenshot({ path: `test-results/atak-${zone}-${info.project.name}.png` });
    await expect(page.locator("#health")).not.toContainText("100");
    await expect(page.locator("body")).not.toHaveClass("cinematic");
    expect(errors).toEqual([]);
  });
}

test("w pełnym obozie noc jest bezpieczna", async ({ page }) => {
  await resume(page, { minute: 1200, buildings: (["shelter", "campfire"] as const).map((id, i) => ({ id, zone: 0, x: beach.x + 3 - i * 6, z: beach.z, turn: 0 })) });
  await page.locator("#sleep").click();
  await expect(page.locator("#bed-text")).toContainText("Tu jest bezpiecznie");
});

test("jedzenie psuje się w nocy, a zebrane odrasta na mapie", async ({ page }) => {
  const errors = collectErrors(page);
  const grass = items.find((o) => o.kind === "fiberPlant")!;
  await resume(page, {
    position: { x: grass.x, z: grass.z + 1 }, minute: 300, gathered: { 0: [idInZone(grass.id)] }, regrowing: [{ zone: 0, id: idInZone(grass.id), day: 2 }],
    // Ryba ma już jedną noc za sobą, więc drugiej nie przetrwa.
    inventory: [{ id: "fish", quantity: 1, old: 1 }], buildings: (["shelter", "campfire"] as const).map((id, i) => ({ id, zone: 0, x: grass.x + 5, z: grass.z + i * 5, turn: 0 })),
  });
  await page.locator("#sleep").click();
  await expect(page.locator("#bed-text")).toContainText("zepsuje się do rana");
  await page.locator("#bed-sleep").click();
  await expect(page.locator("#log")).toContainText("Zepsuło się w nocy", { timeout: 60_000 });
  await carries(page, "fish", 0);
  // Trawa odrosła i da się ją zebrać.
  await expect(page.locator("#action")).toContainText("Włóknista trawa");
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("odrośnie za 4 dni");
  expect(errors).toEqual([]);
});

test("woda jest w butelce: jedna rzecz w plecaku, w ręce i na ziemi", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  await resume(page, { thirst: 40, inventory: [{ id: "bottle", quantity: 2 }, { id: "water", quantity: 2 }, { id: "coconut", quantity: 2 }] });
  await page.locator("#bag-open").click();
  // Pełna i pusta butelka to dwa kafelki, a samej wody nie ma.
  await expect(page.locator("[data-key=pick-water]")).toHaveCount(0);
  await expect(page.locator("[data-key=pick-bottle]")).toHaveCount(1);
  await page.locator("[data-key=pick-bottle-wet]").click();
  await expect(panel).toContainText("W środku: woda 2 z 2");
  await page.screenshot({ path: `test-results/butelka-${info.project.name}.png` });
  await page.locator("[data-key=palm-left]").click();
  await expect(page.locator("[data-key=palm-left]")).toContainText("Butelka: woda");
  await page.locator("[data-key=palm-left]").click();
  await page.locator("[data-key=eat-water]").click();
  await expect(panel).toContainText("W środku: woda 1 z 2");
  const toss = page.locator("[data-key=drop-bottle]");
  await toss.click();
  await toss.click();
  await expect(page.locator("#log")).toContainText("Leży obok ciebie: Butelka: woda");
  await carries(page, "water", 0);
  await page.locator("#panel-close").click();
  await expect(page.locator("#action")).toContainText("Butelka: woda");
  await page.screenshot({ path: `test-results/butelka-ziemia-${info.project.name}.png` });
  await page.locator("#action").click();
  await carries(page, "water", 1);
  await carries(page, "bottle", 2);
  expect(errors).toEqual([]);
});

test("rzeczy wyrzucone z plecaka leżą obok i da się je podnieść", async ({ page }) => {
  const errors = collectErrors(page);
  await resume(page, { inventory: [{ id: "stick", quantity: 7 }] });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=pick-stick]").click();
  await page.getByRole("button", { name: "Wyrzuć" }).click();
  await page.locator("[data-key=toss-all]").click();
  await page.locator("[data-key=toss-go]").click();
  await carries(page, "stick", 0);
  await page.locator("#panel-close").click();
  await expect(page.locator("#action")).toContainText("Podnieś");
  await expect(page.locator("#action")).toContainText("×7");
  await page.locator("#action").click();
  await carries(page, "stick", 7);
  expect(errors).toEqual([]);
});
test("po burzy na plaży leżą nowe patyki", async ({ page }, info) => {
  const errors = collectErrors(page), pile = findsOn(field, 0, items, { storms: 1, day: 4 }).find((o) => o.kind === "stickPile")!;
  await resume(page, { position: { x: pile.x, z: pile.z + 0.8 }, minute: 356, day: 3, weather: "storm", stormDay: 9, inventory: [], buildings: [{ id: "shelter", zone: 0, x: pile.x + 5, z: pile.z, turn: 0 }] });
  await page.screenshot({ path: `test-results/burza-${info.project.name}.png` });
  await expect(page.locator("#log")).toContainText("Burza minęła", { timeout: 40_000 });
  await expect(page.locator("#action")).toContainText("Patyki");
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Patyk", { timeout: 20_000 });
  expect(errors).toEqual([]);
});

/** Adres, który stawia gracza kilka kroków przed drzwiami podziemi, twarzą do nich. */
const doorstepOf = (site: number, away: number) => {
  const door = doorwaysOf(field).find((o) => o.site === site)!, { zone } = sites[site]!, center = zoneCenter(zone);
  return { door, zone, url: `&heks=${zone}&x=${door.x + Math.sin(door.turn) * away - center.x}&z=${door.z + Math.cos(door.turn) * away - center.z}&kat=${(door.turn * 180) / Math.PI}&godzina=12&spokoj` };
};
test("do jaskini schodzi się pieszo i tak samo się wychodzi", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), { door, url } = doorstepOf(0, 6);
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await open(page, `${url}&mam=torch`);
  await expect(page.locator("#notice")).toContainText("Grota Rozbitków");
  await expect(page.locator("#action")).toBeHidden();
  await page.waitForTimeout(1200);
  await shot("wejscie");
  // Każdy krok to ta sama mapa: w chwili wejścia postać jest przy drzwiach, a nie gdzie indziej.
  const crossed = page.evaluate(({ x, z }) => new Promise<number>((done) => {
    const look = () => { if (document.body.dataset.site !== "0") return void requestAnimationFrame(look); const [a, b] = document.body.dataset.pos!.split(",").map(Number); done(Math.hypot(a! - x, b! - z)); };
    look();
  }), { x: door.x, z: door.z });
  await page.keyboard.down("KeyW");
  expect(await crossed).toBeLessThan(3);
  await expect(page.getByRole("heading", { name: "Grota Rozbitków" })).toBeVisible();
  await expect(page.locator("#fade")).not.toHaveClass("on");
  // Klawisz puszcza się w tej samej klatce. Na wolnym komputerze postać zaszłaby za daleko, skręciła przy ścianie i cofała się już nie w stronę schodów.
  await page.evaluate(({ x, z }) => new Promise<void>((done) => {
    const look = () => { const [a, b] = document.body.dataset.pos!.split(",").map(Number); if (Math.hypot(a! - x, b! - z) < 9) return void requestAnimationFrame(look); window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" })); done(); };
    look();
  }), { x: door.x, z: door.z });
  await page.keyboard.up("KeyW");
  await expect(page.locator("#notice")).toContainText(/Światło: 1[34]\d min/, { timeout: 45_000 });
  await shot("jaskinia");
  await page.keyboard.down("KeyS");
  await expect(body).toHaveAttribute("data-site", "", { timeout: 60_000 });
  await page.keyboard.up("KeyS");
  await expect(page.getByRole("heading", { name: zones[0]!.name })).toBeVisible();
  await shot("po-wyjsciu");
  expect(errors).toEqual([]);
});

test("łupy w jaskini, a po odświeżeniu strony gracz jest w tym samym miejscu", async ({ page }) => {
  const errors = collectErrors(page), maze = interiorBelow(field, 0), tar = furnish(maze).find((o) => o.kind === "tar")!;
  await resume(page, { site: 0, light: 30, offhand: "torch", position: { x: tar.x, z: tar.z }, inventory: [] });
  await expect(page.locator("#action")).toContainText("Smoła");
  await page.locator("#action").click();
  await carries(page, "tar", undefined, 45_000);
  await page.goto("./?debug");
  await expect(page.locator("body")).toHaveAttribute("data-site", "0", { timeout: 45_000 });
  await expect.poll(async () => { const at = await position(page); return Math.hypot(at[0] - tar.x, at[1] - tar.z); }).toBeLessThan(0.5);
  // Zapis sprzed wspólnej mapy miał miejsce liczone we wnętrzu.
  const own = furnish(maze.local).find((o) => o.id === tar.id)!;
  await resume(page, { site: 0, light: 30, offhand: "torch", position: { x: own.x, z: own.z }, inventory: [] });
  await expect.poll(async () => { const at = await position(page); return Math.hypot(at[0] - tar.x, at[1] - tar.z); }).toBeLessThan(0.5);
  expect(errors).toEqual([]);
});

for (const [name, site] of [["świątynia", 1], ["bunkier", 3], ["fort", 4]] as const) {
  test(`${name}: pułapka i skarb w głębi`, async ({ page }, info) => {
    const errors = collectErrors(page);
    const maze = createInterior(7, site), things = furnish(maze), prize = things.find((o) => ["altar", "locker", "strongbox"].includes(o.kind))!, trap = things.find((o) => ["dartTrap", "mine", "brokenFloor"].includes(o.kind))!;
    const walker = createWalker(maze, things);
    const spot = Array.from({ length: 16 }, (_, i) => ({ x: prize.x + Math.sin(i / 2.5) * 1.6, z: prize.z + Math.cos(i / 2.5) * 1.6 })).find((p) => walker.nearest(p)?.id === prize.id && maze.margin(p) > 0.5 && !walker.hazardAt(p))!;
    await open(page, `&miejsce=${site}&x=${spot.x}&z=${spot.z}&kat=${(Math.atan2(spot.x - prize.x, spot.z - prize.z) * 180) / Math.PI}&spokoj`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `test-results/skarb-${site}-${info.project.name}.png` });
    await page.locator("#action").click();
    await carries(page, { 1: "obsidian", 3: "flashlight", 4: "compass" }[site]!, undefined, 45_000);
    await open(page, `&miejsce=${site}&x=${trap.x}&z=${trap.z}`);
    await expect(page.locator("#health")).not.toContainText("100");
    expect(errors).toEqual([]);
  });
}

test("bunkier: windą na dolny poziom, a drabiną z powrotem", async ({ page }, info) => {
  const errors = collectErrors(page), maze = createInterior(7, 3), { lift, hatch, generator } = maze.basement!, action = page.locator("#action");
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  /** Miejsce z mapy we własnym układzie wnętrza: czy gracz jest na dolnym poziomie. */
  const placed = interiorBelow(field, 3), below = async () => { const [x, z] = await position(page); return placed.isLow({ x, z }); };
  // Bez kanistra i prądu nic nie rusza.
  await open(page, `&miejsce=3&x=${lift.upper.x + 1}&z=${lift.upper.z}&kat=90&spokoj`);
  await expect(action).toContainText("Nie ma prądu");
  await action.click();
  await expect(page.locator("#log")).toContainText("Uruchom generator");
  await open(page, `&miejsce=3&x=${generator.x + 2.1}&z=${generator.z - 0.6}&kat=90&spokoj&mam=fuel`);
  if ((await action.innerText()).includes("Zabierz")) { await action.click(); await expect(action).toContainText("Uruchom", { timeout: 45_000 }); }
  await expect(action).toContainText("Generator");
  await shot("generator");
  await action.click();
  await expect(page.locator("#log")).toContainText("Winda ma prąd", { timeout: 60_000 });
  // Zjazd na dół.
  await open(page, `&miejsce=3&x=${lift.upper.x + 1}&z=${lift.upper.z}&kat=90&spokoj&prad`);
  await expect(action).toContainText("Jedź w dół");
  await shot("winda");
  expect(await below()).toBe(false);
  await action.click();
  await expect(action).toContainText("Jedź na górę", { timeout: 60_000 });
  expect(await below()).toBe(true);
  await shot("dolny-poziom");
  // Właz otwiera się od dołu, a potem drabina działa w obie strony.
  await open(page, `&miejsce=3&x=${hatch.lower.x - 1}&z=${hatch.lower.z}&kat=270&spokoj`);
  await expect(action).toContainText("Odrygluj");
  await action.click();
  await expect(action).toContainText("Wejdź", { timeout: 60_000 });
  await action.click();
  await expect(action).toContainText("Zejdź", { timeout: 60_000 });
  expect(await below()).toBe(false);
  expect(errors).toEqual([]);
});

test("lochy fortu: klucz otwiera bramę, a krata nie przepuszcza", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), maze = interiorBelow(field, 4), key = furnish(maze).find((o) => o.kind === "ironKey")!, gate = maze.gates.find(({ lock }) => lock === 0)!;
  // Dziki, które pilnują gniazda, są już pokonane.
  const hunted = { [insideKey(4)]: spawnInside(maze).filter((o) => o.kind === "wildBoar").map(({ id }) => ({ id, hurt: 999, day: 1 })) };
  const fort: Partial<GameState> = { zone: 12, site: 4, light: 90, hunted, offhand: "torch", inventory: [], minute: 600 }, walker = createWalker(maze, furnish(maze));
  const beside = Array.from({ length: 12 }, (_, i) => ({ x: key.x + Math.sin(i / 2) * 1.3, z: key.z + Math.cos(i / 2) * 1.3 })).find((p) => maze.margin(p) > 0.5 && walker.nearest(p)?.id === key.id)!;
  await resume(page, { ...fort, position: beside });
  await expect(action).toContainText("Gniazdo");
  await action.click();
  await expect(page.locator("#log")).toContainText("Poszukaj w tych lochach bramy", { timeout: 45_000 });
  await expect(page.locator("#notice")).toContainText("🗝️");
  // Ta sama brama najpierw bez klucza, a potem z kluczem.
  const x = Math.sin(gate.turn), z = Math.cos(gate.turn), side = maze.vaultAt({ x: gate.x + x, z: gate.z + z }) === null ? 1 : -1, front = { x: gate.x + x * side * 1.3, z: gate.z + z * side * 1.3 };
  // Przy bramie może leżeć list z fabuły, który gracz podniósłby najpierw.
  const letters = furnish(maze).filter((o) => Math.hypot(o.x - front.x, o.z - front.z) < 4 && o.id !== key.id).map(({ id }) => id);
  await resume(page, { ...fort, position: front, gathered: { [insideKey(4)]: letters } });
  await expect(action).toContainText("potrzebny");
  await action.click();
  await expect(page.locator("#log")).toContainText("Zamknięte");
  await resume(page, { ...fort, position: front, gathered: { [insideKey(4)]: [...letters, key.id, 9100] } });
  await expect(action).toContainText("żelaznym kluczem");
  await page.screenshot({ path: `test-results/brama-${info.project.name}.png` });
  await action.click();
  await expect(page.locator("#log")).toContainText("Otwarte", { timeout: 45_000 });
  await expect(action).toBeHidden();
  expect(errors).toEqual([]);
});

test("gniazdo w świątyni: wskazówka prowadzi do skarbu", async ({ page }, info) => {
  const errors = collectErrors(page), maze = createInterior(7, 1), things = furnish(maze), nest = things.find((o) => o.kind === "nest")!, walker = createWalker(maze, things);
  const spot = Array.from({ length: 16 }, (_, i) => ({ x: nest.x + Math.sin(i / 2.5) * 1.7, z: nest.z + Math.cos(i / 2.5) * 1.7 })).find((p) => walker.nearest(p)?.id === nest.id && maze.margin(p) > 0.5 && !walker.hazardAt(p))!;
  await open(page, `&miejsce=1&x=${spot.x}&z=${spot.z}&kat=${(Math.atan2(spot.x - nest.x, spot.z - nest.z) * 180) / Math.PI}&spokoj`);
  await expect(page.locator("#action")).toContainText("Gniazdo");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/gniazdo-${info.project.name}.png` });
  await page.locator("#action").click();
  await expect(page.locator("#notice")).toContainText(/skarb na .+, \d+ m/, { timeout: 60_000 });
  await page.screenshot({ path: `test-results/wskazowka-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

/** Miejsce obok rzeczy, z którego sięga do niej gracz. */
const beside = (ground: Parameters<typeof createWalker>[0], things: Parameters<typeof createWalker>[1], thing: { id: number; x: number; z: number }) => {
  const walker = createWalker(ground, things);
  return Array.from({ length: 24 }, (_, i) => ({ x: thing.x + Math.sin(i / 3.8) * 1.6, z: thing.z + Math.cos(i / 3.8) * 1.6 })).find((p) => walker.nearest(p)?.id === thing.id && ground.margin(p) > 0.5 && !walker.hazardAt(p))!;
};
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => (Math.atan2(from.x - to.x, from.z - to.z) * 180) / Math.PI;

test("fabuła: tablica trafia do dziennika jako nieznane znaki", async ({ page }, info) => {
  const errors = collectErrors(page), maze = createInterior(7, 1), things = furnish(maze), tablet = things.find((o) => o.kind === "tablet")!, spot = beside(maze, things, tablet);
  await open(page, `&miejsce=1&x=${spot.x}&z=${spot.z}&kat=${facing(spot, tablet)}&spokoj`);
  await expect(page.locator("#action")).toContainText("Kamienna tablica");
  await page.screenshot({ path: `test-results/tablica-${info.project.name}.png` });
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Tablica o Sercu", { timeout: 60_000 });
  await page.locator("#bag-open").click();
  await page.locator('[data-key="journal"]').click();
  await expect(page.locator("#panel-body blockquote")).toHaveClass("signs");
  await expect(page.locator("#panel-body")).toContainText("Nieznane pismo");
  expect(errors).toEqual([]);
});

test("fabuła: Serce wraca do krateru, a dziennik da się przeczytać", async ({ page }, info) => {
  const errors = collectErrors(page), said = await recordLog(page), lava = field.fields[17]!.lava!, walker = createWalker(field, scatterField(field, 17));
  const rim = Array.from({ length: 48 }, (_, i) => ({ x: lava.x + Math.sin(i / 7.6) * 30, z: lava.z + Math.cos(i / 7.6) * 30 })).find((p) => !walker.nearest(p) && !walker.hazardAt(p) && walker.clearLine(p, { x: p.x + 0.5, z: p.z }))!;
  await resume(page, { zone: 17, position: rim, journal: ["tablet1", "letter1", "report2", "helenaBook", "friarBook"], heart: "carried", discovered: zones.map(() => true) });
  await page.locator("#bag-open").click();
  await page.locator('[data-key="journal"]').click();
  await expect(page.locator("#panel-body")).toContainText("Góra ma serce z kamienia");
  await expect(page.locator("#panel-body .signs, #panel-body .spanish")).toHaveCount(0);
  await page.screenshot({ path: `test-results/dziennik-${info.project.name}.png` });
  await page.locator("#panel-close").click();
  await expect(page.locator("#action")).toContainText("Oddaj Serce");
  await page.screenshot({ path: `test-results/krater-${info.project.name}.png` });
  await page.locator("#action").click();
  await expect.poll(said, { timeout: 60_000 }).toContain("Serce wpada w ogień");
  await expect(page.locator("#action")).toBeHidden();
  expect(errors).toEqual([]);
});

test("nocny atak w ciemnym labiryncie", async ({ page }, info) => {
  const errors = collectErrors(page);
  const night: Partial<GameState> = { site: 0, position: interiorBelow(field, 0).start, minute: 1180, weather: "sunny", inventory: [] };
  const rng = attackedAsleep(night);
  await resume(page, { ...night, rng });
  await sleep(page);
  // Napis szybko znika, więc czekamy na niego od początku, a nie dopiero po zrzucie ekranu.
  const attacked = expect(page.locator("#log")).toContainText("Nocny atak", { timeout: 120_000 });
  await expect(page.locator("body")).toHaveClass(/cinematic/, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/atak-jaskinia-${info.project.name}.png` });
  await attacked;
  await expect(page.locator("#log")).toContainText("Sen na zimnej podłodze", { timeout: 60_000 });
  await expect(page.locator("body")).toHaveAttribute("data-site", "0");
  expect(errors).toEqual([]);
});

const raft = raftOf(), spots = ocean.wrecks;
/** Wiersz z oddechem jako liczba sekund. */
const breath = async (page: Page) => parseInt((await page.locator("#breath-text").textContent())!.replace(/\D*/, ""));
const depth = async (page: Page) => Number((await page.locator("body").getAttribute("data-dive"))!.split(",")[1]);

test("skok do wody z łodzi, oddech i powrót", async ({ page }, info) => {
  const errors = collectErrors(page), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { sailing: 0, position: { x: spots[0]!.x + 9, z: spots[0]!.z }, boats: [raft] });
  await expect(page.locator("#action")).toContainText("Nurkuj");
  await expect(page.locator("#minimap .wreck path")).toHaveCount(wrecks.length);
  await page.waitForTimeout(1000);
  await shot("nad-wrakiem");
  await page.locator("#action").click();
  await expect(page.locator("body")).toHaveAttribute("data-dive", /^0,/, { timeout: 40_000 });
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.getByRole("heading", { name: "Żaglowiec „Syrena”" })).toBeVisible();
  await expect(page.locator("#action")).toContainText("Na tratwę");
  for (const id of ["#map-open", "#sleep", "#minimap"]) await expect(page.locator(id)).toBeHidden();
  await expect(page.locator("#debug")).toContainText("trójkątów", { timeout: 60_000 });
  const [triangles, calls] = (await page.locator("#debug").innerText()).match(/(\d+) trójkątów\n(\d+) draw/)!.slice(1).map(Number);
  expect(triangles).toBeLessThan(150_000);
  expect(calls).toBeLessThan(100);

  // Płynie się tam, gdzie patrzy gracz, więc nie ma strzałek w górę i w dół.
  await expect(page.getByRole("button", { name: "W dół" })).toHaveCount(0);
  const { width } = page.viewportSize()!;
  /** Przesuwa palcem widok: w dół ekranu patrzy w dół. */
  const swim = async (tilt: number, until: () => Promise<boolean>) => {
    await page.mouse.move(width * 0.7, 420);
    await page.mouse.down();
    await page.mouse.move(width * 0.7, 420 + tilt, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.down("KeyW");
    await expect.poll(until, { timeout: 40_000 }).toBe(true);
    await page.keyboard.up("KeyW");
  };
  await swim(260, async () => (await depth(page)) < -3.2);
  const deepest = await depth(page);
  await expect.poll(() => breath(page), { timeout: 60_000 }).toBeLessThan(37);
  expect(Math.abs((await depth(page)) - deepest)).toBeLessThan(0.6);
  await expect(page.locator("#action")).toBeHidden();
  await shot("pod-woda");
  // Zapis pod wodą też działa.
  await page.goto("./?debug");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
  expect(Math.abs((await depth(page)) - deepest)).toBeLessThan(0.6);
  // Nurek sam wynurza głowę, a tratwa czeka na kotwicy.
  const body = page.locator("body");
  await swim(-330, async () => (await body.getAttribute("data-dive")) === "");
  await expect(body).toHaveAttribute("data-swimming", "true");
  await expect(page.locator("#breath")).toBeHidden();
  await shot("glowa-nad-woda");
  await swimBack(page, { x: spots[0]!.x + 9, z: spots[0]!.z }, "Na tratwę");
  await page.locator("#action").click();
  await expect(page.locator("body")).toHaveAttribute("data-dive", "", { timeout: 40_000 });
  await expect(page.getByRole("heading", { name: "Otwarte morze" })).toBeVisible();
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.locator("#action")).toContainText("Nurkuj");
  expect(errors).toEqual([]);
});

test("skarb w kajucie wraku i butla, gdy kończy się oddech", async ({ page }, info) => {
  const errors = collectErrors(page), chest = createSeabed(7, field, spots, ocean.items).pieceAt(0).items[0]!;
  await resume(page, {
    swimming: true, boats: [{ ...raft, ...spots[0]! }], position: { x: chest.x + 2, z: chest.z }, dive: { wreck: 0, y: chest.y + 1, breath: 6 },
    worn: { back: { id: "airTank", quantity: 1 }, face: { id: "snorkel", quantity: 1 }, feet: { id: "fins", quantity: 1 } }, inventory: [],
  });
  await expect(page.locator("#action")).toContainText("Skrzynia ze skarbem");
  await page.screenshot({ path: `test-results/skarb-${info.project.name}.png` });
  await page.locator("#action").click();
  await expect(page.locator("#log")).toContainText("Złote monety", { timeout: 60_000 });
  await carries(page, "gold");
  await expect(page.locator("#log")).toContainText("Oddychasz z butli", { timeout: 40_000 });
  await expect(page.locator("#breath-text")).toContainText("🧯");
  await expect(page.locator("#health")).toHaveText("❤️ 100");
  expect(errors).toEqual([]);
});

test("zmrok nie przerywa nurkowania", async ({ page }, info) => {
  await resume(page, { swimming: true, boats: [{ ...raft, ...spots[0]! }], position: { x: spots[0]!.x + 6, z: spots[0]!.z - 4 }, minute: 1198, dive: { wreck: 0, y: -1, breath: 40 } });
  await expect(page.locator("#log")).toContainText("Zapadła noc", { timeout: 60_000 });
  await expect(page.locator("body")).toHaveAttribute("data-dive", /^0,/);
  await page.screenshot({ path: `test-results/nurkowanie-noca-${info.project.name}.png` });
});

test("nocą z ciemności wychodzi prawdziwe zwierzę, z którym da się walczyć i przed którym da się odskoczyć", async ({ page }, info) => {
  const errors = collectErrors(page);
  const place = createWalker(field, jungleItems).arrival({ x: zoneCenter(1).x + 20, z: zoneCenter(1).z + 60 });
  // Łowca przyjdzie w ciągu kilku minut gry, czyli zaraz po wczytaniu.
  const rng = Array.from({ length: 20_000 }, (_, i) => i + 1).find((rng) => {
    let state: GameState = { ...newGame(7), zone: 1, minute: 1260, weather: "sunny", rng }, met = false;
    for (let i = 0; i < 6; i++) { const next = wait(state, 0.9); met ||= next.events.some(({ type }) => type === "stalked"); state = next.state; }
    return met;
  })!;
  await resume(page, { zone: 1, position: place, minute: 1260, rng, stamina: 5, inventory: [{ id: "spear", quantity: 1 }], hand: "spear" });
  await expect(page.locator("#log")).toContainText("Z ciemności wychodzi", { timeout: 100_000 });
  // Sterowanie zostaje przy graczu: jest cios, a odskoczyć da się nawet bez sił.
  await expect(page.locator("body")).not.toHaveClass(/cinematic/);
  await expect(page.locator("#action")).toContainText(/Uderz|Pchnij|Dźgnij|Bij|Atakuj/, { timeout: 30_000 });
  await expect(page.locator("#dodge")).toBeVisible();
  await page.screenshot({ path: `test-results/lowca-${info.project.name}.png` });
  await page.locator("#dodge").click();
  await page.locator("#action").click();
  expect(errors).toEqual([]);
});

/** Chodzi w miejscu, aż wróg to usłyszy i podejdzie na odległość ciosu. */
const rouse = async (page: Page) => {
  // Krótkie naciśnięcie zmieściłoby się na wolnym komputerze między dwiema klatkami i nikt by nic nie usłyszał.
  await expect(async () => {
    // Wróg po ciosie odskakuje, więc liczy się też to, że już goni.
    const roused = async () => /Uderz|Mocny/.test((await page.locator("#action-verb").textContent())!) || /:(alert|chase|lunge|retreat|dead):/.test((await page.locator("body").getAttribute("data-beasts"))!);
    for (const key of ["KeyW", "KeyS"]) if (!(await roused())) { await page.keyboard.down(key); await page.waitForTimeout(700); await page.keyboard.up(key); }
    expect(await roused()).toBe(true);
  }).toPass({ timeout: 60_000, intervals: [100] });
};

test("skradanie, mocny cios i unik", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), beasts = () => page.evaluate(() => document.body.dataset.beasts ?? "");
  await page.goto("?heks=1&x=95&z=128&kat=0&godzina=11&stwor=wildBoar&dalej=5&spokoj&mam=spear");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  const sneak = page.getByRole("button", { name: "Skradaj się" });
  expect((await sneak.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await sneak.click();
  await expect(sneak).toHaveAttribute("aria-pressed", "true");
  await expect(body).toHaveAttribute("data-sneaking", "true");
  await expect(page.locator("#notice")).toContainText("Dzik");
  await page.screenshot({ path: `test-results/skradanie-${info.project.name}.png` });
  // Skradającego się dzik może nie zauważyć, więc teraz gracz idzie zwyczajnie i głośno.
  await sneak.click();
  await expect(body).toHaveAttribute("data-sneaking", "false");
  await rouse(page);
  expect(await beasts()).toMatch(/wildBoar:/);
  const dodge = page.getByRole("button", { name: "Unik" });
  await expect(dodge).toBeVisible();
  const before = await position(page);
  await page.evaluate(() => document.getElementById("dodge")!.click());
  await expect.poll(async () => { const now = await position(page); return Math.hypot(now[0] - before[0], now[1] - before[1]); }, { timeout: 30_000 }).toBeGreaterThan(1.2);
  // Świeży dzik tuż przed graczem: po uniku tamten mógł odejść. Przytrzymany przycisk to mocny cios. Gdy dzik ucieknie za daleko, walka zaczyna się od nowa.
  const fight = async () => {
    await page.goto("?heks=1&x=95&z=128&kat=0&godzina=11&stwor=wildBoar&dalej=1.6&spokoj&mam=spear");
    await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
    await expect(page.locator("#action-verb")).toHaveText(/Zaskocz|Uderz/, { timeout: 30_000 });
    await page.evaluate(() => {
      const button = document.getElementById("action")!;
      const turn = () => {
        if (document.body.dataset.laid?.includes("boarCarcass")) return;
        button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        setTimeout(() => { button.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); setTimeout(turn, 400); }, 800);
      };
      turn();
    });
    await expect(async () => {
      for (const key of ["KeyW", "KeyS"]) { await page.keyboard.down(key); await page.waitForTimeout(200); await page.keyboard.up(key); }
      expect(await body.getAttribute("data-laid")).toContain("boarCarcass");
    }).toPass({ timeout: 45_000, intervals: [100] });
  };
  await expect(fight).toPass({ timeout: 150_000 });
  expect(errors).toEqual([]);
});

test("walka: ugryzienie przerywa pracę i oddaje sterowanie, a w walce przycisk służy tylko do bicia", async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page), said = await recordLog(page), home = zoneCenter(1), walker = createWalker(field, jungleItems), verb = page.locator("#action-verb");
  const { tree, spot } = jungleItems.filter((o) => o.kind === "tree").map((tree) => ({ tree, spot: { x: tree.x, z: tree.z + tree.radius + 0.8 } })).find(({ tree, spot }) => { const at = walker.arrival(spot); return Math.hypot(at.x - spot.x, at.z - spot.z) < 0.05 && walker.nearest(spot)?.id === tree.id && walker.clearLine(spot, { x: spot.x + 8, z: spot.z }); })!;
  expect(tree).toBeDefined();
  // Rąbanie trwa 10 sekund, a dzik dobiega wcześniej. Gdy zauważy gracza jeszcze przed pracą, próbujemy od nowa.
  await expect(async () => {
    await page.goto(`?heks=1&x=${spot.x - home.x}&z=${spot.z - home.z}&kat=0&godzina=11&stwor=wildBoar&dalej=8&obok=90&spokoj&mam=axe`);
    await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
    await expect(verb).toHaveText("Rąb", { timeout: 3000 });
    await page.keyboard.press("KeyE");
    await expect.poll(said, { timeout: 25_000 }).toContain("Praca przerwana");
  }).toPass({ timeout: 150_000 });
  // Dawniej postać zostawała w tym miejscu na zawsze.
  await expect(verb).toHaveText(/Uderz|Mocny cios/, { timeout: 5000 });
  await page.screenshot({ path: `test-results/walka-zamiast-pracy-${info.project.name}.png` });
  const before = await position(page);
  await page.keyboard.down("KeyS");
  await expect.poll(async () => { const now = await position(page); return Math.hypot(now[0] - before[0], now[1] - before[1]); }, { timeout: 30_000 }).toBeGreaterThan(1.5);
  await page.keyboard.up("KeyS");
  expect(errors).toEqual([]);
});

/** Zarzuca tyle razy, ile trzeba: czasem nic nie bierze. */
async function fishUntil(page: Page, fish: Locator, reelIn: () => Promise<void>): Promise<void> {
  for (let i = 0; i < 6 && !/(^| )fish:/.test((await page.locator("body").getAttribute("data-bag")) ?? ""); i++) {
    await fish.click();
    await reelIn();
    await expect(page.locator("#angling")).toBeHidden({ timeout: 150_000 });
  }
}

test("łowienie wędką z brzegu i z tratwy", async ({ page }, info) => {
  const errors = collectErrors(page), walker = createWalker(field, items), body = page.locator("body");
  // Mokry piasek, z którego sięga się wędką do wody.
  const spot = Array.from({ length: 200 * 200 }, (_, i) => ({ x: zoneCenter(0).x - 300 + (i % 200) * 3, z: zoneCenter(0).z - 300 + Math.floor(i / 200) * 3 })).find((p) => field.shoreAt(p.x, p.z) > 0.5 && field.shoreAt(p.x, p.z) < 3 && castSpot(field, "fishingRod", p, { x: 0, z: 1 }) && !walker.nearest(p) && walker.arrival(p).x === p.x)!;
  /** Gracz, który zacina w porę i puszcza przycisk, gdy ryba szarpie. */
  const reelIn = async () => {
    await expect.poll(() => page.evaluate(() => document.body.dataset.fishing)).toBeTruthy();
    await page.evaluate(() => {
      const button = document.getElementById("action")!, turn = () => {
        const phase = document.body.dataset.fishing;
        if (!phase) return;
        if (phase === "bite") button.click();
        const strained = parseFloat(document.getElementById("angling-field")!.style.width) > 60;
        if (phase === "reel" && !strained) button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        else window.dispatchEvent(new PointerEvent("pointerup"));
        requestAnimationFrame(turn);
      };
      turn();
    });
  };
  await resume(page, { position: spot, inventory: [{ id: "fishingRod", quantity: 1 }] });
  const fish = page.getByRole("button", { name: "Łów ryby" });
  // Bez wędki w ręce przycisk nie wisi na plaży.
  await expect(fish).toBeHidden();
  await resume(page, { position: spot, inventory: [{ id: "fishingRod", quantity: 1 }], hand: "fishingRod" });
  expect((await fish.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await fish.click();
  await expect(page.locator("#angling")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/lowienie-${info.project.name}.png` });
  await page.getByRole("button", { name: "Przestań" }).click();
  await expect(page.locator("#angling")).toBeHidden();
  await fishUntil(page, fish, reelIn);
  await carries(page, "fish", 1, 90_000);
  await expect(page.locator("#angling")).toBeHidden();

  await resume(page, { sailing: 0, boats: [raftOf()], position: launchPoint(ocean, zoneCenter(0)), inventory: [{ id: "fishingRod", quantity: 1 }] });
  await fishUntil(page, fish, reelIn);
  await expect(body).toHaveAttribute("data-bag", /fish:/);
  expect(errors).toEqual([]);
});

test("wpław też można zanurkować i wypłynąć kawałek dalej", async ({ page }, info) => {
  // Tuż przy plaży jest za płytko, więc test zaczyna 40 m dalej.
  const errors = collectErrors(page), beach = launchPoint(ocean, zoneCenter(0)), out = seaward(ocean, beach), from = { x: beach.x + Math.sin(out) * 40, z: beach.z + Math.cos(out) * 40 }, action = page.locator("#action"), body = page.locator("body");
  await resume(page, { swimming: true, position: from, inventory: [{ id: "harpoon", quantity: 1 }] });
  await expect(page.locator("#notice")).toContainText(/Popatrz w dół i płyń.*Dno, ok\. \d+ m/);
  await expect(action).toBeHidden();
  // Harpun z plecaka wyjmuje przycisk celowania.
  await page.locator("#aim").click();
  await expect(body).toHaveAttribute("data-hand", "harpoon");
  await page.screenshot({ path: `test-results/harpun-wplaw-${info.project.name}.png` });
  // Gra mogła już sama przerwać celowanie, a wtedy drugie kliknięcie włączyłoby je od nowa.
  await expect(async () => {
    if (await page.locator("#aim").getAttribute("aria-pressed") === "true") await page.locator("#aim").click();
    await expect(page.locator("#aim")).toHaveAttribute("aria-pressed", "false", { timeout: 500 });
  }).toPass({ timeout: 15_000 });
  const x = page.viewportSize()!.width * 0.7, look = async (tilt: number) => {
    await page.mouse.move(x, 420);
    await page.mouse.down();
    await page.mouse.move(x, 420 + tilt, { steps: 4 });
    await page.mouse.up();
  };
  // Bez przycisku: wystarczy popatrzeć w dół i popłynąć.
  await look(200);
  await swimUnder(page, "KeyW");
  await expect(body).toHaveAttribute("data-dive", /^\d{5},/);
  await expect(page.locator("#fade")).not.toHaveClass("on");
  await expect(page.getByRole("heading", { name: "Dno morza" })).toBeVisible();
  // Tuż pod powierzchnią nie ma żadnego przycisku: pływak wynurza się sam.
  await expect(action).toBeHidden();
  await expect(page.locator("#notice")).not.toContainText("tratwa");
  await expect(page.locator("#debug")).toContainText("trójkątów", { timeout: 60_000 });
  const [triangles, calls] = (await page.locator("#debug").innerText()).match(/(\d+) trójkątów\n(\d+) draw/)!.slice(1).map(Number);
  expect(triangles).toBeLessThan(150_000);
  expect(calls).toBeLessThan(100);
  await page.screenshot({ path: `test-results/dno-${info.project.name}.png` });
  // Popatrz w górę i płyń, a pływak sam się wynurzy.
  await look(-330);
  await page.keyboard.down("KeyW");
  await expect(body).toHaveAttribute("data-dive", "", { timeout: 40_000 });
  await page.keyboard.up("KeyW");
  await expect(body).toHaveAttribute("data-swimming", "true");
  await expect(page.locator("#notice")).toContainText("Brzeg na");
  expect(errors).toEqual([]);
});

test("rzutką łowi się z pomostu, a klatkę wyciąga się na linie", async ({ page }, info) => {
  await page.goto("?pomost=11&mam=castNet&godzina=11");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  const fish = page.getByRole("button", { name: "Łów ryby" }), action = page.locator("#action");
  await fish.click();
  await untilThrow(page);
  await page.evaluate(() => {
    const timer = setInterval(() => {
      const phase = document.body.dataset.fishing, mark = document.getElementById("angling-mark")!, field = document.getElementById("angling-field")!;
      const at = parseFloat(mark.style.left), from = parseFloat(field.style.left), wide = parseFloat(field.style.width);
      if (phase === "aim" && at > from + wide * 0.25 && at < from + wide * 0.75) document.getElementById("action")!.click();
      if (phase === "haul") dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE" }));
    }, 30);
    document.getElementById("angling-stop")!.addEventListener("click", () => clearInterval(timer));
  });
  await expect(page.locator("body")).toHaveAttribute("data-fishing", /haul|look/, { timeout: 60_000 });
  await page.screenshot({ path: `test-results/siec-${info.project.name}.png` });
  await expect(page.locator("#angling")).toBeHidden({ timeout: 90_000 });

  await page.goto("?pomost=6&klatka&godzina=11");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(action).toContainText("Zabierz");
  await action.click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/klatka-${info.project.name}.png` });
  // Pusta klatka: przycisk się chowa albo proponuje coś innego.
  await expect.poll(async () => (await action.isHidden()) || !(await action.innerText()).includes("Zabierz"), { timeout: 30_000 }).toBe(true);
});

test("na wieżę wchodzi się po drabinie i strzela z niej z łuku", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), body = page.locator("body");
  await page.goto("?heks=0&x=0&z=20&kat=0&godzina=11&spokoj&wieza&mam=bow&stwor=wildBoar&dalej=14");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(action).toContainText("Na wieżę");
  await action.click();
  await expect(action).toContainText("Na ziemię");
  await page.locator("#aim").click();
  await expect(body).toHaveClass(/aiming/);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/wieza-${info.project.name}.png` });
  await page.locator("#aim").click();
  // Barierka: marsz przed siebie nie zrzuca z podestu.
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.up("KeyW");
  await expect(action).toContainText("Na ziemię");
  await action.click();
  await expect(action).toContainText("Na wieżę");
  expect(errors).toEqual([]);
});

test("rany: opatrunek zatrzymuje krwawienie, a odtrutka jad", async ({ page }, info) => {
  const errors = collectErrors(page), ailments = page.locator("#ailments");
  // Miejsce przy aloesie wskazuje świat, więc test nie zależy od tego, gdzie akurat urósł.
  const land = createLand(7), things = scatterField(land, 0), near = createWalker(land, things), { x: cx, z: cz } = zoneCenter(0);
  const front = things.filter(({ kind }) => kind === "aloePlant").flatMap((o) => Array.from({ length: 12 }, (_, i) => ({ o, p: { x: o.x + Math.sin(i / 1.91) * 1.3, z: o.z + Math.cos(i / 1.91) * 1.3 } }))).find(({ o, p }) => near.nearest(p)?.id === o.id && near.arrival(p).x === p.x)!.p;
  await page.goto(`?heks=0&x=${front.x - cx}&z=${front.z - cz}&kat=-50&godzina=11&spokoj&rany`);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(ailments).toContainText("Krwawisz");
  await expect(ailments).toContainText("Jad");
  await page.screenshot({ path: `test-results/rany-${info.project.name}.png` });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=pick-bandage]").click();
  await page.locator("[data-key=eat-bandage]").click();
  await expect(ailments).not.toContainText("Krwawisz");
  await page.locator("[data-key=pick-antidote]").click();
  await page.locator("[data-key=eat-antidote]").click();
  await expect(ailments).toBeHidden();
  await page.locator("#panel-close").click();
  await page.locator("#action").click();
  await carries(page, "aloe", undefined, 20_000);
  expect(errors).toEqual([]);
});

test("pochodnię zapala się patykami, a potem można nią rzucić", async ({ page }, info) => {
  const errors = collectErrors(page), kindle = page.locator("#kindle");
  await page.goto("?heks=0&x=95&z=128&kat=0&godzina=22&spokoj&mam=torch&ciemno");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(page.locator("#aim")).toBeHidden();
  await expect(kindle).toBeVisible();
  await kindle.click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/patyki-${info.project.name}.png` });
  await expect(page.locator("#aim")).toBeVisible({ timeout: 20_000 });
  await expect(kindle).toBeHidden();
  await carries(page, "torch", 5);
  await page.screenshot({ path: `test-results/pochodnia-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("ogień dogasa, dokłada się do niego drewna i obkłada go kamieniami", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), spot = { x: zoneCenter(0).x + 95, z: zoneCenter(0).z + 128 };
  const hearth = () => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!).state as GameState).buildings[0]!, SAVE_KEY);
  await resume(page, { minute: 600, position: { x: spot.x, z: spot.z }, inventory: [{ id: "stick", quantity: 6 }, { id: "stone", quantity: 6 }, { id: "fish", quantity: 1 }], buildings: [{ id: "campfire", zone: 0, x: spot.x + 1.4, z: spot.z, turn: 0, fuel: 40 }] });
  // W oknie ognia widać, co się pali i na ile starczy, i wybiera się, ile dorzucić.
  await expect(action).toContainText("Użyj");
  await action.click();
  await expect(page.locator("#panel")).toContainText("Pali się. Drewna wystarczy na");
  await page.locator("#panel .strip").getByRole("button", { name: "Dołóż: Patyk" }).click();
  await expect(page.locator("#panel .pieces")).toContainText("Ile dorzucić do ognia?");
  await page.locator('#panel [data-key="log-stick-2"]').click();
  await expect(page.locator('#panel [data-pile="stick"]')).toContainText("3");
  await expect.poll(async () => (await hearth()).fuel ?? 0).toBeGreaterThan(110);
  await page.screenshot({ path: `test-results/ogien-panel-${info.project.name}.png` });
  await page.keyboard.press("Escape");
  await book(page);
  await page.getByRole("button", { name: "Obóz" }).click();
  await page.getByRole("button", { name: "Zbuduj: Ognisko w kamieniach" }).click();
  await expect.poll(async () => (await hearth()).id, { timeout: 45_000 }).toBe("fireRing");
  expect((await hearth()).cold).toBeUndefined();
  expect(errors).toEqual([]);
});
test("ognisko: układa się je, dokłada podpałkę i dopiero rozpala", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), cold = () => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!).state as GameState).buildings[0]?.cold ?? false, SAVE_KEY), spot = { x: zoneCenter(0).x + 95, z: zoneCenter(0).z + 128 };
  await resume(page, { minute: 600, position: { x: spot.x, z: spot.z }, inventory: [{ id: "stick", quantity: 4 }, { id: "shavings", quantity: 1 }], buildings: [{ id: "campfire", zone: 0, x: spot.x, z: spot.z - 1.2, turn: 0, cold: true }] });
  await expect(action).toContainText("Rozpal");
  await expect(action).toContainText("wióry");
  expect(await cold()).toBe(true);
  await page.screenshot({ path: `test-results/ognisko-zimne-${info.project.name}.png` });
  await action.click();
  await expect.poll(cold, { timeout: 20_000 }).toBe(false);
  await expect(action).toContainText("Użyj");
  await page.screenshot({ path: `test-results/ognisko-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("agawa: igła i trochę włókna nożem, a dużo włókna na skrobaku z korbą", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  await page.goto("?heks=0&x=0&z=20&kat=60&godzina=11&spokoj&skrobak");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  const make = async (id: string) => {
    if (!(await panel.isVisible())) await page.locator("#bag-open").click();
    await page.locator("#tab-craft").click();
    await panel.getByRole("button", { name: id === "needle" ? "Narzędzia" : "Materiały", exact: true }).click();
    await page.locator(`[data-key=${id}]`).click();
  };
  await make("needle");
  await carries(page, "needle", 1, 20_000);
  await make("agaveFiber");
  await carries(page, "fiber", 2, 20_000);
  // Skrobak to stanowisko, więc jego receptura jest w jego oknie, a nie w księdze.
  if (await panel.isVisible()) await page.locator("#panel-close").click();
  await expect(page.locator("#action")).toContainText("Skrobak", { timeout: 20_000 });
  await page.locator("#action").click();
  await page.locator("[data-key=station-crankedFiber]").click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/skrobak-${info.project.name}.png` });
  await carries(page, "fiber", 11, 20_000);
  await carries(page, "agave", 6);
  expect(errors).toEqual([]);
});

test("upolowane zwierzę oprawia się nożem albo niesie w rękach", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), body = page.locator("body");
  await page.goto("?heks=0&x=0&z=20&kat=0&godzina=11&spokoj&tusze");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(action).toContainText("Oprawiaj");
  await page.screenshot({ path: `test-results/tusze-${info.project.name}.png` });
  const laid = async () => (await body.getAttribute("data-laid"))!.match(/Carcass/g)?.length ?? 0, before = await laid();
  await action.click();
  await expect.poll(laid, { timeout: 60_000 }).toBe(before - 1);
  await page.locator("#split").click();
  await expect(action).toContainText("Połóż");
  await action.click();
  await expect(action).toContainText("Oprawiaj");
  expect(errors).toEqual([]);
});

test("po pomoście chodzi się nad wodą, a tratwa odbija od niego i cumuje z powrotem", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), built: GameState["buildings"] = [];
  for (let end: { x: number; z: number } = field.landing(zoneCenter(0)); built.length < 7;) {
    built.push({ id: "pier", zone: 0, ...pierSpot(field, built, end, [], !built.length)! });
    end = pierEnds(built)[0]!.at;
  }
  const plan = raft, berth = mooring(field, built, [], plan, built[5]!)!;
  await resume(page, { position: berth.ashore, buildings: built, boats: [{ ...plan, zone: 0, ...berth.place }] });
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "false");
  await page.screenshot({ path: `test-results/pomost-${info.project.name}.png` });
  await expect(action).toContainText("Wypłyń");
  await action.click();
  await expect(page.getByRole("heading", { name: "Otwarte morze" })).toBeVisible();
  await expect(action).toContainText("Przycumuj");
  await action.click();
  await expect(page.getByRole("heading", { name: "Otwarte morze" })).toBeHidden({ timeout: 40_000 });
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "false");
  const [x, z] = (await page.locator("body").getAttribute("data-pos"))!.split(",").map(Number);
  // Tratwa w tym czasie dryfuje, więc może zacumować przy sąsiednim odcinku.
  expect(Math.hypot(x! - berth.ashore.x, z! - berth.ashore.z)).toBeLessThan(PIER.span + 1);
  expect(errors).toEqual([]);
});

test("na telefonie pierwsze dotknięcie włącza pełny ekran, a mysz go nie rusza", async ({ page }, info) => {
  await resume(page, {});
  const full = () => page.evaluate(() => document.fullscreenElement !== null);
  await page.mouse.click(190, 400);
  expect(await full()).toBe(false);
  if (info.project.name !== "telefon") return;
  await page.touchscreen.tap(190, 400);
  await expect.poll(full).toBe(true);
  // Kto sam wyjdzie z pełnego ekranu, temu gra go nie narzuca.
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(full).toBe(false);
  await page.touchscreen.tap(190, 400);
  await page.waitForTimeout(500);
  expect(await full()).toBe(false);
});

test("wieża z drabinami i dwa połączone domy", async ({ page }, info) => {
  const errors = collectErrors(page), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  const walker = createWalker(field, items), tower = templates[3]!.plan, hut = templates[0]!.plan;
  let place = { zone: 0, x: 0, z: 0, turn: 0 };
  search: for (let x = zoneCenter(0).x - 120; x < zoneCenter(0).x + 120; x += 4) for (let z = -120; z < 120; z += 4) {
    place = { zone: 0, x, z, turn: 0 };
    walker.setHouses([]);
    if (walker.siteProblem(tower, place)) continue;
    walker.setHouses([{ place, plan: tower, built: piecesOf(tower).map(({ id }) => id) }]);
    if (!walker.siteProblem(hut, { ...place, x: x + 3 })) break search;
  }
  // Wieża i chatka stoją przy sobie. Wspólną ścianę ma chatka, a drzwi w niej prowadzą do wieży.
  const houses = [{ place, plan: tower, built: piecesOf(tower).map(({ id }) => id) }];
  const planned = placeHouse({ ...newGame(7), position: { x: place.x, z: place.z }, houses }, hut, { ...place, x: place.x + 3 }).state.houses.map((house) => ({ ...house, built: piecesOf(house.plan).map(({ id }) => id) }));
  await resume(page, { position: { x: place.x, z: place.z - 0.8 }, minute: 600, weather: "sunny", houses: planned, inventory: [{ id: "plank", quantity: 8 }, { id: "hammer", quantity: 1 }] });
  const action = page.locator("#action");
  await expect(action).toContainText("Wejdź");
  await expect(action).toContainText("piętro 1");
  await page.waitForTimeout(800);
  await shot("drabina");
  await action.click();
  await expect(action).toContainText("Zejdź");
  await page.waitForTimeout(800);
  await shot("wieza-pietro");
  await action.click();
  await expect(action).toContainText("Wejdź");
  // Z tylnej ściany chatki da się zrobić okno bez otwierania planu.
  await resume(page, { position: { x: place.x + 3, z: place.z - 0.9 }, minute: 600, weather: "sunny", houses: planned, inventory: [{ id: "plank", quantity: 8 }, { id: "hammer", quantity: 1 }] });
  await book(page);
  await page.getByRole("button", { name: "Obóz" }).click();
  await expect(page.locator("#panel")).toContainText("Ściana obok ciebie");
  await shot("sciana-obok");
  await page.locator('[data-key="refit-window"]').click();
  await expect(page.locator("#log")).toContainText("Dom gotowy", { timeout: 45_000 });
  await carries(page, "plank", 6);
  await resume(page, { position: { x: place.x + 1.5 + Math.sin((200 * Math.PI) / 180) * 9, z: place.z + Math.cos((200 * Math.PI) / 180) * 9 }, minute: 600, weather: "sunny", houses: planned });
  await page.waitForTimeout(1200);
  await shot("polaczone-domy");
  expect(errors).toEqual([]);
});

test("dom: plan, wybór miejsca, budowa i bezpieczna noc", async ({ page }, info) => {
  const errors = collectErrors(page), walker = createWalker(field, items), { plan } = templates[0]!;
  // Pusty, równy plac, na którym dom zmieści się przed graczem niezależnie od szczegółów ustawienia.
  // Po wczytaniu kamera patrzy pod kątem 200 stopni. Obok gracza nie może nic leżeć, bo przycisk zaproponuje najpierw to.
  const yaw = (200 * Math.PI) / 180, before = (p: { x: number; z: number }) => ({ x: p.x + Math.sin(yaw) * 5.5, z: p.z + Math.cos(yaw) * 5.5 });
  let spot = { x: 0, z: 0 };
  search: for (let x = zoneCenter(0).x - 120; x < zoneCenter(0).x + 120; x += 4) for (let z = -120; z < 120; z += 4) {
    if ([-3, 0, 3].every((dx) => [-3, 0, 3].every((dz) => walker.siteProblem(plan, { x: x + dx, z: z + dz, turn: 0 }) === null)) && !walker.nearest(before({ x, z }))) { spot = { x, z }; break search; }
  }
  const position = before(spot);
  await resume(page, { position, buildings: [desk(position, Math.sin(yaw) * 4, Math.cos(yaw) * 4)], minute: 1080, weather: "sunny", inventory: [{ id: "bamboo", quantity: 22 }, { id: "twine", quantity: 6 }, { id: "stick", quantity: 5 }, { id: "leaf", quantity: 6 }, { id: "hammer", quantity: 1 }] });
  await design(page);
  await page.locator('[data-key="house"]').click();
  await expect(page.locator("#plan-go")).toBeDisabled();
  const cell = (id: number) => page.locator(`#plan-board [data-cell="${id}"]`);
  // Przeciągnięcie zaznacza dwa pokoje, a dotknięcie krawędzi wstawia drzwi.
  await cell(11).hover();
  await page.mouse.down();
  await cell(12).hover();
  await page.mouse.up();
  await expect(page.locator("#plan-board .room")).toHaveCount(2);
  await expect(page.locator("#plan-note")).toContainText("Dodaj drzwi");
  await page.locator("#tool-door").click();
  await cell(11).click({ position: { x: 25, y: (await cell(11).boundingBox())!.height - 4 } });
  await expect(page.locator("#plan-board .door")).toHaveCount(1);
  await expect(page.locator("#plan-go")).toBeEnabled();
  await page.screenshot({ path: `test-results/plan-${info.project.name}.png` });
  await page.getByRole("button", { name: "Chatka" }).click();
  // Ten sam plan można zbudować z desek, liści albo bambusa.
  await expect(page.locator("#plan-cost")).toContainText("Deska 0/18");
  await page.getByRole("button", { name: "Liście" }).click();
  await expect(page.locator("#plan-note")).toContainText("Zwierzę czasem się przedrze");
  await page.getByRole("button", { name: "Bambus" }).click();
  await expect(page.locator("#plan-cost")).toContainText("Bambus 22/22");
  await page.getByRole("button", { name: "Liście" }).click();
  await expect(page.locator("#plan-cost")).not.toContainText("Bambus");
  await page.getByRole("button", { name: "Bambus" }).click();
  await page.locator("#plan-go").click();
  const action = page.locator("#action");
  await expect(action).toContainText("Dom", { timeout: 60_000 });
  await page.screenshot({ path: `test-results/miejsce-na-dom-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Buduj", { timeout: 60_000 });
  await page.screenshot({ path: `test-results/wytyczony-dom-${info.project.name}.png` });
  await action.click();
  await expect(page.locator("#log")).toContainText("Zostało: 2", { timeout: 60_000 });
  await expect(action).toBeEnabled();
  await action.click();
  await expect(page.locator("#log")).toContainText("Dom gotowy", { timeout: 60_000 });
  await carries(page, "bamboo", 0);
  await expect(action).toBeHidden();
  await page.screenshot({ path: `test-results/dom-${info.project.name}.png` });
  // Drzwi są na wprost gracza.
  await page.keyboard.down("KeyW");
  await expect.poll(() => page.evaluate(() => document.body.dataset.indoors), { timeout: 60_000 }).toBe("true");
  await page.waitForTimeout(400);
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/w-domu-${info.project.name}.png` });
  await page.locator("#sleep").click();
  await expect(page.locator("#bed-text")).toContainText("Nic tu nie wejdzie");
  expect(errors).toEqual([]);
});

test("w ekwipunku wybiera się broń albo pochodnię do ręki", async ({ page }, info) => {
  const errors = collectErrors(page);
  await resume(page, { inventory: [{ id: "spear", quantity: 1 }, { id: "torch", quantity: 2 }, { id: "shellBlade", quantity: 2 }, { id: "coconut", quantity: 3 }, { id: "stone", quantity: 5 }] });
  await page.locator("#bag-open").click();
  // Rzeczy są na samej górze, a ostrze z muszli też da się wziąć do ręki.
  await expect(page.locator('[data-key="pick-stone"]')).toBeInViewport({ ratio: 1 });
  const take = async (id: string) => { await page.locator(`[data-key="pick-${id}"]`).click(); await page.locator(`[data-key="grip-${id}"]`).click(); };
  await take("shellBlade");
  await expect(page.locator("body")).toHaveAttribute("data-hand", "shellBlade");
  await page.screenshot({ path: `test-results/plecak-${info.project.name}.png` });
  await take("spear");
  await expect(page.locator("body")).toHaveAttribute("data-hand", "spear");
  await expect(page.locator("#panel-body")).toContainText("słabiej o 50%");
  await page.screenshot({ path: `test-results/reka-${info.project.name}.png` });
  // Pochodnia idzie do lewej ręki, więc włócznia zostaje w prawej.
  await take("torch");
  await expect(page.locator("body")).toHaveAttribute("data-offhand", "torch");
  // Rzecz z ręki znika z plecaka, a odłożona wraca prosto do niego.
  await expect(page.locator('[data-key="pick-spear"]')).toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute("data-hand", "spear");
  for (const box of await page.locator(".palms button, .picks button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('[data-key="hold-none"]').click();
  await expect(page.locator('[data-key="pick-spear"]')).toHaveCount(1);
  await page.locator("#panel-close").click();
  await expect(page.locator("body")).toHaveAttribute("data-offhand", "torch");
  expect(errors).toEqual([]);
});

test("z plaży można wejść do morza i popłynąć", async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto("?heks=0&x=-196&z=0&kat=90");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "false");
  await page.keyboard.down("KeyW");
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "true", { timeout: 40_000 });
  await expect(page.locator("#notice")).toContainText("Brzeg na", { timeout: 10_000 });
  await page.keyboard.up("KeyW");
  await expect(page.locator("#sleep")).toBeHidden();
  await page.screenshot({ path: `test-results/wplaw-${info.project.name}.png` });
  await page.keyboard.down("KeyS");
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "false", { timeout: 40_000 });
  await page.keyboard.up("KeyS");
  await expect(page.locator("#sleep")).toBeVisible();
  expect(errors).toEqual([]);
});

test("wielka świątynia: wejście po schodach na szczyt i zejście do podziemi", async ({ page }, info) => {
  const errors = collectErrors(page), ruin = createLand(7).ruins.find((one) => one.kind === "temple")!, zone = sites[ruin.site]!.zone, center = zoneCenter(zone), foot = ruin.toWorld(0, 17);
  await page.goto(`?seed=7&heks=${zone}&x=${foot.x - center.x}&z=${foot.z - center.z}&kat=${(ruin.turn * 180) / Math.PI}`);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `test-results/swiatynia-${info.project.name}.png` });
  await page.keyboard.down("KeyW");
  // Z ziemi na szczyt i od razu przez drzwi w dół, bez puszczania klawisza.
  await expect(page.locator("body")).toHaveAttribute("data-site", String(ruin.site), { timeout: 60_000 });
  await expect(page.locator("#notice")).toContainText("do wyjścia 25 m", { timeout: 60_000 });
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/swiatynia-schody-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("zalany tunel: pod skałą ubywa powietrza, woda gasi pochodnię, a można zawrócić", async ({ page }, info) => {
  const errors = collectErrors(page), interior = createInterior(7, 2), { mouth } = interior.tunnel!;
  await open(page, `&miejsce=2&x=${mouth.x}&z=${mouth.z - 1}&kat=0`);
  await expect(page.locator("#notice")).toContainText("33 m pod wodą");
  await expect(page.locator("#breath")).toBeHidden();
  await page.keyboard.down("KeyW");
  // Napis znika po trzech sekundach, więc sprawdzamy go od razu.
  await expect(page.locator("#log")).toContainText("Woda zgasiła pochodnię", { timeout: 60_000 });
  await expect(page.locator("#breath")).toBeVisible();
  const breath = async () => parseInt((await page.locator("#breath-text").innerText()).replace(/\D+/, ""));
  await expect.poll(breath, { timeout: 60_000 }).toBeLessThan(39);
  await expect(page.locator("#notice")).toContainText("Nad tobą jest skała");
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/tunel-${info.project.name}.png` });
  await page.keyboard.down("KeyS");
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "false", { timeout: 60_000 });
  await page.keyboard.up("KeyS");
  await expect(page.locator("#breath")).toBeHidden();
  // W komorze po drugiej stronie znowu jest sucho.
  await open(page, `&miejsce=2&x=${interior.tunnel!.chamber.x}&z=${interior.tunnel!.chamber.z}`);
  await expect(page.locator("#notice")).toContainText("do wyjścia");
  await expect(page.locator("#breath")).toBeHidden();
  expect(errors).toEqual([]);
});

/** Zapamiętuje wszystkie napisy od startu strony, bo każdy znika po trzech sekundach, a na wolnym komputerze test mógłby go przegapić. Wołaj przed otwarciem gry. */
const recordLog = async (page: Page) => {
  await page.addInitScript(() => {
    const said: string[] = [];
    Object.assign(window, { said });
    document.addEventListener("DOMContentLoaded", () => { const log = document.querySelector("#log")!; new MutationObserver(() => said.push(log.textContent ?? "")).observe(log, { childList: true, subtree: true, characterData: true }); });
  });
  return () => page.evaluate(() => (window as unknown as { said: string[] }).said.join("\n"));
};

test("wrak na lądzie widać z daleka, a łupy obok niego da się zabrać", async ({ page }, info) => {
  const errors = collectErrors(page), land = createLand(7), things = scatterField(land, 5), ship = things.find((o) => o.kind === "ship")!, near = createWalker(land, things);
  // Miejsce, z którego skrzynia jest najbliżej, a nie złom obok.
  const [box, front] = things.filter((o) => o.kind === "shipBox").flatMap((o) => Array.from({ length: 24 }, (_, i) => [o, { x: o.x + Math.sin(i / 3.82) * 1.7, z: o.z + Math.cos(i / 3.82) * 1.7 }] as const)).find(([o, p]) => near.nearest(p)?.id === o.id && near.arrival(p).x === p.x)!;
  const { x: cx, z: cz } = zoneCenter(5);
  const said = await recordLog(page);
  await open(page, `&heks=5&x=${front.x - cx}&z=${front.z - cz}&godzina=11&kat=${(Math.atan2(front.x - ship.x, front.z - ship.z) * 180) / Math.PI}`);
  await expect.poll(said, { timeout: 40_000 }).toContain("coś leży: wrak kutra");
  await expect(page.locator("#action")).toContainText("Skrzynia ładunkowa");
  await page.screenshot({ path: `test-results/wrak-${info.project.name}.png` });
  const bag = await page.locator("body").getAttribute("data-bag");
  await page.locator("#action").click();
  // Także skrzynię, której nikt jeszcze nie otwierał, da się od razu przenieść.
  for (const id of ["#box-open", "#box-carry"]) await expect(page.locator(id)).toBeVisible();
  await page.locator("#box-open").click();
  // Otwiera się okno skrzyni, a gracz sam wybiera, co z niej wziąć.
  await expect(page.locator("#panel-body")).toContainText("Skrzynia ładunkowa", { timeout: 45_000 });
  await expect(page.locator("body")).toHaveAttribute("data-bag", bag!);
  await page.screenshot({ path: `test-results/otwarta-skrzynia-${info.project.name}.png` });
  await page.locator('#panel-body [data-key^="out-"]').first().click();
  await expect(page.locator("body")).not.toHaveAttribute("data-bag", bag!);
  await page.locator("#panel-close").click();
  // Skrzynia zostaje: da się ją wziąć w ręce i odnieść.
  await expect(page.locator("body")).toHaveAttribute("data-lids", "1");
  await page.locator("#action").click();
  await page.locator("#box-carry").click();
  await expect(page.locator("body")).toHaveAttribute("data-arms", /.+/);
  await page.screenshot({ path: `test-results/znaleziona-skrzynia-${info.project.name}.png` });
  expect(box.radius).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("pierwsze narzędzie powstaje z tego, co leży na ziemi", async ({ page }, info) => {
  const errors = collectErrors(page), walker = createWalker(field, items), log = page.locator("#log"), action = page.locator("#action"), panel = page.locator("#panel");
  const spot = (o: { x: number; z: number }) => ({ x: o.x, z: o.z + 1.4 });
  const plant = items.find((o) => o.kind === "fiberPlant" && walker.nearest(spot(o))?.id === o.id)!, tree = items.find((o) => o.kind === "tree" && walker.nearest({ x: o.x, z: o.z + 1.9 })?.id === o.id)!;
  await resume(page, { position: spot(plant), inventory: [{ id: "stick", quantity: 3 }, { id: "stone", quantity: 2 }] });
  await expect(action).toContainText("Włóknista trawa");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/trawa-${info.project.name}.png` });
  await book(page);
  // Zamiast nazwy półproduktu gra mówi, co nazbierać.
  await expect(panel).toContainText("Nazbieraj: 🌾 włókno 3.");
  await page.getByRole("button", { name: "Zamknij" }).click();
  await action.click();
  await expect(log).toContainText("Włókno +", { timeout: 45_000 });
  await book(page);
  await expect(panel).toContainText("Brakujące zrobi się samo: 🔻 kamienne ostrze 1, 🪀 sznurek 1.");
  await page.screenshot({ path: `test-results/noz-${info.project.name}.png` });
  await page.getByRole("button", { name: "Zrób: Nóż" }).click();
  await expect(log).toContainText("Gotowe: Nóż", { timeout: 45_000 });
  // Bez siekiery w ręce przycisk nie widzi drzewa, żeby nie przeszkadzało w walce.
  await resume(page, { position: { x: tree.x, z: tree.z + 1.9 }, inventory: [{ id: "wood", quantity: 6 }, { id: "fiber", quantity: 7 }] });
  await page.waitForTimeout(1000);
  await expect(action).not.toContainText(/Rąb|siekiera/);
  await resume(page, { position: { x: tree.x, z: tree.z + 1.9 }, hand: "axe", inventory: [{ id: "wood", quantity: 6 }, { id: "fiber", quantity: 7 }, { id: "axe", quantity: 1, wear: 55 }] });
  await book(page);
  await page.getByRole("button", { name: "Materiały" }).click();
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: `test-results/materialy-${info.project.name}.png` });
  // Sześć razy po 8 punktów zużywa siekierę do końca, ale deski i tak powstają.
  await page.getByRole("button", { name: "Zrób 6 razy: Deska" }).click();
  await expect(log).toContainText("Deska × 12", { timeout: 60_000 });
  await expect(log).toContainText("Zużyte do końca: siekiera");
  await carries(page, "plank", 12);
  expect(errors).toEqual([]);
});

test("pień nosi się w obu rękach i rąbie na patyki, a kamienie z głazu leżą osobno", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), action = page.locator("#action"), walker = createWalker(field, items);
  await resume(page, { inventory: [{ id: "axe", quantity: 1 }], dropped: [{ itemId: "trunk", site: null, x: beach.x + 0.8, y: field.heightAt(beach.x + 0.8, beach.z), z: beach.z, quantity: 1, turn: 0.4 }] });
  await expect(action).toContainText("Podnieś");
  await expect(action).toContainText("Pień");
  await action.click();
  await expect(body).toHaveAttribute("data-carrying", "trunk");
  await expect(action).toContainText("Połóż");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/pien-${info.project.name}.png` });
  await action.click();
  await expect(body).toHaveAttribute("data-carrying", "");
  await expect(body).toHaveAttribute("data-laid", /trunk:1/);
  const split = page.locator("#split");
  expect((await split.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await split.click();
  await page.getByRole("button", { name: "Zrób: Patyki z pnia" }).click();
  await carries(page, "stick", 8, 45_000);
  await expect(body).toHaveAttribute("data-laid", "");

  const rock = items.find((o) => o.kind === "boulder" && walker.nearest({ x: o.x, z: o.z + o.radius + 0.9 })?.id === o.id)!;
  await resume(page, { position: { x: rock.x, z: rock.z + rock.radius + 0.9 }, inventory: [{ id: "pickaxe", quantity: 1 }] });
  await action.click();
  await expect.poll(() => body.getAttribute("data-laid"), { timeout: 60_000 }).toMatch(/^(stone:1 ?){8,}$/);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `test-results/glaz-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("rzucony kamień strąca dojrzały kokos", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), walker = createWalker(field, items);
  // Dzień i palma, na której wisi brązowy kokos, a wokół jest wolne miejsce.
  const found = Array.from({ length: 12 }, (_, i) => i + 2).flatMap((day) => hangingOn(field, 0, items, day).filter(({ ripe }) => ripe).flatMap(({ palm }) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ day, palm, at: { x: crownOf(palm).x + Math.sin(k * 0.785) * 5, z: crownOf(palm).z + Math.cos(k * 0.785) * 5 } }))))
    .find(({ at }) => walker.clearSpot(at, { x: 0, z: -1 }, 1.5) && !walker.nearest(at) && field.heightAt(at.x, at.z) > 0.8)!;
  await resume(page, { day: found.day, stormDay: 60, minute: 11 * 60, position: found.at, hand: "stone", inventory: [{ id: "stone", quantity: 9 }] });
  await page.locator("#aim").click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/kokosy-${info.project.name}.png` });
  await expect(page.locator("#notice")).toContainText("kokos");
  await expect(async () => {
    await release(page);
    await expect(body).toHaveAttribute("data-laid", /coconut:1/, { timeout: 4000 });
  }).toPass({ timeout: 70_000, intervals: [100] });
  await page.screenshot({ path: `test-results/kokos-spadl-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("bambus ścina się nożem", async ({ page }, info) => {
  const walker = createWalker(field, items), spot = (o: { x: number; z: number }) => ({ x: o.x, z: o.z + 2 }), clump = items.find((o) => o.kind === "bambooClump" && walker.nearest(spot(o))?.id === o.id)!;
  const action = page.locator("#action"), log = page.locator("#log");
  await resume(page, { position: spot(clump), inventory: [] });
  await expect(action).toContainText("potrzebny nóż");
  await action.click();
  await expect(log).toContainText("Potrzebny jest nóż");
  await page.screenshot({ path: `test-results/bambus-${info.project.name}.png` });
  await resume(page, { position: spot(clump), inventory: [{ id: "knife", quantity: 1 }] });
  await action.click();
  await carries(page, "bamboo", undefined, 45_000);
});

test("przy krośnie i stole krawieckim powstaje płótno żaglowe", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), log = page.locator("#log");
  const inventory: GameState["inventory"] = [{ id: "plank", quantity: 12 }, { id: "stick", quantity: 4 }, { id: "rope", quantity: 4 }, { id: "bamboo", quantity: 6 }, { id: "fiber", quantity: 20 }, { id: "twine", quantity: 2 }, { id: "needle", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "hammer", quantity: 1 }];
  await resume(page, { position: slipway, inventory, buildings: [{ id: "tailor", zone: 0, x: slipway.x, z: slipway.z + 2, turn: 0 }] });
  const open = async (group: string) => { if (!(await panel.isVisible())) await book(page); await page.getByRole("button", { name: group }).click(); };
  // Bez krosna obok gra mówi, gdzie zrobić płótno.
  await open("Materiały");
  await expect(panel).toContainText("Najpierw zrób: ⬜ płótno 3 (🧶 krosno).");
  await open("Warsztaty");
  await page.locator('#panel [data-key="loom"]').click();
  await stepUntilFree(page);
  await page.locator("#action").click();
  await expect(log).toContainText("Gotowe: Krosno", { timeout: 45_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `test-results/krosno-${info.project.name}.png` });
  await open("Materiały");
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  // Szyje się w oknie stołu krawieckiego, a księga tylko tam prowadzi.
  await page.locator('#panel [data-key="at-sailcloth"]').scrollIntoViewIfNeeded();
  await expect(page.locator('#panel [data-key="at-sailcloth"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("deszczówka ze zbieracza i gulasz w kuchni", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action");
  const inventory: GameState["inventory"] = [{ id: "fish", quantity: 1 }, { id: "coconut", quantity: 1 }, { id: "bucket", quantity: 1 }, { id: "knife", quantity: 1 }, { id: "pot", quantity: 1 }];
  await resume(page, { position: slipway, inventory, buildings: [{ id: "collector", zone: 0, x: slipway.x + 2, z: slipway.z, turn: 0, water: 3 }, { id: "kitchen", zone: 0, x: slipway.x - 2, z: slipway.z, turn: 0 }] });
  await expect(action).toContainText("Nabierz");
  await expect(action).toContainText("Deszczówka 3/6");
  await action.click();
  await carries(page, "water", 3, 20_000);
  // Pusty zbieracz nie zasłania innych czynności.
  await expect(action).toContainText("Użyj");
  await action.click();
  // Garnek z plecaka na ogień, składniki do garnka i czekanie przy otwartym oknie.
  await page.locator('#panel [data-key="pot-slot"]').click();
  await page.locator('#panel [data-key="pot-all-stew"]').click();
  await expect(page.locator("#panel")).toContainText("Wyjdzie: ");
  await page.screenshot({ path: `test-results/kuchnia-${info.project.name}.png` });
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.locator('#panel [data-key="pot-go"]').click();
  await expect(page.locator("#panel .simmer")).toBeVisible();
  await page.screenshot({ path: `test-results/kuchnia-gotuje-${info.project.name}.png` });
  await page.locator('#panel [data-key="pot-serve"]').click({ timeout: 90_000 });
  await carries(page, "stew", 2, 45_000);
  expect(errors).toEqual([]);
});

test("beczka: pełne wiadro w ręce się wlewa, a puste napełnia", async ({ page }, info) => {
  const errors = collectErrors(page);
  await resume(page, { position: slipway, hand: "bucket", inventory: [{ id: "bucket", quantity: 2 }, { id: "water", quantity: 10 }, { id: "thread", quantity: 2 }, { id: "twine", quantity: 2 }, { id: "rope", quantity: 2 }, { id: "vine", quantity: 2 }, { id: "sinew", quantity: 1 }],
    stores: [{ kind: "woodBarrel", items: [{ id: "water", quantity: 5 }], zone: 0, x: slipway.x + 1.2, z: slipway.z, turn: 0 }] });
  await page.locator("#bag-open").click();
  await page.locator('#panel [data-key="mode-move"]').click();
  await page.screenshot({ path: `test-results/beczka-${info.project.name}.png` });
  const pour = page.locator('#panel [data-key="pour-held"]'), fill = page.locator('#panel [data-key="fill-held"]');
  await pour.click();
  await expect(page.locator("#panel")).toContainText("Drewniana beczka 10/20");
  await pour.click();
  await expect(page.locator("#panel")).toContainText("Drewniana beczka 15/20");
  await expect(pour).toHaveCount(0);
  await fill.click();
  await expect(page.locator("#panel")).toContainText("Drewniana beczka 10/20");
  await page.locator("#panel-close").click();
  // To samo głównym przyciskiem, bez otwierania okna.
  const action = page.locator("#action");
  await expect(action).toContainText("Wlej");
  await page.screenshot({ path: `test-results/beczka-przycisk-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Napełnij");
  expect(errors).toEqual([]);
});

test("celowanie: żaden napis nie zasłania celownika", async ({ page }, info) => {
  await page.goto("/?heks=1&x=95&z=128&kat=0&godzina=10&spokoj&mam=bambooSpear");
  await page.locator("#aim").click();
  const notice = page.locator("#notice");
  await expect(notice).toContainText("mierz tym samym palcem");
  await page.screenshot({ path: `test-results/celownik-${info.project.name}.png` });
  const [text, sight] = await Promise.all([page.locator("#messages").boundingBox(), page.locator("#sight").boundingBox()]);
  expect(Math.abs(text!.y + (text!.y > sight!.y ? 0 : text!.height) - sight!.y)).toBeGreaterThan(40);
  await expect(notice).toHaveText("", { timeout: 20_000 });
});

test("grządka: sadzenie, podlewanie i zbiory", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action");
  const beds: GameState["buildings"] = [{ id: "bed", zone: 0, x: slipway.x + 1.6, z: slipway.z, turn: 0 }];
  await resume(page, { position: slipway, inventory: [{ id: "corn", quantity: 1 }, { id: "sweetPotato", quantity: 1 }, { id: "bucket", quantity: 1 }, { id: "water", quantity: 1 }], hand: "bucket", buildings: beds });
  // Dwie różne sadzonki, więc wybiera się w ekwipunku.
  await expect(action).toContainText("Posadź");
  await action.click();
  await page.locator('#panel [data-key="plant-corn"]').click();
  await expect(action).toContainText("Podlej", { timeout: 20_000 });
  await action.click();
  await carries(page, "water", 0, 20_000);
  await expect(page.locator("body")).toContainText("Kukurydza: podlane, zbiory za 4 dni");
  await page.screenshot({ path: `test-results/grzadka-${info.project.name}.png` });
  await resume(page, { position: slipway, inventory: [{ id: "stick", quantity: 1 }], buildings: [{ ...beds[0]!, crop: { kind: "corn", grown: 4, watered: false } }, { id: "well", zone: 0, x: slipway.x - 5, z: slipway.z, turn: 0, water: 4 }] });
  await expect(action).toContainText("Zbierz");
  await action.click();
  await carries(page, "corn", 4, 20_000);
  expect(errors).toEqual([]);
});

test("piec: główny przycisk otwiera okno, piec trzeba rozpalić, a glinę się do niego wkłada", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), action = page.locator("#action"), key = (name: string) => page.locator(`#panel [data-key="${name}"]`), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { position: slipway, mastered: [], inventory: [{ id: "clay", quantity: 9 }, { id: "stick", quantity: 6 }, { id: "leaf", quantity: 2 }], buildings: [{ id: "kiln", zone: 0, x: slipway.x, z: slipway.z + 2, turn: Math.PI, cold: true, fuel: 0 }] });
  await expect(action).toContainText("trzeba rozpalić");
  await shot("piec-zimny");
  await action.click();
  await expect(panel).toContainText("Ognia nie ma");
  // Rzeczy przeciąga się z plecaka, który jest pod piecem. Dotknięcie też działa.
  const pull = async (from: string, to: string) => {
    const [a, b] = [(await key(from).boundingBox())!, (await page.locator(to).first().boundingBox())!];
    if (info.project.name === "telefon") {
      // Prawdziwy palec: przeglądarka mogłaby wziąć taki ruch za przewijanie okna.
      const finger = await page.context().newCDPSession(page), touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x: a.x + a.width / 2 + (b.x + b.width / 2 - a.x - a.width / 2) * at, y: a.y + a.height / 2 + (b.y + b.height / 2 - a.y - a.height / 2) * at }] });
      await touch("touchStart", 0);
      for (let i = 1; i <= 8; i++) await touch("touchMove", i / 8);
      await touch("touchEnd");
      return;
    }
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
    await page.mouse.up();
  };
  await pull("pack-stick", '#panel [data-key="fire-slot"]');
  await key("log-stick-2").click();
  await expect(key("pack-stick")).toContainText("4");
  await shot("piec-okno");
  await key("station-light").click();
  await expect(panel).toContainText("Pali się.", { timeout: 45_000 });
  await pull("pack-clay", '#panel [data-drop="work"]');
  // Lista pokazuje już tylko to, co powstaje z gliny.
  await expect(key("station-metal")).toHaveCount(0);
  await shot("piec-lista");
  await key("station-brick").click();
  await expect(key("station-go")).toBeDisabled();
  await shot("piec-glina");
  await pull("pack-stick", '#panel [data-drop="work"]');
  await expect(panel).toContainText("Wszystko jest na miejscu.");
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await key("station-go").click();
  await carries(page, "brick", undefined, 45_000);
  // Po robocie okno pieca wraca, a znana rzecz robi się jednym dotknięciem.
  await expect(key("station-brick")).toHaveText("Wypal", { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("metalowa siekiera z kuźni", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  const inventory: GameState["inventory"] = [{ id: "scrap", quantity: 4 }, { id: "stick", quantity: 1 }, { id: "hammer", quantity: 1 }, { id: "pliers", quantity: 1 }];
  await resume(page, { position: slipway, inventory, buildings: [{ id: "forge", zone: 0, x: slipway.x, z: slipway.z + 2.1, turn: Math.PI }, { id: "kiln", zone: 0, x: slipway.x - 4, z: slipway.z, turn: 0 }] });
  // Kuźnia ma własne okno, które otwiera główny przycisk.
  await expect(page.locator("#action")).toContainText("Użyj");
  await page.locator("#action").click();
  await expect(panel).toContainText("Pali się.");
  // Złom przetapia się po drodze, bo piec stoi obok.
  await expect(panel).toContainText("Brakujące zrobi się samo: ⬛ metal");
  await page.getByRole("button", { name: "Wykuj: Metalowa siekiera" }).click();
  // Kucie słychać: młot bije w kowadło.
  await expect(page.locator("body")).toHaveAttribute("data-sounds", /anvil/, { timeout: 30_000 });
  await carries(page, "axe", undefined, 45_000);
  if (!(await panel.isVisible())) await page.locator("#bag-open").click();
  await page.locator("#tab-bag").click();
  await page.locator("[data-key=palm-right]").click();
  await expect(panel).toContainText("Metalowa siekiera · stan 300, mocne ostrze");
  await page.screenshot({ path: `test-results/kuznia-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("menu: zapis, wczytanie i powrót do gry", async ({ page }, info) => {
  const errors = collectErrors(page), menu = page.locator("#menu"), key = (name: string) => page.locator(`#menu [data-key="${name}"]`), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { day: 9, look: "curly" });
  await page.goto("./?debug&menu");
  await expect(menu).toBeVisible({ timeout: 45_000 });
  await expect(key("continue")).toContainText("Dzień 9");
  const stopped = await clock(page);
  await shot("menu-start");
  for (const { height, width } of await page.locator("#menu .entry").evaluateAll((all) => all.map((b) => b.getBoundingClientRect()))) expect(Math.min(height, width)).toBeGreaterThanOrEqual(44);
  // Pod menu czas stoi.
  await page.waitForTimeout(3000);
  expect(await clock(page)).toBe(stopped);
  await key("save").click();
  await key("slot-1").click();
  await expect(menu).toContainText("Zapisane w miejscu 2");
  await shot("menu-zapis");
  await key("back").click();
  await key("continue").click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#bag-open")).toBeVisible();
  // Przycisk na ekranie i wyjście do ekranu startowego. Gra czeka tam dalej.
  expect((await page.locator("#to-menu").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await shot("menu-przycisk");
  await page.locator("#to-menu").click();
  await key("quit").click();
  await expect(menu).toHaveClass(/first/, { timeout: 45_000 });
  await key("continue").click();
  await expect(page.locator("#date")).toContainText("Dzień 9", { timeout: 45_000 });
  // Nowa gra nie rusza zapisu, więc da się do niego wrócić.
  await page.locator("#bag-open").click();
  await page.getByRole("button", { name: "Menu: zapisz" }).click();
  await key("new").click();
  await key("new").click();
  await key("mode-easy").click();
  await expect(page.locator("#date")).toContainText("Dzień 1", { timeout: 45_000 });
  await page.goto("./?debug&menu");
  await key("load").click({ timeout: 45_000 });
  await key("slot-1").click();
  await key("slot-1").click();
  await expect(page.locator("#date")).toContainText("Dzień 9", { timeout: 45_000 });
  await expect(menu).toBeHidden();
  expect(errors).toEqual([]);
});

test("intro: za pierwszym razem film z podpisami, potem menu", async ({ page }, info) => {
  const errors = collectErrors(page), menu = page.locator("#menu"), start = page.locator('#menu [data-key="new"]');
  await page.goto("./");
  await expect(menu).toHaveClass(/film/, { timeout: 45_000 });
  await expect(page.locator("#film-line")).toHaveText(/statki giną/, { timeout: 20_000 });
  await expect(start).toBeHidden();
  await page.screenshot({ path: `test-results/intro-${info.project.name}.png` });
  expect((await page.locator("#film-skip").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.locator("#film-skip").click();
  await expect(start).toBeVisible();
  await expect(menu.getByRole("link", { name: "Kasia Edition" })).toHaveAttribute("href", "https://mrfischoeder.github.io/Wyspa_rozbitkow_mobile/");
  await page.screenshot({ path: `test-results/intro-menu-${info.project.name}.png` });
  // Drugi raz film jest już tylko tłem.
  await page.reload();
  await expect(start).toBeVisible({ timeout: 45_000 });
  await expect(menu).not.toHaveClass(/film/);
  await page.locator('#menu [data-key="film"]').click();
  await expect(menu).toHaveClass(/film/);
  expect(errors).toEqual([]);
});

test("nowa gra pyta o tryb i postać, a rozbitek budzi się na plaży", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), kept = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).state as GameState, SAVE_KEY);
  await page.goto("./");
  await page.locator("#film-skip").click({ timeout: 45_000 });
  await page.locator('#menu [data-key="new"]').click();
  await expect(page.locator("#menu .entry")).toHaveCount(4);
  await expect(page.locator('#menu [data-key="mode-real"]')).toContainText("Śmierć kasuje ten świat");
  for (const height of await page.locator("#menu .entry").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/tryby-${info.project.name}.png` });
  await page.locator('#menu [data-key="mode-easy"]').click();
  await expect(page.getByRole("heading", { name: "Kim jesteś?" })).toBeVisible({ timeout: 45_000 });
  await expect(page.locator("#looks button")).toHaveCount(4);
  for (const { height, width } of await page.locator("#looks button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect()))) expect(Math.min(height, width)).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#looks > div").evaluate((one) => one.getBoundingClientRect().height)).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.screenshot({ path: `test-results/postacie-${info.project.name}.png` });
  await page.getByRole("button", { name: "Podróżniczka" }).click();
  await expect(body).toHaveClass(/waking/);
  await expect(page.locator("#thoughts")).toContainText("gdzie ja jestem", { timeout: 30_000 });
  await expect(page.locator("#thoughts")).toContainText("Statek się rozbił", { timeout: 30_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/mysli-${info.project.name}.png` });
  await expect(page.locator("#thoughts")).toContainText("radio na statku", { timeout: 30_000 });
  await expect(page.locator("#thoughts")).toBeHidden({ timeout: 30_000 });
  await expect(body).not.toHaveClass(/waking/, { timeout: 30_000 });
  await expect(page.locator("#bag-open")).toBeVisible();
  await expect(page.locator("#eyes")).toBeHidden({ timeout: 30_000 });
  expect(await kept()).toMatchObject({ heirs: 0, mode: "easy", look: "curly" });
  // Pierwszy cel widać krótko, a przycisk prowadzi do dziennika, w którym cele zostają.
  await expect(page.locator("#notice")).toContainText("Zrób nóż", { timeout: 60_000 });
  await page.screenshot({ path: `test-results/cel-${info.project.name}.png` });
  await page.locator("#to-goals").click();
  await expect(page.locator("#panel-body")).toContainText("Teraz: zrób nóż.");
  await expect(page.locator("#panel-body")).toContainText("Wezwij pomoc przez radio.");
  await page.screenshot({ path: `test-results/cele-${info.project.name}.png` });
  await page.locator("#panel-close").click();
  await expect(page.locator("#to-goals")).toBeHidden();
  await expect(page.locator("#notice")).not.toContainText("nóż");
  // Po odświeżeniu nikt już o nic nie pyta.
  await page.reload();
  await expect(page.locator("#log")).toContainText("Wracasz do gry", { timeout: 45_000 });
  await expect(page.locator("#rules")).toBeHidden();
  await expect(page.locator("#looks")).toBeHidden();
  expect(errors).toEqual([]);
});

test("przy wolnym łączu widać od razu wybraną postać, bez kapitana i prostej figurki", async ({ page }) => {
  let open = () => {};
  const gate = new Promise<void>((done) => { open = done; }), body = page.locator("body"), fade = page.locator("#fade");
  await page.route(/rozbit(ek|ka)[^/]*\.glb/, async (route) => { await gate; await route.continue(); });
  await page.goto("./");
  await page.locator("#film-skip").click({ timeout: 45_000 });
  await page.locator('#menu [data-key="new"]').click();
  await page.locator('#menu [data-key="mode-easy"]').click();
  await expect(page.getByRole("heading", { name: "Kim jesteś?" })).toBeVisible({ timeout: 45_000 });
  // Zanim ktoś wybierze, na plaży nikt nie leży.
  await expect(body).not.toHaveAttribute("data-body");
  await page.getByRole("button", { name: "Kapitan" }).click();
  await expect(fade).toHaveClass("on");
  open();
  await expect(body).toHaveAttribute("data-body", "ready", { timeout: 45_000 });
  await expect(fade).not.toHaveClass("on");
});

test("tryb realistyczny: bez podpowiedzi, a śmierć prowadzi do nowego świata", async ({ page }, info) => {
  const errors = collectErrors(page), end = page.locator("#end");
  await resume(page, { mode: "real", look: "bearded", day: 4, inventory: [{ id: "airTank", quantity: 1 }] });
  await page.locator("#bag-open").click();
  await page.locator('#panel [data-key="pick-airTank"]').click();
  await expect(page.locator(".picked")).toContainText("Butla tlenowa");
  await expect(page.locator(".picked")).not.toContainText(/\d+ (s|sekund)/);
  await expect(page.locator(".picked").getByRole("button", { name: "Wyrzuć" })).toHaveCount(1);
  await page.screenshot({ path: `test-results/realistyczny-${info.project.name}.png` });
  // Dalej zwykłym wejściem przez menu, bo adres testowy nie pyta o postać ani o tryb.
  const dying = await page.evaluate((key) => { const kept = JSON.parse(localStorage.getItem(key)!); Object.assign(kept.state, { health: 0.3, hunger: 0, thirst: 0 }); return JSON.stringify(kept); }, SAVE_KEY);
  await page.goto("poradnik/");
  await page.evaluate(([key, kept]) => localStorage.setItem(key!, kept!), [SAVE_KEY, dying]);
  await page.goto("./");
  await page.locator("#film-skip").click({ timeout: 45_000 });
  await page.locator('#menu [data-key="continue"]').click();
  await expect(end).toBeVisible({ timeout: 60_000 });
  await expect(end).not.toContainText("kolejną osobę");
  await page.getByRole("button", { name: "Zacznij w nowym świecie" }).click();
  await expect(page.getByRole("heading", { name: "Kim jesteś?" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Kapitan" }).click();
  await expect(page.getByRole("heading", { name: "Tryb gry" })).toBeVisible({ timeout: 45_000 });
  await page.screenshot({ path: `test-results/zasada-${info.project.name}.png` });
  await page.locator("#rules-real").click();
  await expect(page.locator("body")).toHaveClass(/waking/);
  expect(errors).toEqual([]);
});

test("po śmierci budzi się kolejny rozbitek i znajduje rzeczy poprzedniego", async ({ page }, info) => {
  const errors = collectErrors(page), end = page.locator("#end");
  await resume(page, { heirs: 0, day: 4, health: 0.3, hunger: 0, thirst: 0, inventory: [{ id: "axe", quantity: 1 }], buildings: [{ id: "campfire", zone: 0, x: beach.x + 3, z: beach.z, turn: 0 }] });
  await expect(end).toContainText("kolejną osobę", { timeout: 60_000 });
  await expect(end).toContainText("Twoje rzeczy czekają tam, gdzie leżysz");
  await page.screenshot({ path: `test-results/smierc-${info.project.name}.png` });
  await page.getByRole("button", { name: "Obudź się jako kolejny rozbitek" }).click();
  await expect(end).toBeHidden({ timeout: 45_000 });
  await expect(page.locator("#date")).toContainText("Dzień 5", { timeout: 45_000 });
  const state = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).state as GameState, SAVE_KEY);
  expect(state.heirs).toBe(1);
  expect(state.buildings).toHaveLength(1);
  expect(state.stores.map(({ kind, items }) => [kind, items[0]?.id])).toEqual([["bundle", "axe"]]);
  expect(errors).toEqual([]);
});

/** Miejsce na samym brzegu, z płytką wodą w zasięgu klatki. */
const waterside = (() => {
  const walker = createWalker(field, items);
  for (let x = slipway.x + 40; x > slipway.x - 20; x--) for (let z = -60; z < 60; z += 3) {
    const y = field.heightAt(x, z);
    if (y > 0.3 && y < 0.55 && !walker.nearest({ x, z }) && walker.arrival({ x, z }).x === x && wetSpot(field, { x, z }, { x: 0, z: 1 }, TRAPPING.depth, 0.4, [])) return { x, z };
  }
  throw new Error("Brak płytkiej wody");
})();

test("pułapki: klatka staje w wodzie, a ze wnyków zabiera się zdobycz", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action");
  await resume(page, { position: waterside, inventory: [{ id: "bamboo", quantity: 4 }, { id: "twine", quantity: 3 }, { id: "knife", quantity: 1 }, { id: "berries", quantity: 1 }, { id: "fish", quantity: 1 }],
    buildings: [{ id: "snare", zone: 0, x: waterside.x + 1.6, z: waterside.z, turn: 0, trap: { left: 2, prey: "monitor", since: 1 } }] });
  await expect(action).toContainText("Waran");
  await action.click();
  await carries(page, "rawHide", 1, 20_000);
  await expect(action).toContainText("Zanęć");
  await action.click();
  await carries(page, "berries", 0, 20_000);
  await book(page);
  await page.locator("[data-key=group-traps]").click();
  await page.locator("[data-key=cage]").click();
  await stepUntilFree(page);
  await page.locator("#action").click();
  await carries(page, "bamboo", 0, 45_000);
  await expect(page.locator("body")).toContainText("Klatka na homary");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `test-results/klatka-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("pomost: idąc na krawędź, schodzi się do wody", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body");
  await open(page, "&pomost=7&godzina=12&spokoj");
  await expect(body).toHaveAttribute("data-pier", "true");
  // Zrzuca dopiero dłuższe parcie na krawędź, a nie samo zahaczenie o nią.
  await page.keyboard.down("KeyD");
  await expect(body).toHaveAttribute("data-pier", "false", { timeout: 40_000 });
  await page.keyboard.up("KeyD");
  await page.screenshot({ path: `test-results/pomost-woda-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
test("beczka: przelewanie paliwa i picie wody", async ({ page }) => {
  const near = (dx: number) => ({ zone: 0, x: slipway.x + dx, z: slipway.z + 1.4, turn: 0 });
  await resume(page, { position: slipway, thirst: 30, inventory: [{ id: "fuel", quantity: 2 }], stores: [{ kind: "metalBarrel", items: [], ...near(0) }, { kind: "woodBarrel", items: [{ id: "water", quantity: 9 }], ...near(1.6) }] });
  await page.getByRole("button", { name: /Plecak/ }).first().click();
  await page.locator("[data-key=mode-move]").click();
  await page.locator("[data-key=box-store0]").click();
  await page.locator("[data-key=in-fuel-0]").click();
  await expect(page.locator("[data-key=box-store0]")).toContainText("2/12");
  await carries(page, "canister", 2);
  await page.locator("[data-key=box-store1]").click();
  await page.locator("[data-key=sip]").click();
  await expect(page.locator("[data-key=box-store1]")).toContainText("8/20");
});

test("rafineria robi paliwo z ropy", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  await resume(page, { position: slipway, inventory: [{ id: "crude", quantity: 3 }, { id: "charcoal", quantity: 1 }, { id: "canister", quantity: 2 }], buildings: [{ id: "refinery", zone: 0, x: slipway.x + 0.2, z: slipway.z + 2.3, turn: 3.4 }] });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/rafineria-${info.project.name}.png` });
  await page.locator("#action").click();
  await page.getByRole("button", { name: "Przerób: Kanister paliwa" }).click();
  await carries(page, "fuel", undefined, 45_000);
  if (!(await panel.isVisible())) await page.locator("#bag-open").click();
  await page.locator("#tab-bag").click();
  await expect(panel).toContainText("Kanister paliwa");
  expect(errors).toEqual([]);
});

test("kadłub łodzi i silnik z paliwem", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), { plan: small } = raftTemplates.small;
  const plan = toggleTop(small.deck.reduce((made, cell) => setDeck(made, cell, true, "shell"), small), small.deck.at(-1)!, "engine");
  const raft = { zone: 0, x: slipway.x, z: slipway.z, turn: 0, ...finished(plan), fuel: 0 };
  const back = toLand(4);
  await resume(page, { position: slipway, buildings: [desk(slipway, back.x, back.z)], inventory: [{ id: "fuel", quantity: 2 }, { id: "axe", quantity: 1 }, { id: "hammer", quantity: 1 }], boats: [raft] });
  await design(page);
  await page.getByRole("button", { name: "Przebuduj" }).click();
  await expect(page.locator("#plan-board .shell")).toHaveCount(4);
  await page.screenshot({ path: `test-results/kadlub-plan-${info.project.name}.png` });
  await page.locator("#plan-close").click();
  if (await panel.isVisible()) await page.locator("#panel-close").click();
  await page.locator("#boat-open").click();
  await expect(panel).toContainText("Bak jest pusty");
  await setSail(page, undefined, page.getByRole("button", { name: "Wypłyń" }));
  await expect(page.locator("#notice")).toContainText("⛽", { timeout: 45_000 });
  await page.screenshot({ path: `test-results/kadlub-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

/** Punkt o tyle metrów od miejsca na tratwę w głąb lądu. */
const toLand = (away: number) => { const angle = seaward(ocean, slipway) + Math.PI; return { x: Math.sin(angle) * away, z: Math.cos(angle) * away }; };
test("segment masztu: przywiązanie do tratwy, rejs i odwiązanie", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), action = page.locator("#action"), panel = page.locator("#panel"), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  const near = toLand(4.5), me = toLand(6.5), turn = seaward(ocean, slipway);
  const steel = { kind: "girder" as const, zone: 0, x: slipway.x + near.x, z: slipway.z + near.z, turn, items: [] };
  await resume(page, { position: { x: slipway.x + me.x, z: slipway.z + me.z }, inventory: [{ id: "rope", quantity: 2 }], boats: [raftOf("small", { ...slipway, turn })], stores: [steel] });
  await expect(action).toContainText("Przywiąż", { timeout: 45_000 });
  await shot("segment");
  await action.click();
  await expect(page.locator("#log")).toContainText("Segment przywiązany", { timeout: 45_000 });
  await page.waitForTimeout(600);
  await shot("segment-przy-tratwie");
  await page.locator("#boat-open").click();
  await expect(panel).toContainText("Ciągnie segmenty masztu: 1");
  await page.getByRole("button", { name: "Odwiąż" }).click();
  await expect(page.locator("#log")).toContainText("Segment odwiązany", { timeout: 45_000 });
  // Na morzu segment płynie za rufą.
  await resume(page, { sailing: 0, position: launchPoint(ocean, slipway), boats: [raftOf("small", { tow: 1 })] });
  await expect(body).toHaveAttribute("data-sailing", "0", { timeout: 45_000 });
  await page.waitForTimeout(1200);
  await shot("holowanie");
  expect(errors).toEqual([]);
});
test("radiostacja, maszt i prąd wzywają ratunek", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), near = (id: BuildingId, x: number, z: number) => ({ id, zone: 0, x: slipway.x + x, z: slipway.z + z, turn: 0 });
  const { x, z } = toLand(6);
  await resume(page, { position: slipway, minute: 700, buildings: [near("radio", x * 0.42, z * 0.42), near("tower", x + 4, z), { ...near("solar", x - 3, z), power: 90 }] });
  await expect(page.locator("#action")).toContainText("Możesz wezwać pomoc");
  await page.locator("#action").click();
  await expect(panel.locator(".need.ok")).toHaveCount(4);
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: `test-results/ratunek-panel-${info.project.name}.png` });
  await page.getByRole("button", { name: "Wezwij pomoc" }).click();
  await page.getByRole("button", { name: "To zakończy grę" }).click();
  await expect(page.locator("body")).toHaveClass(/cinematic/, { timeout: 60_000 });
  await page.waitForTimeout(5500);
  await page.screenshot({ path: `test-results/ratunek-${info.project.name}.png` });
  await expect(page.locator("#end-title")).toHaveText("Ratunek! Wracasz do domu", { timeout: 60_000 });
  await expect(page.locator("#end-text")).toContainText("Helikopter");
  await page.screenshot({ path: `test-results/ratunek-koniec-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("panel, lampa w nocy i radio z wieży", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), near = (id: BuildingId, x: number, z: number) => ({ id, zone: 0, x: slipway.x + x, z: slipway.z + z, turn: 0 });
  const { x, z } = toLand(6);
  await resume(page, { position: slipway, minute: 1290, inventory: [{ id: "map", quantity: 1 }], buildings: [near("radio", x * 0.42, z * 0.42), near("tower", x + 4, z), near("lamp", x * -0.2 + 3, z * 0.3), { ...near("solar", x - 3, z), power: 70 }] });
  await page.locator("#action").click();
  await page.getByRole("button", { name: "Posłuchaj pogody" }).click();
  await expect(page.locator("#log")).toContainText("Jutro:", { timeout: 45_000 });
  await expect(page.locator("#action")).toContainText("Jutro");
  await page.screenshot({ path: `test-results/radio-${info.project.name}.png` });
  await page.locator("#sleep").click();
  await expect(page.locator("#bed-text")).toContainText("Lampa odstrasza zwierzęta");
  await page.locator("#bed-close").click();
  await page.locator("#map-open").click();
  await page.locator("[data-key=sea-map]").click();
  await expect(panel.locator(".marks text")).not.toHaveCount(0);
  await panel.locator(".chart").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/mapa-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("dzik goni gracza, a szkielet pada od ciosów", async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page, "&heks=0&x=0&z=0&kat=0&godzina=11&stwor=wildBoar&dalej=6&obok=-20");
  await expect(page.locator("body")).toHaveAttribute("data-beasts", /wildBoar:(alert|chase|lunge|retreat)/, { timeout: 45_000 });
  await expect(page.locator("#action-verb")).toHaveText("Uderz", { timeout: 30_000 });
  await page.screenshot({ path: `test-results/dzik-${info.project.name}.png` });
  await expect.poll(async () => Number((await page.locator("#health").textContent())!.replace(/\D/g, "")), { timeout: 60_000 }).toBeLessThan(100);

  await open(page, "&miejsce=4&stwor=skeleton&dalej=4&obok=-15&mam=spear&spokoj");
  // Szkielet stoi tyłem, więc najpierw musi usłyszeć kroki.
  await rouse(page);
  await page.screenshot({ path: `test-results/szkielet-${info.project.name}.png` });
  await expect(async () => {
    // Gdy szkielet odskoczy, ten sam przycisk mógłby wyprowadzić gracza na zewnątrz.
    if (/Uderz|Mocny|Zaskocz/.test((await page.locator("#action-verb").textContent())!) && (await page.locator("#action").isVisible())) await page.locator("#action").click({ timeout: 1000 });
    expect(await page.locator("body").getAttribute("data-beasts")).toMatch(/skeleton:dead/);
  }).toPass({ timeout: 90_000, intervals: [100] });
  expect(errors).toEqual([]);
});

/** Naciąga i wypuszcza strzał dużym przyciskiem. */
const release = async (page: Page) => {
  const action = page.locator("#action");
  // Na wolnym komputerze przycisk pokazuje się dopiero po chwili.
  await expect(action).toBeVisible({ timeout: 20_000 });
  const { x, y, width, height } = (await action.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
};
test("celowanie: łuk trafia dzika, a rzucona włócznia leży na ziemi", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), aim = page.locator("#aim");
  /** Naciąga i puszcza, aż coś poleci. */
  await open(page, "&heks=1&x=95&z=128&kat=0&godzina=11&stwor=wildBoar&dalej=7&spokoj&mam=bow,torch");
  await expect(aim).toBeVisible();
  expect((await aim.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await aim.click();
  await expect(aim).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#action-verb")).toHaveText("Strzel");
  await page.screenshot({ path: `test-results/celowanie-${info.project.name}.png` });
  await expect(async () => {
    if ((await aim.getAttribute("aria-pressed")) === "true") await release(page);
    expect(await page.locator("#log").textContent() + (await body.getAttribute("data-beasts"))!).toMatch(/dzik|dead/);
  }).toPass({ timeout: 60_000, intervals: [100] });

  await open(page, "&heks=1&x=95&z=128&kat=0&godzina=11&spokoj&mam=spear");
  await aim.click();
  await release(page);
  await expect(body).toHaveAttribute("data-shots", "0|spear", { timeout: 30_000 });
  await expect(body).toHaveAttribute("data-hand", "");
  await expect(aim).toBeHidden();
  expect(errors).toEqual([]);
});

test("rekin: płetwa ostrzega pływaka, a potem gryzie", async ({ page }, info) => {
  const errors = collectErrors(page);
  await open(page, "&heks=0&x=-262&z=0&kat=270&godzina=11");
  await expect(page.locator("body")).toHaveAttribute("data-swimming", "true", { timeout: 30_000 });
  await expect(page.locator("#log")).toContainText("Rekin cię wyczuł", { timeout: 60_000 });
  await expect(page.locator("body")).toHaveAttribute("data-beasts", /reefShark:chase/, { timeout: 60_000 });
  await page.screenshot({ path: `test-results/rekin-${info.project.name}.png` });
  await expect(page.locator("#log")).toContainText("Ugryzł cię rekin", { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test("siatka craftingu: dwa kamienie obok siebie dają ostrze, a wzór z księgi prowadzi przez nóż", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), go = page.locator('#panel [data-key="grid-go"]');
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { milestones: [], mastered: [], inventory: [{ id: "stone", quantity: 3 }, { id: "stick", quantity: 2 }, { id: "twine", quantity: 1 }] });
  await page.locator("#bag-open").click();
  await page.locator("#tab-craft").click();
  await page.locator('#panel [data-key="grid"]').click();
  // Kamienie jeden pod drugim to jeszcze nie ostrze.
  await page.getByRole("button", { name: "Przedmiot: Kamień" }).click();
  await page.getByRole("button", { name: "Pole 5: puste" }).click();
  await page.getByRole("button", { name: "Pole 8: puste" }).click();
  await expect(panel).toContainText("ułóż je inaczej");
  await expect(go).toBeDisabled();
  await page.getByRole("button", { name: "Pole 8: Kamień" }).click();
  await page.getByRole("button", { name: "Pole 6: puste" }).click();
  await expect(panel).toContainText("Wyjdzie: Kamienne ostrze");
  await shot("siatka-ostrze");
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await go.click();
  await expect(page.locator("#log")).toContainText("Gotowe: Kamienne ostrze", { timeout: 45_000 });
  if (!(await panel.isVisible())) await page.locator("#bag-open").click();
  await page.locator('#panel [data-key="grid-book"]').click();
  await page.getByRole("button", { name: "Narzędzia" }).click();
  await shot("ksiega-wzory");
  await page.getByRole("button", { name: "Ułóż: Nóż" }).click();
  await shot("siatka-wzor");
  for (const name of ["Kamienne ostrze", "Patyk", "Sznurek"]) await page.getByRole("button", { name: `Przedmiot: ${name}` }).click();
  await expect(panel).toContainText("Wyjdzie: Nóż");
  await go.click();
  await expect(page.locator("#log")).toContainText("Krok milowy!", { timeout: 45_000 });
  expect(errors).toEqual([]);
});

test("brakujący sznurek układa się sam po dotknięciu jego ikony, a potem siatka wraca do noża", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel"), go = page.locator('#panel [data-key="grid-go"]');
  await resume(page, { milestones: [], mastered: [], inventory: [{ id: "blade", quantity: 1 }, { id: "stick", quantity: 1 }, { id: "fiber", quantity: 3 }] });
  await book(page);
  await page.screenshot({ path: `test-results/sznurek-ksiega-${info.project.name}.png` });
  await page.locator("#panel .row", { has: page.getByRole("button", { name: "Ułóż: Nóż" }) }).getByRole("button", { name: /Zrób najpierw: sznurek/ }).click();
  await expect(panel).toContainText("Wyjdzie: Sznurek");
  await expect(page.locator('#panel [data-key="grid-back"]')).toContainText("Nóż");
  await expect(go).toBeEnabled();
  await page.screenshot({ path: `test-results/sznurek-siatka-${info.project.name}.png` });
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await go.click();
  // Po zrobieniu sznurka wszystko do noża leży już na swoich polach.
  await expect(panel).toContainText("Wyjdzie: Nóż", { timeout: 45_000 });
  await expect(go).toBeEnabled();
  await page.screenshot({ path: `test-results/sznurek-noz-${info.project.name}.png` });
  await go.click();
  await expect(page.locator("#log")).toContainText("Gotowe: Nóż", { timeout: 45_000 });
  expect(errors).toEqual([]);
});

test("wszystkie receptury zna się od początku, a krok milowy to już tylko cel", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  await resume(page, { milestones: [], inventory: [{ id: "stick", quantity: 1 }, { id: "blade", quantity: 1 }, { id: "twine", quantity: 1 }] });
  await book(page);
  for (const id of ["axe", "bow"]) await expect(page.locator(`#panel [data-key="${id}"]`)).toHaveCount(1);
  // Młot robi się w kuźni, więc w księdze jest tylko opis.
  await expect(panel).toContainText("Młot kamieniarski");
  await expect(panel).not.toContainText("Nieodkryte");
  await expect(page.locator('#panel [data-key="group-steps"]')).toHaveCount(0);
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/kroki-${info.project.name}.png` });
  await page.locator('#panel [data-key="knife"]').click();
  await expect(page.locator("#log")).toContainText("Krok milowy! 🔪 Zrób nóż: zrobione.", { timeout: 45_000 });
  expect(errors).toEqual([]);
});

test("dwie tratwy łączy się w jedną, a po pokładzie chodzi się na morzu", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), action = page.locator("#action"), stroll = page.locator("#stroll");
  const shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  const spot = createWalker(field, items).clearSpot(beach, { x: -1, z: 0 }, 2)!, turn = -1.5;
  const next = { x: spot.x + Math.cos(turn) * 5, z: spot.z - Math.sin(turn) * 5 };
  await resume(page, { inventory: [{ id: "rope", quantity: 3 }, { id: "hammer", quantity: 1 }], boats: [raftOf("home", { ...spot, turn }), raftOf("home", { ...next, turn })] });
  await page.locator("#boat-open").click();
  await shot("dwie-tratwy");
  await page.getByRole("button", { name: "Połącz tratwy" }).first().click();
  await expect(page.locator("#log")).toContainText("Tratwy połączone. Razem mają 18 pól", { timeout: 60_000 });
  await shot("polaczona-tratwa");

  // Na morzu można zejść od steru, przejść się po pokładzie i łowić przy burcie.
  const shore = launchPoint(ocean, { x: zoneCenter(16).x - 130, z: zoneCenter(16).z + 30 }), joined = couple(raftOf("home", { turn: 0 }), raftOf("home", { x: 5, turn: 0 }))!.raft;
  await resume(page, { sailing: 0, position: shore, inventory: [{ id: "spear", quantity: 1 }], hand: "spear", boats: [joined] });
  await expect(stroll).toBeVisible({ timeout: 45_000 });
  await stroll.click();
  await expect(stroll).toContainText("Do steru");
  const from = await body.getAttribute("data-deck"), at = await position(page);
  await page.keyboard.down("KeyW");
  await expect.poll(() => body.getAttribute("data-deck"), { timeout: 20_000 }).not.toBe(from);
  await page.keyboard.up("KeyW");
  // Bez sternika tratwa stoi w miejscu.
  expect(await position(page)).toEqual(at);
  await shot("na-pokladzie");
  await page.locator("#fish").click();
  await expect(body).toHaveAttribute("data-fishing", /.+/);
  // Najpierw wypatruje się ryby, a rzuca dopiero, gdy podpłynie.
  await untilThrow(page);
  await shot("wlocznia-z-tratwy");
  await page.locator("#angling-stop").click();
  // Rzucona włócznia jest na lince i wraca do ręki.
  await page.locator("#aim").click();
  await expect(page.locator("#aim")).toHaveAttribute("aria-pressed", "true");
  await expect(action).toContainText("Rzuć");
  await shot("celowanie-z-tratwy");
  await release(page);
  await expect(body).toHaveAttribute("data-hand", "spear");
  await expect(stroll).toBeVisible();
  await stroll.click();
  await expect(page.locator("#aim")).toHaveAttribute("aria-pressed", "false");
  await expect(stroll).toContainText("Po pokładzie");
  expect(errors).toEqual([]);
});

test("poradnik ma mapę, wyszukiwarkę i mieści się na ekranie", async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto("./poradnik/");
  await expect(page.locator("h1")).toHaveText("Poradnik rozbitka");
  await page.locator('#layers [data-layer="maszt"]').click();
  await page.locator('.spot[data-zone="8"]').click();
  await expect(page.locator("#picked")).toContainText("Zatoka Cieśli");
  await expect(page.locator("#picked")).toContainText("segmenty masztu");
  await page.locator("#find").fill("zagle");
  await expect(page.locator("#found")).toContainText("Nic nie pasuje");
  await page.locator("#find").fill("plotno");
  await expect(page.locator("#recipes .recipe:visible").first()).toBeVisible();
  // Odsyłacz do schowanej receptury ma ją odsłonić.
  await page.locator('#maszt a[href="#przepis-axe"]').click();
  await expect(page.locator("#przepis-axe")).toBeInViewport();
  const wide = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((one) => !one.closest(".scroll") && one.getBoundingClientRect().right > innerWidth + 1).length);
  expect(wide).toBe(0);
  await page.screenshot({ path: `test-results/poradnik-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("zdobienia: malowidła i napisy w podziemiach rysują się bez błędów", async ({ page }, info) => {
  const errors = collectErrors(page);
  for (const [site, name] of [[1, "swiatynia"], [3, "bunkier"]] as const) {
    const inside = createInterior(7, site), { cell, side } = placeMurals(inside).all.find(({ cell, motif }) => inside.local.isMaze(cell.i, cell.j) && !motif.band)!, spot = inside.local.center(cell);
    await open(page, `&miejsce=${site}&x=${spot.x}&z=${spot.z}&kat=${(Math.atan2(-side[0], -side[1]) * 180) / Math.PI}&spokoj`);
    await page.screenshot({ path: `test-results/zdobienia-${name}-${info.project.name}.png` });
  }
  expect(errors).toEqual([]);
});

test("erupcja: drżenie, czerwone kręgi, kamienie i zerwany dach", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body");
  const { plan } = templates[0]!, built = piecesOf(plan).map(({ id }) => id), place = { ...beach, zone: 0, turn: 0, x: beach.x + 25 };
  await resume(page, { volcano: 2, houses: [{ place, plan, built }] });
  await expect(body).toHaveAttribute("data-volcano", /warning|erupting/);
  await expect(body).toHaveAttribute("data-volcano", "erupting", { timeout: 30_000 });
  await expect(page.locator("#notice")).toContainText("Erupcja!");
  await expect.poll(async () => Number(await body.getAttribute("data-rocks")), { timeout: 45_000, intervals: [200] }).toBeGreaterThan(0);
  await page.screenshot({ path: `test-results/erupcja-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("stacja badawcza: sejsmograf mówi, kiedy będzie erupcja", async ({ page }, info) => {
  const errors = collectErrors(page), station = createLand(7).stations[0]!, spot = station.toWorld(-6.6, -3.2), gauge = gaugeOf(station)!, middle = zoneCenter(CRATER_ZONE);
  await open(page, `&heks=${CRATER_ZONE}&x=${spot.x - middle.x}&z=${spot.z - middle.z}&kat=${(Math.atan2(spot.x - gauge.x, spot.z - gauge.z) * 180) / Math.PI}&godzina=11&spokoj&wulkan=spokoj`);
  const action = page.locator("#action");
  await expect(action).toContainText("Odczytaj");
  await action.click();
  await expect(page.locator("#messages")).toContainText("📈");
  await page.screenshot({ path: `test-results/stacja-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("widok z oczu postaci: przełącza się, zapamiętuje i nie przeszkadza w pracy", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), eyes = page.locator("#own-eyes");
  await open(page, `${at(0, beach)}&kat=0&godzina=11&spokoj&mam=spear`);
  await expect(body).toHaveAttribute("data-view", "plecy");
  const box = (await eyes.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await eyes.click();
  await expect(body).toHaveAttribute("data-view", "oczy");
  await expect(eyes).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/oczy-${info.project.name}.png` });
  await page.locator("#aim").click();
  await expect(body).toHaveAttribute("data-view", "oczy");
  await expect(page.locator("#sight")).not.toHaveAttribute("hidden");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/oczy-celowanie-${info.project.name}.png` });
  await page.locator("#aim").click();
  // Wybór przetrwa ponowne otwarcie gry.
  await open(page, `${at(0, beach)}&kat=0&godzina=11&spokoj`);
  await expect(body).toHaveAttribute("data-view", "oczy");
  const from = await position(page);
  await page.keyboard.down("w");
  await expect.poll(async () => { const [x, z] = await position(page); return Math.hypot(x - from[0], z - from[1]); }, { timeout: 20_000 }).toBeGreaterThan(1.5);
  await page.keyboard.up("w");
  await eyes.click();
  await expect(body).toHaveAttribute("data-view", "plecy");
  expect(errors).toEqual([]);
});

test("widok z oczu w domu i przy rąbaniu drzewa", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), { plan } = templates[1]!, place = { ...beach, zone: 0, turn: 0 };
  await page.addInitScript(() => localStorage.setItem("wyspa-rozbitkow-widok", "oczy"));
  await resume(page, { houses: [{ place, plan, built: piecesOf(plan).map(({ id }) => id) }] });
  await expect(body).toHaveAttribute("data-view", "oczy");
  await expect(body).toHaveAttribute("data-indoors", "true");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/oczy-dom-${info.project.name}.png` });
  const tree = items.find((o) => o.kind === "palm" && items.every((other) => other === o || Math.hypot(other.x - o.x, other.z - o.z) > 4))!;
  await resume(page, { position: { x: tree.x + 1.5, z: tree.z }, hand: "axe", inventory: [{ id: "axe", quantity: 1 }] });
  await page.locator("#action").click();
  await expect(page.locator("#work")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/oczy-praca-${info.project.name}.png` });
  await expect.poll(() => body.getAttribute("data-laid"), { timeout: 40_000 }).toMatch(/trunk/);
  expect(errors).toEqual([]);
});

test("stan broni w ręce, ostrzenie kamieniem i naprawa w warsztacie", async ({ page }, info) => {
  const errors = collectErrors(page), tool = page.locator("#tool");
  await resume(page, { hand: "spear", inventory: [{ id: "spear", quantity: 1, wear: 90 }, { id: "stone", quantity: 2 }, { id: "stick", quantity: 1 }, { id: "twine", quantity: 1 }], buildings: [{ id: "workshop", zone: 0, turn: 0, x: beach.x + 3, z: beach.z }] });
  await expect(tool).toHaveText("🔱 10");
  await expect(tool).toHaveClass(/low/);
  const stats = (await page.locator("#stats").boundingBox())!;
  expect(stats.x + stats.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.locator("#bag-open").click();
  await page.locator("[data-key=palm-right]").click();
  await page.screenshot({ path: `test-results/naprawa-${info.project.name}.png` });
  for (const name of ["Naostrz", "Napraw"]) expect((await page.getByRole("button", { name, exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Naostrz", exact: true }).click();
  await expect(tool).toHaveText("🔱 35", { timeout: 45_000 });
  await expect(tool).not.toHaveClass(/low/);
  await page.locator("#bag-open").click();
  await page.locator("[data-key=palm-right]").click();
  await page.getByRole("button", { name: "Napraw", exact: true }).click();
  await expect(tool).toHaveText("🔱 95", { timeout: 45_000 });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=palm-right]").click();
  await expect(page.getByRole("button", { name: "Napraw", exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("pancerz: założenie, mniejsze rany i zdjęcie", async ({ page }, info) => {
  const errors = collectErrors(page), bag = page.locator("#bag-open"), body = page.locator("#panel");
  await resume(page, { inventory: [{ id: "hideArmor", quantity: 1 }, { id: "helmet", quantity: 1 }] });
  await bag.click();
  for (const id of ["hideArmor", "helmet"]) {
    await page.locator(`[data-key=pick-${id}]`).click();
    await page.getByRole("button", { name: "Załóż", exact: true }).click();
    await expect(page.locator(`[data-key=pick-${id}]`)).toHaveCount(0);
  }
  await page.locator("#tab-clothes").click();
  await expect(body).toContainText("Rany są mniejsze o 35%");
  const off = page.getByRole("button", { name: "Zdejmij", exact: true });
  await expect(off).toHaveCount(2);
  expect((await off.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await off.first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/pancerz-${info.project.name}.png` });
  await page.locator("[data-key=off-body]").click();
  await expect(body).toContainText("Rany są mniejsze o 13%");
  expect(errors).toEqual([]);
});

test("osada: przywitanie, dar i zakaz budowania", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), village = field.stations.find(({ kind }) => kind === "village")!;
  // Jadwiga gotuje przy ognisku od rana do wieczora.
  await resume(page, { zone: VILLAGE_ZONE, position: village.toWorld(-2.4, 1), minute: 600, hand: "spear", inventory: [{ id: "spear", quantity: 1 }, { id: "pearl", quantity: 1 }, { id: "stick", quantity: 12 }, { id: "stone", quantity: 12 }] });
  await expect(action).toContainText("Jadwiga");
  await action.click();
  await expect(page.locator("body")).toContainText("Schowaj ją");
  await page.getByRole("button", { name: /Plecak/ }).first().click();
  await page.locator("[data-key=palm-right]").click();
  await page.locator("[data-key=hold-none]").click();
  await page.locator("#panel-close").click();
  await action.click();
  await expect(page.locator("#panel")).toContainText("Szczęść Boże");
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/osada-${info.project.name}.png` });
  await page.locator("[data-key=give-pearl]").click();
  await carries(page, "pearl", 0);
  await expect(page.locator("#panel")).toContainText("Zaufanie 35/100");
  await page.locator("#panel-close").click();
  await book(page);
  await page.locator("[data-key=group-building]").click();
  await expect(page.locator("[data-key=campfire]")).toBeDisabled();
  expect(errors).toEqual([]);
});

test("osada: handel i wykup jeńca", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), village = field.stations.find(({ kind }) => kind === "village")!, panel = page.locator("#panel");
  await resume(page, { zone: VILLAGE_ZONE, position: village.toWorld(PEN.x - 0.9, PEN.z + PEN.half + 0.7), minute: 600, tribe: { met: true, trust: 60, angry: false }, inventory: [{ id: "gold", quantity: 40 }] });
  await expect(action).toContainText("Tomasz");
  await action.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/jeniec-${info.project.name}.png` });
  await page.locator("[data-key=ransom]").click();
  await page.locator("[data-key=ransom]").click();
  await carries(page, "gold", 10);
  await expect(panel).toContainText("wolny człowiek", { ignoreCase: true });
  await page.locator(`[data-key=buy-${wares.findIndex(({ id }) => id === "rope")}]`).click();
  await carries(page, "rope", 2);
  expect(errors).toEqual([]);
});

test("baza: pracownik dostaje zajęcie i chodzi po obozie", async ({ page }, info) => {
  const errors = collectErrors(page), at = { x: zoneCenter(3).x + 66, z: zoneCenter(3).z - 30 }, spot = (dx: number, dz: number) => ({ zone: 3, x: at.x + dx, z: at.z + dz, turn: 0 }), panel = page.locator("#panel");
  await resume(page, {
    zone: 3, position: at, minute: 9 * 60, freed: [0], crew: [{ who: 0, job: null, from: 1, sulk: 0, made: [] }],
    stores: [{ kind: "granary", items: [{ id: "smokedFish", quantity: 6 }], ...spot(0, -3) }, { kind: "woodshed", items: [], ...spot(4, -4) }, { kind: "cot", items: [], ...spot(-6, 1.6) }], buildings: [{ id: "shelter", ...spot(-6, 4) }],
  });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=crew]").click();
  await expect(panel).toContainText("Tomasz");
  await expect(panel).toContainText("Odpoczywa");
  await page.locator("[data-key=bed-0]").click();
  await expect(page.locator("[data-key=bed-0]")).toContainText("Inne łóżko");
  await page.locator("[data-key=job-0-wood]").click();
  await expect(page.locator("[data-key=job-0-wood]")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: `test-results/baza-${info.project.name}.png` });
  await page.locator("#panel-close").click();
  await expect(page.locator("body")).toHaveAttribute("data-beasts", /worker/);
  expect(errors).toEqual([]);
});

test("najazd: kanibale lądują, a palisadę dostawia się przyciskiem", async ({ page }, info) => {
  const errors = collectErrors(page), at = { x: zoneCenter(3).x + 66, z: zoneCenter(3).z - 30 }, spot = (dx: number, dz: number) => ({ zone: 3, x: at.x + dx, z: at.z + dz, turn: 0 }), body = page.locator("body"), action = page.locator("#action");
  await resume(page, {
    zone: 3, position: at, day: 20, minute: 10 * 60, inventory: [{ id: "axe", quantity: 1 }, { id: "wood", quantity: 4 }, { id: "twine", quantity: 2 }],
    stores: [{ kind: "granary", items: [{ id: "smokedFish", quantity: 6 }], ...spot(8, -8) }], buildings: [{ id: "palisade", ...spot(0, -1.4) }],
    raid: { day: 20, zone: 3, phase: "coming", left: 24, size: 3, loot: [] },
  });
  await expect(page.locator("#raid")).toContainText("Kanibale za");
  await expect(action).toContainText("Dostaw");
  await action.click();
  await expect.poll(() => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!).state as GameState).buildings.length, SAVE_KEY), { timeout: 20_000 }).toBe(2);
  await expect(body).toHaveAttribute("data-raid", /^ashore\|3/, { timeout: 45_000 });
  await expect(page.locator("#raid")).toContainText("3 z 3");
  await page.screenshot({ path: `test-results/najazd-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("najazd: ścigany uciekinier dobiega do bazy i zostaje w niej", async ({ page }, info) => {
  const errors = collectErrors(page), at = { x: zoneCenter(3).x + 66, z: zoneCenter(3).z - 30 }, spot = (dx: number, dz: number) => ({ zone: 3, x: at.x + dx, z: at.z + dz, turn: 0 });
  await resume(page, {
    zone: 3, position: at, day: 20, minute: 10 * 60, health: 100, stores: [{ kind: "granary", items: [{ id: "smokedFish", quantity: 12 }], ...spot(0, -5) }, { kind: "cot", items: [], ...spot(-6, 1.6) }], buildings: [{ id: "shelter", ...spot(-6, 4) }],
    raid: { day: 20, zone: 3, phase: "ashore", left: 12, size: 2, loot: [], runaway: 5 },
  });
  await expect(page.locator("#raid")).toContainText("🆘");
  await expect(page.locator("body")).toHaveAttribute("data-beasts", /villagerWoman/);
  await page.screenshot({ path: `test-results/uciekinier-${info.project.name}.png` });
  // Łodzie odpływają po chwili, zanim ktokolwiek zdąży go złapać.
  await expect.poll(() => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!).state as GameState).crew.map(({ who }) => who), SAVE_KEY), { timeout: 40_000 }).toEqual([5]);
  expect(errors).toEqual([]);
});

test("kompas z plecaka sam pokazuje się na ekranie i obraca z kamerą", async ({ page }, info) => {
  const errors = collectErrors(page), compass = page.locator("#compass");
  await page.goto("?heks=0&x=94.5&z=65&kat=0&godzina=11&spokoj&mam=compass");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(compass).toContainText("północ");
  const box = (await compass.boundingBox())!, stats = (await page.locator("#stats").boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(stats.y + stats.height - 1);
  await page.screenshot({ path: `test-results/kompas-${info.project.name}.png` });
  await page.goto("?heks=0&x=94.5&z=65&kat=-90&godzina=11&spokoj&mam=compass");
  await expect(compass).toContainText("wschód", { timeout: 60_000 });
  // Kto go zgubił, nie widzi go też na ekranie.
  await resume(page, { inventory: [] });
  await expect(compass).toBeHidden();
  expect(errors).toEqual([]);
});

test("plan podziemi rysuje się w drodze, prowadzi do wyjścia i otwiera się z mapy wyspy", async ({ page }, info) => {
  const errors = collectErrors(page), { url } = doorstepOf(0, 6), plan = page.locator(".cave-map"), key = (name: string) => page.locator(`#panel [data-key="${name}"]`);
  await open(page, `${url}&mam=torch`);
  await page.locator("#map-open").click();
  await expect(page.locator(".land-map")).toBeVisible();
  await expect(plan).toHaveCount(0);
  await page.locator("#panel-close").click();
  await page.keyboard.down("KeyW");
  await expect(page.locator("body")).toHaveAttribute("data-site", "0", { timeout: 60_000 });
  // Na wolnej maszynie postać idzie wolniej, więc liczy się droga, a nie czas.
  const spot = async () => (await page.locator("body").getAttribute("data-pos"))!.split(",").map(Number), [x0, z0] = await spot();
  await expect.poll(async () => { const [x, z] = await spot(); return Math.hypot(x! - x0!, z! - z0!); }, { timeout: 60_000 }).toBeGreaterThan(9);
  await page.keyboard.up("KeyW");
  await page.locator("#map-open").click();
  await expect(page.getByRole("img", { name: "Plan: Grota Rozbitków" })).toBeVisible();
  expect(await plan.locator(".wall").getAttribute("d")).toContain("L");
  await expect(plan.locator(".way")).toHaveCount(1);
  await expect(plan).toContainText("🚪");
  const whole = await plan.getAttribute("viewBox");
  await page.screenshot({ path: `test-results/plan-${info.project.name}.png` });
  await key("cave-zoom").click();
  expect(await plan.getAttribute("viewBox")).not.toBe(whole);
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  // Wejście na mapie wyspy leży tuż przy graczu, a dotknięcie otwiera plan z powrotem.
  await key("cave-back").click();
  await expect(plan).toHaveCount(0);
  await page.screenshot({ path: `test-results/plan-wejscie-${info.project.name}.png` });
  await page.locator(".land-map .marks text", { hasText: "🕳️" }).first().click({ force: true });
  await expect(plan).toBeVisible();
  await key("cave-back").click();
  await key("cave-0").click();
  await expect(plan).toBeVisible();
  expect(errors).toEqual([]);
});

test("pas: nóż w pochwie, małe rzeczy w kieszonkach i pas na postaci", async ({ page }, info) => {
  const errors = collectErrors(page), tap = (key: string) => page.locator(`#panel [data-key="${key}"]`).click(), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { position: slipway, minute: 700, inventory: ["hidePack", "bigKnifeBelt", "knife", "compass", "map", "bandage", "stone"].map((id) => ({ id, quantity: 1 })) as GameState["inventory"] });
  await page.locator("#bag-open").click();
  await page.locator("#tab-clothes").click();
  await tap("spot-waist");
  await page.locator("#panel").getByRole("button", { name: "Załóż" }).first().click();
  await expect(page.locator('#panel [data-key="spot-waist"]')).toContainText("Pas podróżnika");
  await shot("pas-ubranie");
  await page.locator("#tab-bag").click();
  for (const [id, verb] of [["knife", "Do pochwy"], ["compass", "Do pasa"], ["map", "Do pasa"], ["bandage", "Do pasa"]] as const) {
    await tap(`pick-${id}`);
    await page.locator("#panel").getByRole("button", { name: verb }).click();
  }
  await expect(page.locator("#panel")).toContainText("Pochwa na nóż 1/1");
  await expect(page.locator("#panel")).toContainText("Pas podróżnika z pochwą 3/6");
  await tap("pick-stone");
  await expect(page.locator("#panel").getByRole("button", { name: "Do pasa" })).toHaveCount(0);
  await shot("pas-plecak");
  await page.locator("#panel-close").click();
  await shot("pas-postac");
  expect(errors).toEqual([]);
});

test("ubranie: kurtka z osobnymi kieszeniami, butla zamiast plecaka i worek w lewej ręce", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), tap = (key: string) => page.locator(`#panel [data-key="${key}"]`).click(), shot = (name: string) => page.screenshot({ path: `test-results/${name}-${info.project.name}.png` });
  await resume(page, { position: slipway, minute: 700, inventory: ["hidePack", "airTank", "sack", "pocketJacket", "headlamp", "hideGloves", "hidePants", "snorkel", "bandage"].map((id) => ({ id, quantity: 1 })) as GameState["inventory"] });
  await page.locator("#bag-open").click();
  await page.locator("#tab-clothes").click();
  await expect(page.locator('#panel [data-key="spot-back"]')).toContainText("Plecak ze skóry");
  await shot("ubranie");
  for (const [spot, name] of [["body", "Kurtka z kieszeniami"], ["hands", "Rękawice"], ["legs", "Spodnie"], ["face", "Rurka"]] as const) {
    await tap(`spot-${spot}`);
    await page.locator("#panel").getByRole("button", { name: "Załóż" }).first().click();
    await expect(page.locator(`#panel [data-key="spot-${spot}"]`)).toContainText(name);
    await tap(`spot-${spot}`);
  }
  // Bandaż do kieszeni kurtki, osobnej od plecaka.
  await page.locator("#tab-bag").click();
  await tap("pick-bandage");
  await page.locator("#panel").getByRole("button", { name: "Do kurtki" }).click();
  await expect(page.locator("#panel")).toContainText("Kurtka z kieszeniami 1/6");
  await shot("kieszenie");
  // Butla na plecach: plecak zostaje na ziemi, a bandaż w kurtce.
  await page.locator("#tab-clothes").click();
  await tap("spot-back");
  await page.locator("#panel").getByRole("button", { name: "Załóż" }).first().click();
  await expect(page.locator("#log")).toContainText("Butle zajmują plecy");
  await expect(page.locator('#panel [data-key="spot-back"]')).toContainText("Butla");
  await tap("spot-back");
  await tap("spot-left");
  await page.locator("#panel").getByRole("button", { name: "Do ręki" }).click();
  await expect(body).toHaveAttribute("data-offhand", "sack");
  await shot("ubranie-nurek");
  await page.locator("#tab-bag").click();
  await expect(page.locator("#panel")).toContainText("Kurtka z kieszeniami 1/6");
  await expect(page.locator("#panel")).toContainText("W lewej ręce: mały worek 0/4");
  await shot("kieszenie-nurek");
  expect(errors).toEqual([]);
});

test("plecaki: zdejmowanie z rzeczami, drugi w rękach i zamiana", async ({ page }, info) => {
  page.setDefaultTimeout(15_000);
  const errors = collectErrors(page), key = (name: string) => page.locator(`#panel [data-key="${name}"]`), stores = () => page.evaluate((k) => (JSON.parse(localStorage.getItem(k)!).state as GameState).stores.map(({ kind, items }) => `${kind}:${items.map(({ id }) => id).join("+")}`), SAVE_KEY);
  await resume(page, { inventory: [{ id: "hidePack", quantity: 1 }, { id: "compass", quantity: 1 }, { id: "stone", quantity: 5 }, { id: "stick", quantity: 3 }], hand: null, buildings: [], stores: [] });
  await page.locator("#bag-open").click();
  await expect(page.locator("#panel")).toContainText("Plecak 3/38");
  await page.screenshot({ path: `test-results/plecak-na-plecach-${info.project.name}.png` });
  await key("pack-off").click();
  await expect(page.locator("#panel")).toContainText("Plecak 1/24");
  await expect.poll(stores).toEqual(["hidePack:stone+stick"]);
  await page.locator("#panel-close").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/plecak-lezy-${info.project.name}.png` });
  // Drugi plecak na plecach, a pierwszy, pełny, w rękach.
  await resume(page, { inventory: [{ id: "backpack", quantity: 1 }, { id: "hidePack", quantity: 1 }, { id: "stone", quantity: 5 }], hand: null, buildings: [], stores: [] });
  await page.locator("#bag-open").click();
  await key("pack-arms").click();
  await expect(page.locator("body")).toHaveAttribute("data-arms", "0");
  await expect.poll(stores).toEqual(["hidePack:stone"]);
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(1200);
  await page.keyboard.up("KeyS");
  await page.screenshot({ path: `test-results/dwa-plecaki-${info.project.name}.png` });
  // Zamiana: plecak z rąk idzie na plecy, a ten z pleców do rąk.
  await page.locator("#bag-open").click();
  await key("pack-on").first().click();
  await expect.poll(stores).toEqual(["backpack:"]);
  await expect(page.locator("body")).toHaveAttribute("data-arms", "0");
  await carries(page, "stone", 5);
  expect(errors).toEqual([]);
});

test("syfon: przez wodę przepływa się na niższy poziom jaskini, a plan go dorysowuje", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), { siphon } = createInterior(7, OLD_SITES).levels[0]!, { mouth, chamber } = siphon;
  await open(page, `&miejsce=${OLD_SITES}&x=${mouth.x}&z=${mouth.z + 1}&kat=0&spokoj&mam=torch`);
  await expect(page.locator("#notice")).toContainText("Syfon, za nim niższy poziom");
  await page.keyboard.down("KeyW");
  await expect(body).toHaveClass(/in-tunnel/, { timeout: 40_000 });
  await expect(page.locator("#notice")).toContainText("Nad tobą jest skała", { timeout: 40_000 });
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/syfon-${info.project.name}.png` });
  // Druga połowa: ostatni prosty odcinek pod wodą i wyjście na niższym poziomie. Zakręty przepływa test zasad.
  await open(page, `&miejsce=${OLD_SITES}&x=${chamber.x}&z=${chamber.z + 20}&kat=0&spokoj&mam=torch`);
  await expect(body).toHaveClass(/in-tunnel/);
  const from = await position(page);
  await page.keyboard.down("KeyW");
  await expect(body).not.toHaveClass(/in-tunnel/, { timeout: 60_000 });
  await page.keyboard.up("KeyW");
  const to = await position(page);
  expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeGreaterThan(8);
  await page.screenshot({ path: `test-results/nizszy-poziom-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("rozdzielanie stosów: osobne okienka, zniszczony nóż do ręki i powrót na wspólny stos", async ({ page }, info) => {
  page.setDefaultTimeout(15_000);
  const errors = collectErrors(page), key = (name: string) => page.locator(`#panel [data-key="${name}"]`), own = page.locator('#panel [data-key^="pick-stone-own"]');
  await resume(page, { inventory: [{ id: "stone", quantity: 5 }, { id: "knife", quantity: 1, wear: 10 }, { id: "knife", quantity: 1, wear: 80 }, { id: "knife", quantity: 1 }], hand: null, buildings: [] });
  await page.locator("#bag-open").click();
  await key("pick-stone").click();
  await key("part").click();
  await key("part-more").click();
  await key("part-go").click();
  await expect(own).toHaveCount(1);
  await expect(own).toContainText("2");
  // Po rozdzieleniu karta znika, żeby nie zasłaniała nowych okienek.
  await expect(page.locator("#panel .picked")).toHaveCount(0);
  await key("pick-stone").click();
  await key("part").click();
  await key("part-each").click();
  await expect(own).toHaveCount(4);
  await own.filter({ hasText: "2" }).click();
  await key("part-join").click();
  await expect(key("pick-stone")).toContainText("2");
  // Każdy nóż ma swój stan, a do ręki trafia wskazany.
  await key("pick-knife").click();
  await page.locator("#panel .picked").getByRole("button", { name: "Rozdziel: każda osobno" }).click();
  const knives = page.locator('#panel [data-key^="pick-knife-own"]');
  await expect(knives).toHaveCount(3);
  await page.screenshot({ path: `test-results/stosy-${info.project.name}.png` });
  await knives.filter({ hasText: "stan 20" }).click();
  await key("grip-knife").click();
  await expect(knives).toHaveCount(2);
  await expect(knives.filter({ hasText: "stan 20" })).toHaveCount(0);
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});

test("mapa: przycisk pokazuje odkryty teren wzdłuż drogi i miejsce gracza", async ({ page }, info) => {
  const errors = collectErrors(page), map = page.locator(".land-map");
  await page.goto("?heks=0&x=60&z=125&kat=200&godzina=11&spokoj&mam=map");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await page.locator("#map-open").click();
  await expect(map).toBeVisible();
  await expect(map).toContainText("Plaża Rozbitków");
  expect(await map.locator("clipPath path").getAttribute("d")).toContain("M");
  const near = await map.getAttribute("viewBox");
  await page.locator('#panel [data-key="map-out"]').click();
  expect(await map.getAttribute("viewBox")).not.toBe(near);
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/mapa-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("własny znak na mapie: dotknięcie wybiera miejsce, a krzyżyk ma podpis i da się go zabrać", async ({ page }, info) => {
  const errors = collectErrors(page), map = page.locator(".land-map"), panel = page.locator("#panel"), text = page.getByLabel("Podpis znaku");
  await page.goto("?heks=0&x=60&z=125&kat=200&godzina=11&spokoj");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await page.locator("#map-open").click();
  await expect(panel).toContainText("Twoje znaki 0/8");
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.42);
  await expect(map.locator(".spot")).toHaveCount(1);
  // Litery trafiają do podpisu, a nie do sterowania.
  await text.click();
  await page.keyboard.type("dwa mango");
  await expect(text).toHaveValue("dwa mango");
  await page.locator('#panel [data-key="pin-save"]').click();
  await expect(panel).toContainText("Twoje znaki 1/8");
  await expect(map.locator(".pins")).toContainText("dwa mango");
  for (const height of await page.locator("#panel button, #panel input").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  expect(await page.locator("#panel-body").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: `test-results/znaki-${info.project.name}.png` });
  // Pole podpisu przewinęło okno, więc krzyżyk jest już gdzie indziej.
  await map.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const cross = (await map.locator(".cross").last().boundingBox())!;
  await page.mouse.click(cross.x + cross.width / 2, cross.y + cross.height / 2);
  await expect(text).toHaveValue("dwa mango");
  await page.locator('#panel [data-key="pin-remove"]').click();
  await expect(panel).toContainText("Twoje znaki 0/8");
  await expect(map.locator(".cross")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("o świcie i o zmroku napisy wiszą tak długo, żeby zdążyć je przeczytać", async ({ page }) => {
  await resume(page, { day: 3, minute: 20 * 60 - 1 });
  const lines = page.locator("#log p"), night = lines.filter({ hasText: "Zapadła noc" });
  await expect(night).toBeVisible({ timeout: 30_000 });
  const lives = await lines.evaluateAll((all) => all.map((one) => ({ length: one.textContent!.length, life: parseFloat(getComputedStyle(one).getPropertyValue("--life")) })));
  // Zwykłe czytanie to kilkanaście znaków na sekundę.
  for (const { length, life } of lives) expect(life).toBeGreaterThanOrEqual(Math.max(3200, length * 70));
  expect(Math.max(...lives.map(({ life }) => life))).toBeGreaterThan(5000);
  await expect(lines).toHaveCount(0, { timeout: 40_000 });
});

test("księga mówi, że przed pierwszym ułożeniem brakujący sznurek trzeba zrobić osobno", async ({ page }) => {
  await resume(page, { mastered: [], inventory: [{ id: "knife", quantity: 1 }, { id: "weave", quantity: 1 }, { id: "twine", quantity: 1 }, { id: "fiber", quantity: 3 }] });
  await book(page);
  const sandals = page.locator("#panel .row", { has: page.getByRole("button", { name: "Ułóż: Sandały" }) });
  await expect(sandals).toContainText("Najpierw zrób osobno: 🪀 sznurek 1. Masz na to materiały.");
  await expect(sandals.locator(".need", { hasText: "Sznurek" })).not.toHaveClass(/ok/);
});

test("siatka craftingu: kamień z ręki i z plecaka razem wchodzą na pola wzoru, a nie na miejsce narzędzia", async ({ page }) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  await resume(page, { milestones: [], mastered: [], hand: "stone", inventory: [{ id: "stone", quantity: 2 }] });
  await book(page);
  await page.getByRole("button", { name: "Materiały" }).click();
  await page.getByRole("button", { name: "Ułóż: Kamienne ostrze" }).click();
  await expect(page.getByRole("button", { name: "Narzędzie: Kamień" })).toHaveCount(0);
  await page.getByRole("button", { name: "Przedmiot: Kamień" }).click();
  await expect(panel).toContainText("Wyjdzie: Kamienne ostrze");
  await expect(page.locator('#panel [data-key="grid-go"]')).toBeEnabled();
  expect(errors).toEqual([]);
});

test("pieczenie na patyku: postać kuca, a przegapiona ryba się spala", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), action = page.locator("#action");
  await page.goto("?heks=1&x=95&z=128&kat=0&godzina=11&spokoj&ogniska&mam=fishOnStick");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  // Krótkimi krokami, bo na wolnym komputerze postać przeszłaby obok ogniska, zanim test puści klawisz.
  await expect(async () => {
    if (!(await action.textContent())?.includes("Ryba")) await page.keyboard.press("KeyW", { delay: 150 });
    await page.waitForTimeout(400);
    expect(await action.textContent()).toContain("Ryba");
  }).toPass({ timeout: 40_000 });
  await action.click();
  await expect(page.locator("#stove-text")).toContainText("surowe");
  const stop = page.locator("#stove-stop");
  expect((await stop.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/pieczenie-${info.project.name}.png` });
  // Surową rybę można zabrać z powrotem.
  await stop.click();
  await expect(page.locator("#stove")).toBeHidden();
  await expect(action).toContainText("Ryba");
  await action.click();
  await expect(page.locator("#log")).toContainText("Spalone na węgiel", { timeout: 90_000 });
  expect(errors).toEqual([]);
});

test("ostrze z muszli nie udaje na siatce noża", async ({ page }) => {
  await resume(page, { mastered: [], inventory: [{ id: "shellBlade", quantity: 1 }, { id: "stick", quantity: 3 }] });
  await page.locator("#bag-open").click();
  await page.locator("#tab-craft").click();
  await page.getByRole("button", { name: /Siatka craftingu/ }).click();
  await expect(page.getByRole("button", { name: "Narzędzie: Ostrze z muszli" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Narzędzie: Nóż" })).toHaveCount(0);
});

test("wyszukiwarka w recepturach: igła bez polskich liter, szycie i literówka", async ({ page }, info) => {
  const errors = collectErrors(page), field = page.getByRole("textbox", { name: "Szukaj w recepturach" }), titles = page.locator("#panel .found h4");
  await resume(page, { inventory: [{ id: "agave", quantity: 1 }, { id: "knife", quantity: 1 }] });
  await page.locator("#bag-open").click();
  await page.locator("#tab-craft").click();
  await field.fill("igla");
  await expect(titles.first()).toContainText("Igła");
  await expect(page.locator("#panel .row").first()).toContainText("Albo zamiast tego");
  await expect(page.locator("#panel .found")).toContainText("Do czego się przyda");
  // Zegar płynie, ale pole nie traci liter ani miejsca do pisania.
  await page.waitForTimeout(1500);
  await field.pressSequentially("x");
  await expect(field).toHaveValue("iglax");
  await expect(field).toBeFocused();
  await field.fill("SZYCIE");
  await expect(titles.nth(1)).toContainText("Nić");
  await page.screenshot({ path: `test-results/szukaj-${info.project.name}.png` });
  await field.fill("igal");
  await expect(titles.first()).toContainText("Igła");
  await page.getByRole("button", { name: "Zrób: Igła" }).click();
  await expect(page.locator("#log")).toContainText("Igła", { timeout: 30_000 });
  if (!(await page.locator("#panel").isVisible())) await page.locator("#bag-open").click();
  await page.locator("#tab-craft").click();
  await page.getByRole("button", { name: "Wyczyść" }).click();
  await expect(page.locator("[data-key=group-tools]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("wyrzucanie: ze stosu wybiera się, ile sztuk zostawić na ziemi", async ({ page }, info) => {
  const errors = collectErrors(page), key = (id: string) => page.locator(`#panel [data-key="${id}"]`);
  await resume(page, { inventory: [{ id: "scrap", quantity: 12 }] });
  await page.locator("#bag-open").click();
  await key("pick-scrap").click();
  await page.locator(".picked").getByRole("button", { name: "Wyrzuć" }).click();
  await key("toss-more5").click();
  await key("toss-less").click();
  await expect(page.locator(".toss")).toContainText("5 z 12");
  await page.screenshot({ path: `test-results/wyrzucanie-${info.project.name}.png` });
  for (const height of await page.locator("#panel button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await key("toss-go").click();
  await carries(page, "scrap", 7);
  expect(errors).toEqual([]);
});

test("pełny plecak: zrobiona siekiera leży przed graczem i da się ją podnieść", async ({ page }, info) => {
  const errors = collectErrors(page), junk = Array.from({ length: 24 }, (_, i) => ({ id: i ? ("engine" as const) : ("knife" as const), quantity: i ? 20 : 1 }));
  await resume(page, { inventory: [{ id: "stick", quantity: 9 }, { id: "stone", quantity: 9 }, { id: "twine", quantity: 9 }, ...junk] });
  await book(page);
  await page.getByRole("button", { name: "Zrób: Siekiera" }).click();
  await expect(page.locator("#log")).toContainText("leży przed tobą: Siekiera", { timeout: 60_000 });
  await expect(page.locator("body")).toHaveAttribute("data-laid", /axe:1/);
  if (await page.locator("#panel-close").isVisible()) await page.locator("#panel-close").click();
  await expect(page.locator("#action")).toContainText("Podnieś");
  await page.screenshot({ path: `test-results/pelny-plecak-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("krew: ranny zostawia ślady, a opatrunek je kończy", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), stains = async () => Number(await body.getAttribute("data-blood"));
  await page.goto("./?heks=1&spokoj&rany&godzina=12");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 45_000 });
  await expect.poll(stains, { timeout: 30_000 }).toBeGreaterThan(1);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(4000);
  await page.keyboard.up("KeyW");
  await expect.poll(stains, { timeout: 30_000 }).toBeGreaterThan(5);
  await page.screenshot({ path: `test-results/krew-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("rzeczy przenosi się po wybranej liczbie, także ze skrzyni prosto do kosza", async ({ page }, info) => {
  const errors = collectErrors(page), near = (dx: number) => ({ zone: 0, x: slipway.x + dx, z: slipway.z + 1.4, turn: 0 });
  await resume(page, { position: slipway, inventory: [{ id: "stick", quantity: 7 }], stores: [{ kind: "chest", items: [{ id: "wood", quantity: 8 }], ...near(0) }, { kind: "basket", items: [], ...near(1.3) }] });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=mode-move]").click();
  await page.locator("[data-key=box-store1]").click();
  await page.locator("[data-key=portion-one]").click();
  await page.locator("[data-key=in-stick-0]").click();
  await carries(page, "stick", 6);
  await page.locator("[data-key=upper-store0]").click();
  await page.locator("[data-key=portion-half]").click();
  await page.locator("[data-key=in-wood-0]").click();
  await expect(page.locator("[data-key=out-wood-0]")).toContainText("4");
  await expect(page.locator("[data-key=in-wood-0]")).toContainText("4");
  for (const height of await page.locator(".portions button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/przenoszenie-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("otwiera się ta skrzynia, na którą patrzy gracz, nawet tuż przy drugiej i przy drzewie", async ({ page }, info) => {
  const errors = collectErrors(page), walker = createWalker(field, items), body = page.locator("body"), action = page.locator("#action"), way = (200 * Math.PI) / 180 + Math.PI;
  // Gracz ma drzewo tuż obok, a przed sobą dwie skrzynie bok w bok.
  const spot = items.filter((o) => o.kind === "tree").flatMap((o) => Array.from({ length: 12 }, (_, i) => ({ tree: o, at: { x: o.x + Math.sin(i / 1.91) * (o.radius + 1), z: o.z + Math.cos(i / 1.91) * (o.radius + 1) } })))
    .find(({ tree, at }) => walker.nearest(at)?.id === tree.id && Math.sin(way) * (tree.x - at.x) + Math.cos(way) * (tree.z - at.z) < 0.2 && walker.clearLine(at, { x: at.x + Math.sin(way) * 2.6, z: at.z + Math.cos(way) * 2.6 }))!.at;
  const box = (aside: number, things: { id: "stone" | "wood" | "rope"; quantity: number }[]) => ({ kind: "chest" as const, zone: 0, turn: way + Math.PI, x: spot.x + Math.sin(way) * 1.4 + Math.cos(way) * aside, z: spot.z + Math.cos(way) * 1.4 - Math.sin(way) * aside, items: things });
  await resume(page, { position: spot, inventory: [{ id: "stick", quantity: 2 }], stores: [box(1.1, [{ id: "wood", quantity: 3 }, { id: "rope", quantity: 1 }]), box(0, [{ id: "stone", quantity: 5 }])] });
  await expect(action).toContainText("Skrzynia 1/16");
  await page.screenshot({ path: `test-results/skrzynia-przy-drzewie-${info.project.name}.png` });
  await action.click();
  await page.locator("#box-open").click();
  await expect(page.locator("[data-key=out-stone-0]")).toBeVisible();
  // Rzecz trafia właśnie do niej, a do sąsiedniej przełącza się jednym dotknięciem.
  await page.locator("[data-key=in-stick-0]").click();
  await expect(page.locator("[data-key=out-stick-0]")).toBeVisible();
  await page.locator("[data-key=box-store0]").click();
  await expect(page.locator("[data-key=out-wood-0]")).toBeVisible();
  await page.locator("#panel-close").click();
  await expect(body).toHaveAttribute("data-lids", "2");
  expect(errors).toEqual([]);
});

test("krzak można połamać na patyki", async ({ page }, info) => {
  const errors = collectErrors(page), walker = createWalker(field, items);
  const bush = items.find((o) => { const at = { x: o.x, z: o.z + 0.9 }; return o.kind === "bush" && walker.arrival(at).x === at.x && !walker.nearest(at) && walker.bushAt(at)?.id === o.id; })!;
  await resume(page, { position: { x: bush.x, z: bush.z + 0.9 }, inventory: [] });
  await expect(page.locator("#action")).toContainText("Połam");
  await page.screenshot({ path: `test-results/krzak-${info.project.name}.png` });
  await page.locator("#action").click();
  await carries(page, "stick", undefined, 45_000);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.screenshot({ path: `test-results/polamany-krzak-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("gołą pięścią da się zranić spokojnego żółwia", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body");
  await page.goto("?heks=1&x=95&z=128&kat=0&godzina=11&stwor=turtle&dalej=1.4&spokoj");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await expect(body).toHaveAttribute("data-hand", "");
  // Żółw nie jest płochliwy, ale chodzi, więc cios pada w tej samej klatce, w której pojawia się przycisk.
  await page.evaluate(() => {
    const look = () => {
      const action = document.getElementById("action")!, verb = document.getElementById("action-verb")!.textContent!;
      if (!action.hidden && /Zaskocz|Uderz/.test(verb)) action.click();
      if (document.body.dataset.blood === "0") requestAnimationFrame(look);
    };
    look();
  });
  // Rana krwawi, a żółw ucieka. Tuszę sprawdzają testy zasad.
  await expect(body).not.toHaveAttribute("data-blood", "0", { timeout: 40_000 });
  await page.screenshot({ path: `test-results/zolw-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("muszla trzymana w ręce rozbija się o skałę na ostrze", async ({ page }, info) => {
  const errors = collectErrors(page), walker = createWalker(field, items);
  const spot = items.filter(({ kind }) => kind === "rock" || kind === "boulder").map((o) => ({ x: o.x, z: o.z + o.radius + 1 })).find((at) => walker.arrival(at).x === at.x && walker.arrival(at).z === at.z && walker.rockAt(at))!;
  await resume(page, { position: spot, inventory: [{ id: "shell", quantity: 1 }], hand: "shell" });
  await expect(page.locator("#action")).toContainText("Rozbij");
  await page.screenshot({ path: `test-results/muszla-${info.project.name}.png` });
  await page.locator("#action").click();
  await carries(page, "shellBlade", 1);
  await expect(page.locator("body")).toHaveAttribute("data-hand", "shellBlade");
  expect(errors).toEqual([]);
});

test("tykwa z dżungli: zjedzona zostawia naczynie na wodę", async ({ page }, info) => {
  const errors = collectErrors(page), home = zoneCenter(1), walker = createWalker(field, jungleItems), panel = page.locator("#panel");
  const spot = jungleItems.filter(({ kind }) => kind === "gourdVine").map(({ x, z }) => ({ x, z: z + 1 })).find((p) => jungleItems.find(({ id }) => id === walker.nearest(p)?.id)?.kind === "gourdVine")!;
  await open(page, `&heks=1&x=${spot.x - home.x}&z=${spot.z - home.z}&kat=0&godzina=11&spokoj`);
  await expect(page.locator("#action-verb")).toHaveText("Zbierz");
  await page.screenshot({ path: `test-results/tykwy-${info.project.name}.png` });
  await page.keyboard.press("KeyE");
  await expect(page.locator("#log")).toContainText(/tykwa/i, { timeout: 20_000 });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=pick-gourd]").click();
  await page.locator("[data-key=eat-gourd]").click();
  await expect(panel).toContainText("Naczynie z tykwy");
  expect(errors).toEqual([]);
});

test("plecy: duże narzędzie wisi na plecach i zamienia się miejscem z tym z ręki", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), panel = page.locator("#panel"), back = page.locator("[data-key=palm-back]");
  await resume(page, { inventory: [{ id: "axe", quantity: 1 }, { id: "bow", quantity: 1 }, { id: "stone", quantity: 3 }] });
  await page.locator("#bag-open").click();
  await page.locator("[data-key=pick-stone]").click();
  await expect(back).not.toHaveClass(/ready/);
  await page.locator("[data-key=pick-axe]").click();
  await expect(back).toHaveClass(/ready/);
  await back.click();
  await expect(back).toContainText("Siekiera");
  await expect(panel).toContainText("Plecak 2/");
  await page.locator("[data-key=pick-bow]").click();
  await page.locator("[data-key=palm-right]").click();
  await expect(panel).toContainText("Plecak 1/");
  await page.screenshot({ path: `test-results/plecy-${info.project.name}.png` });
  await page.locator("[data-key=unsling]").click();
  await expect(body).toHaveAttribute("data-hand", "axe");
  await expect(back).toContainText("Łuk");
  await back.click();
  await page.locator("[data-key=sling-off]").click();
  await expect(back).toContainText("duże narzędzie");
  await expect(panel).toContainText("Plecak 2/");
  for (const box of await page.locator(".grip button").evaluateAll((all) => all.map((b) => [b.getBoundingClientRect().height, b.getBoundingClientRect().right]))) { expect(box[0]).toBeGreaterThanOrEqual(44); expect(box[1]).toBeLessThanOrEqual(page.viewportSize()!.width); }
  expect(errors).toEqual([]);
});

test("dwie ręce: rzecz z plecaka trafia do właściwej dłoni i zwalnia miejsce", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), panel = page.locator("#panel");
  await resume(page, { inventory: [{ id: "axe", quantity: 1 }, { id: "woodShield", quantity: 1 }, { id: "stone", quantity: 3 }] });
  await page.locator("#bag-open").click();
  await expect(panel).toContainText("Plecak 3/");
  await page.locator("[data-key=pick-axe]").click();
  await expect(page.locator("[data-key=palm-right]")).toHaveClass(/ready/);
  await expect(page.locator("[data-key=palm-left]")).not.toHaveClass(/ready/);
  await page.locator("[data-key=palm-right]").click();
  await page.locator("[data-key=pick-woodShield]").click();
  await page.locator("[data-key=palm-left]").click();
  await expect(body).toHaveAttribute("data-hand", "axe");
  await expect(body).toHaveAttribute("data-offhand", "woodShield");
  await expect(panel).toContainText("Plecak 1/");
  await expect(page.locator("[data-key=pick-axe]")).toHaveCount(0);
  // Kamień pasuje do obu rąk, a schowana siekiera wraca do plecaka.
  await page.locator("[data-key=pick-stone]").click();
  for (const side of ["left", "right"]) await expect(page.locator(`[data-key=palm-${side}]`)).toHaveClass(/ready/);
  await page.locator("[data-key=palm-left]").click();
  await expect(body).toHaveAttribute("data-offhand", "stone");
  await page.locator("[data-key=pick-woodShield]").click();
  await page.locator("[data-key=palm-left]").click();
  await expect(body).toHaveAttribute("data-offhand", "woodShield");
  for (const height of await page.locator(".grip button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height))) expect(height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: `test-results/rece-${info.project.name}.png` });
  await page.locator("[data-key=hold-none-left]").click();
  await expect(body).toHaveAttribute("data-offhand", "");
  await expect(panel).toContainText("Plecak 2/");
  expect(errors).toEqual([]);
});

test("palisada: rysowanie po ziemi zostawia znacznik, a pale wkopuje się przy nim", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), box = page.viewportSize()!;
  await open(page, "&heks=1&x=95&z=128&kat=0&godzina=11&spokoj&mam=axe,wood,twine,hammer");
  await page.locator("#bag-open").click();
  await page.locator("#tab-craft").click();
  await page.locator('[data-key="group-defence"]').click();
  await page.locator('[data-key="draw-fence"]').click();
  await expect(page.locator("#fencing")).toBeVisible();
  expect((await page.locator("#fence-done").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(600);
  // Tuż przed postacią, która stoi na środku ekranu.
  await page.mouse.move(box.width * 0.2, box.height * 0.42);
  await page.mouse.down();
  for (const x of [0.35, 0.5, 0.65, 0.8]) { await page.mouse.move(box.width * x, box.height * 0.42, { steps: 4 }); await page.waitForTimeout(250); }
  await page.mouse.up();
  await expect(page.locator("#fence-text")).toContainText("odcin");
  await page.screenshot({ path: `test-results/palisada-rysunek-${info.project.name}.png` });
  await page.locator("#fence-done").click();
  await expect(page.locator("#log")).toContainText("Znacznik gotowy");
  await page.keyboard.press("KeyW", { delay: 500 });
  await expect(action).toContainText("Wkop pale", { timeout: 15_000 });
  await page.screenshot({ path: `test-results/palisada-znacznik-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("łóżko: pyta, czy się zdrzemnąć, i postać kładzie się na posłaniu", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), body = page.locator("body");
  await open(page, "&heks=1&x=95&z=128&kat=0&godzina=11&spokoj&lozka=cot");
  await expect(action).toContainText("Połóż się");
  await action.click();
  await expect(page.locator("#bed-text")).toContainText("zdrzemnąć");
  await page.locator("#bed-nap").click();
  await expect(body).toHaveAttribute("data-berth", "cot");
  await expect(action).toContainText("Wstań");
  await page.waitForTimeout(900);
  await page.screenshot({ path: `test-results/lozko-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Połóż się");
  expect(errors).toEqual([]);
});

test("kontener po sztormie: wchodzi się do środka, a odkręcona ściana znika i zostaje po niej dziura", async ({ page }, info) => {
  const errors = collectErrors(page), body = page.locator("body"), action = page.locator("#action"), land = createLand(7), { zone } = cratesAshore({ seed: 7, storms: 1, stormed: 9, day: 9 })[0]!, crate = findsOn(land, zone, scatterField(land, zone), { storms: 1, day: 9, stormed: 9 }).find(({ kind }) => kind === "seaCrate")!, { x: cx, z: cz } = zoneCenter(zone);
  const at = (from: { x: number; z: number }, to: { x: number; z: number }) => { const p = fromCrate(crate, from), q = fromCrate(crate, to); return `&heks=${zone}&x=${p.x - cx}&z=${p.z - cz}&kat=${(Math.atan2(p.x - q.x, p.z - q.z) * 180) / Math.PI}&godzina=11&poburzy&pogoda=sunny&spokoj&mam=wrench`; };
  const said = await recordLog(page);
  await open(page, at({ x: 1.2, z: 3.2 }, { x: 1.2, z: 0 }));
  await expect.poll(said, { timeout: 40_000 }).toContain("stoi kontener");
  await expect(action).toContainText("Ściana kontenera");
  await page.screenshot({ path: `test-results/kontener-${info.project.name}.png` });
  const bag = await body.getAttribute("data-bag");
  await action.click();
  await expect(body).not.toHaveAttribute("data-bag", bag!, { timeout: 45_000 });
  await expect.poll(said).toContain("Złom");
  await page.screenshot({ path: `test-results/kontener-dziura-${info.project.name}.png` });
  // Skrzynia w głębi otwiera się dopiero ze środka.
  await open(page, at({ x: -1.6, z: 0 }, { x: -4.5, z: 0 }));
  await expect(page.locator("#notice")).toContainText("Strefa fal");
  await page.screenshot({ path: `test-results/kontener-srodek-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("łopata w ręce: dołek na wodę, pogłębianie i picie", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), land = createLand(7), walker = createWalker(land, scatterField(land, 1)), { x: cx, z: cz } = zoneCenter(1);
  // Wolna polana z dala od morza, na której nic innego nie woła o uwagę.
  const spot = Array.from({ length: 1600 }, (_, i) => ({ x: cx + (i % 40) * 5 - 100, z: cz + Math.floor(i / 40) * 5 - 100 })).find((p) => land.shoreAt(p.x, p.z) > 45 && walker.arrival(p).x === p.x && !walker.nearest(p) && walker.storeSpot(p, { x: 0, z: -1 }, 1.4) !== null)!;
  const inventory: GameState["inventory"] = [{ id: "shovel", quantity: 1 }, { id: "stone", quantity: 13 }];
  await resume(page, { zone: 1, position: spot, hand: "shovel", inventory, thirst: 40, hunger: 90, stamina: 100 });
  await expect(action).toContainText("Dołek na wodę");
  await page.screenshot({ path: `test-results/kopanie-${info.project.name}.png` });
  await action.click();
  await stepUntilFree(page);
  await action.click();
  await expect(action).toContainText("Pogłęb", { timeout: 60_000 });
  await page.screenshot({ path: `test-results/dolek-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Studzienka 2/5", { timeout: 80_000 });
  await page.screenshot({ path: `test-results/studzienka-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Studzienka 1/5", { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("łom rozbiera budowlę, na którą patrzy gracz", async ({ page }, info) => {
  const errors = collectErrors(page), land = createLand(7), walker = createWalker(land, scatterField(land, 1)), { x: cx, z: cz } = zoneCenter(1);
  const spot = Array.from({ length: 1600 }, (_, i) => ({ x: cx + (i % 40) * 5 - 100, z: cz + Math.floor(i / 40) * 5 - 100 })).find((p) => land.shoreAt(p.x, p.z) > 45 && walker.arrival(p).x === p.x && walker.arrival(p).z === p.z && !walker.nearest(p))!;
  await resume(page, { zone: 1, position: spot, minute: 660, weather: "sunny", hand: "crowbar", inventory: [{ id: "crowbar", quantity: 1 }], buildings: [{ id: "workshop", zone: 1, x: spot.x, z: spot.z - 2.4, turn: 0 }] });
  await expect(page.locator("#fold")).toContainText("Rozbierz: warsztat");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/lom-${info.project.name}.png` });
  await page.locator("#fold").click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/lom-praca-${info.project.name}.png` });
  await expect(page.locator("#log")).toContainText("Rozebrane: Warsztat", { timeout: 20_000 });
  await expect(page.locator("#fold")).toBeHidden();
  expect(errors).toEqual([]);
});

test("stojak na skóry składa się, przenosi cieniem i rozstawia w nowym miejscu", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), land = createLand(7), walker = createWalker(land, scatterField(land, 1)), { x: cx, z: cz } = zoneCenter(1);
  const spot = Array.from({ length: 1600 }, (_, i) => ({ x: cx + (i % 40) * 5 - 100, z: cz + Math.floor(i / 40) * 5 - 100 })).find((p) => land.shoreAt(p.x, p.z) > 45 && walker.arrival(p).x === p.x && !walker.nearest(p) && [0, 1, 2, 3].every((i) => walker.spotProblem({ x: p.x + Math.sin(i * 1.57) * 2.3, z: p.z + Math.cos(i * 1.57) * 2.3 }, 0.9) === null))!;
  await resume(page, { zone: 1, position: spot, inventory: [{ id: "hammer", quantity: 1 }], buildings: [{ id: "rack", zone: 1, x: spot.x, z: spot.z - 2, turn: 0, hides: { count: 2, dried: 0 } }, { id: "spikes", zone: 1, x: spot.x + 2.4, z: spot.z, turn: 0 }] });
  // Bez młotka w ręce nie ma czym składać, więc nie ma też przycisku.
  await page.waitForTimeout(800);
  await expect(page.locator("#fold")).toBeHidden();
  await page.locator("#bag-open").click();
  await page.locator('#panel [data-key="pick-hammer"]').click();
  await page.locator('#panel [data-key="palm-right"]').click();
  await page.locator("#panel-close").click();
  const rack = () => page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!).state as GameState).buildings[0]!, SAVE_KEY);
  // Z dwóch rzeczy obok przycisk składa tę, na którą patrzy gracz, i ona świeci.
  const { width, height } = page.viewportSize()!, facing = (name: string) => expect(async () => {
    if (!(await page.locator("#fold").textContent())?.includes(name)) {
      await page.mouse.move(width * 0.5, height * 0.4);
      await page.mouse.down();
      await page.mouse.move(width * 0.5 + 70, height * 0.4, { steps: 4 });
      await page.mouse.up();
    }
    await expect(page.locator("#fold")).toContainText(name, { timeout: 700 });
  }).toPass({ timeout: 45_000 });
  await facing("Złóż: zaostrzone pale");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/swieca-pale-${info.project.name}.png` });
  await facing("Złóż: stojak na skóry");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/swieci-${info.project.name}.png` });
  await page.locator("#fold").click();
  await expect(action).toContainText("Rozstaw tu", { timeout: 45_000 });
  await expect(page.locator("#fold")).toBeHidden();
  // Odchodzi kawałek, a cień idzie z nim.
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(4000);
  await page.keyboard.up("KeyS");
  await stepUntilFree(page);
  await page.locator("#place-turn").click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/przenoszenie-${info.project.name}.png` });
  await action.click();
  await expect(page.locator("#log")).toContainText("Stoi w nowym miejscu", { timeout: 45_000 });
  await expect.poll(async () => Math.hypot((await rack()).x - spot.x, (await rack()).z - spot.z + 2), { timeout: 20_000 }).toBeGreaterThan(1.5);
  expect((await rack()).hides).toEqual({ count: 2, dried: 0 });
  await page.screenshot({ path: `test-results/przeniesiony-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

/** Adres, który stawia gracza w miejscu `from` wraku i każe mu patrzeć na `to`. */
const aboard = (kind: "ship" | "freighter" | "plane", zone: number) => {
  const wreck = scatterField(createLand(7), zone).find((o) => o.kind === kind)!, { x: cx, z: cz } = zoneCenter(zone);
  return (from: { x: number; z: number }, to: { x: number; z: number }) => { const p = fromHulk(wreck, from), q = fromHulk(wreck, to); return `&heks=${zone}&x=${p.x - cx}&z=${p.z - cz}&kat=${(Math.atan2(p.x - q.x, p.z - q.z) * 180) / Math.PI}&godzina=11&spokoj`; };
};
test("do kutra na plaży wchodzi się przez dziurę w burcie, a z dziobowej kabiny drabina prowadzi na pokład", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), at = aboard("ship", 5);
  await open(page, at({ x: -1.5, z: 9 }, { x: -1.5, z: 0 }));
  await page.screenshot({ path: `test-results/kuter-${info.project.name}.png` });
  // Po zaspie do ładowni.
  await page.keyboard.down("KeyW");
  await expect(action).toContainText("Konsola", { timeout: 40_000 });
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/kuter-w-srodku-${info.project.name}.png` });
  // Przez drzwi w grodzi do kabiny: otwierają się same, a za nimi czeka drabina.
  await open(page, at({ x: -3.4, z: 0 }, { x: -9, z: 0 }));
  await page.keyboard.down("KeyW");
  await expect(action).toContainText("Drabina", { timeout: 40_000 });
  await page.keyboard.up("KeyW");
  await expect(action).toContainText("Wejdź");
  await page.screenshot({ path: `test-results/drabina-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Zejdź");
  await page.waitForTimeout(700);
  await page.screenshot({ path: `test-results/poklad-${info.project.name}.png` });
  await action.click();
  await expect(action).toContainText("Wejdź");
  expect(errors).toEqual([]);
});
test("wrak samolotu i frachtowca: do kabiny prowadzą drzwi, a z ładowni schody na pokład", async ({ page }, info) => {
  const errors = collectErrors(page), plane = aboard("plane", 3), hold = aboard("freighter", 8), way = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
  await open(page, plane({ x: 9, z: 0 }, { x: 0, z: 0 }));
  await page.screenshot({ path: `test-results/samolot-${info.project.name}.png` });
  await open(page, plane({ x: -3.2, z: 0 }, { x: -9, z: 0 }));
  const before = await position(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => way(await position(page), before), { timeout: 40_000 }).toBeGreaterThan(2.6);
  await page.keyboard.up("KeyW");
  await page.screenshot({ path: `test-results/kabina-${info.project.name}.png` });
  await open(page, hold({ x: 3.2, z: -2 }, { x: 9, z: -2 }));
  const below = await position(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => way(await position(page), below), { timeout: 40_000 }).toBeGreaterThan(5);
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/frachtowiec-poklad-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("gwiazdy: nad morzem Orion i Gwiazda Polarna mają podpisy, a po opuszczeniu wzroku znikają", async ({ page }, info) => {
  const errors = collectErrors(page), stars = page.locator("#stars");
  await open(page, "&morze=home&kat=90&godzina=21.7&wgore=50&spokoj");
  await expect(stars).toContainText("Orion", { timeout: 20_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/orion-${info.project.name}.png` });
  const label = (await stars.boundingBox())!, button = (await page.locator("#action").boundingBox())!;
  expect(label.x + label.width <= button.x || label.y + label.height <= button.y).toBe(true);
  await open(page, "&morze=home&kat=0&godzina=4&dzien=9&wgore=20&spokoj");
  await expect(stars).toContainText("wskazuje północ", { timeout: 20_000 });
  await page.screenshot({ path: `test-results/polarna-${info.project.name}.png` });
  await open(page, "&morze=home&kat=0&godzina=4&dzien=9&spokoj");
  await page.waitForTimeout(1500);
  await expect(stars).toBeHidden();
  expect(errors).toEqual([]);
});

test("sprężarka: puste butle napełnia się prądem z panelu, a plecak pokazuje, ile mają powietrza", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), [x, z] = [slipway.x, slipway.z];
  // Kamień z plaży obok byłby bliżej niż sprężarka.
  const picked = lying.filter((one) => Math.hypot(one.x - x, one.z - z) < 6).map(({ id }) => idInZone(id));
  await resume(page, { position: slipway, minute: 700, gathered: { 0: picked }, inventory: [{ id: "airTank", quantity: 1, wear: 100 }, { id: "airTank", quantity: 1, wear: 40 }], buildings: [{ id: "compressor", zone: 0, x: x + 1.2, z, turn: 0.4 }, { id: "solar", zone: 0, x: x - 4, z, turn: 0, power: 80 }] });
  await expect(action).toContainText("Napełnij", { timeout: 45_000 });
  await expect(action).toContainText("Butle: 2");
  await page.screenshot({ path: `test-results/sprezarka-${info.project.name}.png` });
  await action.click();
  await expect(page.locator("#log")).toContainText("Napełnione butle: 2", { timeout: 45_000 });
  await page.locator("#bag-open").click();
  await page.locator(`#panel [data-key="pick-airTank"]`).click();
  await expect(page.locator(".picked")).toContainText("Powietrze: 120 s, 120 s");
  await page.screenshot({ path: `test-results/butle-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test("dźwięki: kroki słychać, a głośność zmienia się w menu i zostaje", async ({ page }) => {
  const errors = collectErrors(page), body = page.locator("body");
  await page.goto("./?heks=0&x=0&z=95&kat=0&godzina=10&spokoj");
  await expect(body).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await page.keyboard.press("Shift");
  await page.keyboard.down("KeyW");
  await expect(body).toHaveAttribute("data-sounds", /step/, { timeout: 20_000 });
  await page.keyboard.up("KeyW");
  await expect(body).toHaveAttribute("data-ambient", /leaves/, { timeout: 20_000 });
  await page.goto("./?menu&debug");
  const [volume, figure, nature, music] = [0, 1, 2, 3].map((n) => page.locator("#menu .volume").nth(n)) as [Locator, Locator, Locator, Locator];
  await expect(volume.locator("output")).toHaveText("70%", { timeout: 60_000 });
  for (let i = 0; i < 7; i++) await volume.getByRole("button", { name: "Ciszej" }).click();
  await expect(volume.locator("output")).toHaveText("wyłączone");
  await volume.getByRole("button", { name: "Głośniej" }).click();
  await page.reload();
  await expect(volume.locator("output")).toHaveText("10%", { timeout: 60_000 });
  // Ciszej robią się tylko kroki. Postać, przyroda i muzyka mają własne głośności.
  await expect(figure.locator("output")).toHaveText("70%");
  await expect(nature.locator("output")).toHaveText("70%");
  await page.screenshot({ path: `test-results/glosnosc-${test.info().project.name}.png` });
  await expect(music.locator("output")).toHaveText("50%");
  await expect(body).toHaveAttribute("data-music", "theme");
  for (let i = 0; i < 5; i++) await music.getByRole("button", { name: "Ciszej" }).click();
  await expect(music.locator("output")).toHaveText("wyłączone");
  await expect(body).toHaveAttribute("data-music", "");
  expect(errors).toEqual([]);
});

test("brudna woda: nabieranie na bagnie i mieszanie w beczce", async ({ page }, info) => {
  const errors = collectErrors(page), action = page.locator("#action"), panel = page.locator("#panel");
  await page.goto("?seed=7&heks=32&x=-56&z=-64&spokoj&mam=bucket&kat=0");
  await expect(action).toContainText("Brudna woda do pustych naczyń", { timeout: 45_000 });
  await page.screenshot({ path: `test-results/bagno-${info.project.name}.png` });
  await action.click();
  await expect(page.locator("body")).toHaveAttribute("data-bag", /dirtyWater/, { timeout: 20_000 });
  await expect(action).toBeHidden();
  await page.locator("#bag-open").click();
  await panel.locator('[data-key="tile-bucket-dirty"], [data-key*="bucket"]').first().click();
  await page.screenshot({ path: `test-results/bagno-plecak-${info.project.name}.png` });
  await expect(panel).toContainText("brudna woda");
  await expect(panel.locator('[data-key="eat-dirtyWater"]')).toHaveCount(0);

  await resume(page, { position: slipway, hand: "bottle", inventory: [{ id: "bottle", quantity: 1, foul: 1 }, { id: "dirtyWater", quantity: 2 }],
    stores: [{ kind: "woodBarrel", items: [{ id: "water", quantity: 5 }], zone: 0, x: slipway.x + 1.2, z: slipway.z, turn: 0 }] });
  await page.locator("#bag-open").click();
  await panel.locator('[data-key="mode-move"]').click();
  await panel.locator('[data-key="pour-held"]').click();
  await expect(panel.locator('[data-key="pour-held"]')).toContainText("Zepsuje pitną");
  await page.screenshot({ path: `test-results/brudna-beczka-${info.project.name}.png` });
  await panel.locator('[data-key="pour-held"]').click();
  await expect(panel).toContainText("Drewniana beczka 7/20");
  await expect(panel.locator('[data-key="sip"]')).toBeDisabled();
  expect(errors).toEqual([]);
});

test("noże z różnych materiałów leżą osobno, a warsztat ma listę do naprawy", async ({ page }, info) => {
  const errors = collectErrors(page), panel = page.locator("#panel");
  await resume(page, { position: slipway, inventory: [{ id: "knife", quantity: 1, wear: 80 }, { id: "knife", quantity: 1 }, { id: "knife", quantity: 1, wear: -100, make: "obsidian", apart: 1 }, { id: "knife", quantity: 1, wear: 60, make: "metal", apart: 2 }, { id: "axe", quantity: 1, wear: 70 }, { id: "metal", quantity: 1 }],
    buildings: [{ id: "workshop", zone: 0, x: slipway.x + 0.2, z: slipway.z + 2.3, turn: 3.4 }] });
  await page.locator("#bag-open").click();
  // Każdy z noży na wspólnym stosie ma własny przycisk do ręki.
  await panel.locator('[data-key="pick-knife"]').click();
  await expect(panel.locator('.picked [data-key^="grip-knife"]')).toHaveCount(2);
  await page.screenshot({ path: `test-results/noze-stos-${info.project.name}.png` });
  await panel.locator('[data-key="grip-knife-1"]').click();
  for (const name of ["Obsydianowy nóż", "Metalowy nóż"]) await expect(panel.locator(".tile", { hasText: name })).toHaveCount(1);
  await page.screenshot({ path: `test-results/noze-${info.project.name}.png` });
  await page.locator("#panel-close").click();
  await page.locator("#action").click();
  await expect(panel).toContainText("Do naprawy");
  await expect(panel.locator('[data-key="pack-knife-metal"]')).toContainText("Metalowy nóż");
  await page.screenshot({ path: `test-results/do-naprawy-${info.project.name}.png` });
  await expect(panel.getByRole("button", { name: "Napraw: Siekiera" })).toBeDisabled();
  await panel.getByRole("button", { name: "Napraw: Metalowy nóż" }).click();
  await carries(page, "metal", 0, 45_000);
  expect(errors).toEqual([]);
});
