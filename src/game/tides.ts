import { ERUPTION, STORM } from "./data/balance";
import { randomInt, type TurnResult } from "./effects";
import type { GameState } from "./state";

// Co pojawia się na wyspach samo: rzeczy po burzy i spadające kokosy. Gdzie dokładnie leżą, mówi `world/finds.ts`.

/** Od tych numerów zaczynają się na każdym heksie rzeczy po ostatniej burzy, kokosy leżące pod palmami i te, które jeszcze wiszą. */
export const FINDS = { fronds: 16_000, storm: 17_000, sprouts: 18_000, rocks: 19_800, nuts: 19_900, hung: 19_950 } as const;
/** Krzaki. Po połamaniu nowy wyrasta gdzie indziej i widać, jak rośnie: po 2 albo 3 dniach jest mały, po 5 większy, a po tygodniu pełny. */
const bushes = ["bush", "berryBush", "redBerryBush", "wolfBerryBush"] as const;
export type Bush = (typeof bushes)[number];
export const isBush = (kind: unknown): kind is Bush => bushes.includes(kind as Bush);
/** Na ile dni przed pełnym wzrostem krzaczek wychodzi z ziemi i na ile jest już większy. */
export const BUSHES = { shows: [4, 5], bigger: 2 } as const;
/** Jak duży jest krzak w porównaniu z pełnym. */
export const bushSize = (left: number) => (left <= 0 ? 1 : left <= BUSHES.bigger ? 0.68 : 0.38);
/** Czy ta roślina jeszcze rośnie. Da się ją połamać, ale nic z niej nie ma. */
export const isYoung = ({ sprouts, day }: Pick<GameState, "sprouts" | "day">, zone: number, id: number): boolean => sprouts.some((one) => one.zone === zone && one.id === id && (one.full ?? 0) > day);
/** Grzyby lubią wilgoć: wyrastają przy rozlewiskach bagien i w głębi dżungli. */
export type Mushroom = "boleteRing" | "amanitaRing";
export const isMushroom = (kind: unknown): kind is Mushroom => kind === "boleteRing" || kind === "amanitaRing";
/** Rośliny, które po ścięciu wyrastają gdzie indziej. */
export type Roamer = "vine" | "bambooClump" | "agavePlant" | "aloePlant" | "guacoPlant" | "mintPatch" | "plantainPatch" | Mushroom | Bush;
export const isRoamer = (kind: unknown): kind is Roamer => roamers.has(kind as Roamer);
const roamers: ReadonlySet<Roamer> = new Set(["vine", "bambooClump", "agavePlant", "aloePlant", "guacoPlant", "mintPatch", "plantainPatch", "boleteRing", "amanitaRing", ...bushes]);
/** Skały po jednej erupcji mają `each` kolejnych numerów, a erupcje na zmianę `turns` miejsc na liście. */
export const ROCKS = { each: 10, turns: 10 } as const;
/** Tyle numerów mają na zmianę, a nowa wyrasta do `late` dni później, niż mówi `regrowDays`. */
export const SPROUTS = { ids: 1_800, late: 3 } as const;
/** Najwięcej kokosów z jednego heksu naraz. Każdy dojrzewa co `days` dni, spada między `falls` a dniem po nich, a brązowy jest na `ripe` dni przed spadnięciem. */
export const NUTS = { most: 11, usual: 8, days: 7, falls: [5, 8], ripe: 2 } as const;

/** Tyle miejsc na kokosy ma heks, gdy na wyspie jest więcej osób. */
export const NUT_SLOTS = FINDS.hung - FINDS.nuts;

/** Dzień, w którym zawiązuje się kolejny kokos z tego miejsca na liście. */
const budding = (slot: number, turn: number) => 1 + (turn - 1) * NUTS.days - (slot % NUTS.days);
/** Dzień, w którym spada. */
export const nutFall = (slot: number, turn: number) => budding(slot, turn) + NUTS.falls[0] + (Math.imul(slot * 31 + turn * 17 + 7, 2_654_435_761) >>> 9) % (NUTS.falls[1] - NUTS.falls[0] + 1);
/** Który to już kokos z tego miejsca na liście. Zero oznacza, że żaden jeszcze nie spadł. */
export function nutTurn(day: number, slot: number): number {
  let turn = Math.max(0, Math.floor((day - 1 + (slot % NUTS.days)) / NUTS.days) - 1);
  while (nutFall(slot, turn + 1) <= day) turn++;
  return turn;
}
/** Liście pod palmami: najwyżej `most` na heksie, a każdy zmienia miejsce co `days` dni, żeby codziennie spadał jakiś nowy. */
export const FRONDS = { most: 380, share: 0.3, days: 4 } as const;
export const frondTurn = (day: number, slot: number) => Math.floor((day + slot) / FRONDS.days);
/** Jaki jest kokos, który wisi na palmie i spadnie jako następny. Null, gdy jeszcze go nie ma. */
export function nutState(day: number, slot: number): "green" | "ripe" | null {
  const next = nutTurn(day, slot) + 1;
  return day < budding(slot, next) ? null : day >= nutFall(slot, next) - NUTS.ripe ? "ripe" : "green";
}

/**
 * Jedzenie na wspólnej wyspie: każda następna osoba dokłada `each` tego, co jest dla jednej, ale najwyżej o `step` na dobę,
 * więc nic nie wyrasta nagle. Tak samo powoli wraca do dawnej ilości, gdy ktoś odejdzie. `keeps` to pamiętane dni: tyle żyje kokos.
 */
export const CROWD = { each: 0.8, step: 0.2, keeps: 20 } as const;
/** Ile razy więcej jest dziś jedzenia niż dla jednej osoby. */
export const shareOf = ({ plenty }: Pick<GameState, "plenty">): number => plenty?.[0] ?? 1;
/** Świt na wspólnej wyspie: jedzenia przybywa albo ubywa o jeden krok. */
export function fillIsle({ state }: TurnResult): void {
  if (!state.castaways) return;
  const now = shareOf(state), aim = 1 + CROWD.each * (state.castaways - 1), next = aim > now ? Math.min(aim, now + CROWD.step) : Math.max(aim, now - CROWD.step);
  state.plenty = [Math.round(next * 100) / 100, ...(state.plenty ?? [1])].slice(0, CROWD.keeps);
}
/** Ile razy więcej kokosów mogło się zawiązać, zanim spadł ten jeden. Dzięki temu nowe najpierw dojrzewają na palmie, a te, które już wiszą, nie znikają. */
export function nutShare(plenty: readonly number[] | undefined, day: number, slot: number, turn: number): number {
  if (!plenty) return 1;
  let most = 0;
  for (let when = budding(slot, turn); when <= Math.min(day, nutFall(slot, turn)); when++) most = Math.max(most, plenty[day - when] ?? 1);
  return most || 1;
}

/** Świt: spada kilka nowych kokosów, a po burzy na plażach i w lesie leżą nowe rzeczy zamiast poprzednich. */
export function dropFinds(turn: TurnResult, stormy: boolean): void {
  const { state } = turn, fallen = new Set(Array.from({ length: state.plenty ? NUT_SLOTS : NUTS.most }, (_, i) => i).filter((i) => nutTurn(state.day, i) !== nutTurn(state.day - 1, i)).map((i) => FINDS.nuts + i));
  if (stormy) { state.storms++; state.stormed = state.day; }
  const fresh = (id: number) => id >= FINDS.fronds && id < FINDS.fronds + FRONDS.most && frondTurn(state.day, id - FINDS.fronds) !== frondTurn(state.day - 1, id - FINDS.fronds);
  for (const [key, ids] of Object.entries(state.gathered)) {
    // Kokos strącony wcześniej już nie spadnie, więc jego miejsce pod palmą od razu jest puste.
    const early = [...fallen].filter((id) => ids.includes(id - FINDS.nuts + FINDS.hung));
    const left = ids.filter((id) => !fresh(id) && !fallen.has(id) && !fallen.has(id - FINDS.hung + FINDS.nuts) && !(stormy && id >= FINDS.storm && id < FINDS.sprouts));
    if (left.length < ids.length) state.gathered[Number(key)] = [...left, ...early];
  }
  if (stormy) turn.events.push({ type: "stormPassed" });
}

/** Dzień pierwszej burzy. Nie przesuwa generatora losowego, więc świat z tego samego seeda się nie zmienia. */
export const firstStorm = (seed: number) => STORM.first + (seed % 3);
/** Po burzy wiadomo już, kiedy przyjdzie następna. */
export function planStorm(turn: TurnResult): void {
  const { state } = turn;
  if (state.weather === "storm") state.stormDay = state.day + randomInt(turn, STORM.every[0], STORM.every[1]);
}
/** Jutro burza: wiatr i chmury widać już dziś. */
export const isBrewing = ({ stormDay, day, weather }: GameState) => stormDay === day + 1 && weather !== "storm";

/** Wulkan ucichł: na wyspach stygną nowe obsydianowe skały. Ich miejsca liczy `world/finds.ts`. */
export function coolRocks({ state }: TurnResult): void {
  const id = ((state.eruptions.at(-1)?.id ?? -1) + 1) % ROCKS.turns;
  forgetRocks(state, id);
  state.eruptions = [...state.eruptions.filter((one) => one.id !== id), { id, day: state.day }];
}
/** Świt: najstarsze skały całkiem zarosły. */
export function buryRocks({ state }: TurnResult): void {
  const old = state.eruptions.filter(({ day }) => state.day - day >= ERUPTION.gone);
  if (old.length === 0) return;
  for (const { id } of old) forgetRocks(state, id);
  state.eruptions = state.eruptions.filter((one) => !old.includes(one));
}
/** Rozbite skały zwalniają numery dla następnych. */
function forgetRocks(state: GameState, turn: number): void {
  const from = FINDS.rocks + turn * ROCKS.each;
  for (const [key, ids] of Object.entries(state.gathered)) if (ids.some((id) => id >= from && id < from + ROCKS.each)) state.gathered[Number(key)] = ids.filter((id) => id < from || id >= from + ROCKS.each);
}
