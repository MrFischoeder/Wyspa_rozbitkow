import { FINDS } from "./tides";
import type { TurnResult } from "./effects";
import type { Ashore, GameState } from "./state";
import { createRng } from "./rng";
import { isCoastal, zones } from "./data/zones";

// Kontenery, które wyrzuca sztorm. Leżą kilka dni, a potem fale zabierają je z całą zawartością. Gdzie dokładnie stoją, mówi `world/finds.ts`.

/** Kontener leży od `stays[0]` do `stays[1]` dni po burzy. Na wyspie, na której zaczyna gracz, jest po każdej burzy, na innych z szansą `odds` procent. */
export const CRATE = { stays: [2, 4] as const, odds: 55, inside: 2, /** Tyle metrów od wszystkiego, co zbudował gracz. Gdy na plaży nie ma tyle wolnego miejsca, wystarczy druga liczba. */ apart: [30, 15] as const, /** Połowa długości i szerokości strefy, z której fale zabierają wszystko: kontener i półtora metra dookoła. */ zone: { long: 6.3, wide: 3.5 } };
/** Numery w `gathered` jednego heksu: sam kontener, rzeczy w środku, części do odkręcenia i ściany. Burza zwalnia je razem z innymi znaleziskami. */
export const CRATE_IDS = { body: FINDS.storm + 500, loot: FINDS.storm + 501, parts: FINDS.storm + 510, walls: FINDS.storm + 540, end: FINDS.storm + 700 } as const;

/** Kontenery, które leżą dziś na plażach: heks i dzień, w którym o świcie zabiorą je fale. */
export function cratesAshore({ seed, storms, stormed, day }: Pick<GameState, "seed" | "storms" | "stormed" | "day">): { zone: number; goes: number }[] {
  if (stormed === undefined || day < stormed || day >= stormed + CRATE.stays[1]) return [];
  const found: { zone: number; goes: number }[] = [];
  for (const island of new Set(zones.map((one) => one.island))) {
    const rng = createRng(seed * 61 + storms * 7_727 + island * 389 + 3), beaches = zones.flatMap((one, id) => (one.island === island && isCoastal(id) ? [id] : []));
    const lucky = rng() * 100 < CRATE.odds || island === 0, zone = beaches[Math.floor(rng() * beaches.length)], goes = stormed + CRATE.stays[0] + Math.floor(rng() * (CRATE.stays[1] - CRATE.stays[0] + 1));
    if (lucky && zone !== undefined && day < goes) found.push({ zone, goes });
  }
  return found;
}
/** Dzień, w którym przepadnie skrzynia otwarta w kontenerze. Zero, gdy ta rzecz nie leży w kontenerze. */
export const tideOf = (state: GameState, zone: number, id: number): number => (id >= CRATE_IDS.loot && id < CRATE_IDS.parts ? cratesAshore(state).find((one) => one.zone === zone)?.goes ?? 0 : 0);

/** Czy miejsce leży w strefie kontenera. */
export function inTideZone(crate: Pick<Ashore, "x" | "z" | "turn">, p: { x: number; z: number }): boolean {
  const dx = p.x - crate.x, dz = p.z - crate.z, cos = Math.cos(crate.turn), sin = Math.sin(crate.turn);
  return Math.abs(dx * cos - dz * sin) < CRATE.zone.long && Math.abs(dx * sin + dz * cos) < CRATE.zone.wide;
}
/** Zapamiętuje, gdzie mapa postawiła kontener, bo same zasady tego nie wiedzą. */
export function noteCrate(state: GameState, zone: number, { x, z, turn }: Pick<Ashore, "x" | "z" | "turn">): GameState {
  const goes = cratesAshore(state).find((one) => one.zone === zone)?.goes, known = state.ashore ?? [];
  if (goes === undefined || known.some((one) => one.zone === zone && one.storm === state.storms)) return state;
  return { ...state, ashore: [...known, { zone, x, z, turn, storm: state.storms, goes }] };
}
/** Miejsca wszystkiego, co postawił gracz: budowle, domy, pojemniki i tratwy. */
export const builtPlaces = ({ buildings = [], houses = [], stores = [], boats = [] }: Partial<Pick<GameState, "buildings" | "houses" | "stores" | "boats">>): { x: number; z: number }[] =>
  [...buildings, ...houses.map(({ place }) => place), ...stores.filter(({ washed }) => washed === undefined), ...boats];
/** Kontener, w którego strefie jest to miejsce. */
export const crateAround = (state: Pick<GameState, "ashore" | "storms" | "day">, p: { x: number; z: number }) => state.ashore?.find((one) => one.storm === state.storms && one.goes > state.day && inTideZone(one, p));

/** Świt: fale zabierają stare kontenery razem ze wszystkim, co leży w ich strefie. Co gracz wyniósł dalej, zostaje na zawsze. */
export function washAway(turn: TurnResult): void {
  const { state } = turn;
  state.stores = state.stores.filter(({ washed }) => washed === undefined || washed > state.day);
  let lost = 0;
  const gone = (state.ashore ?? []).filter(({ storm, goes }) => storm !== state.storms || goes <= state.day);
  if (gone.length > 0) {
    const dry = (p: { x: number; z: number; site?: number | null }) => { const swept = (p.site ?? null) === null && gone.some((crate) => inTideZone(crate, p)); if (swept) lost++; return !swept; };
    // Segment masztu jest za ciężki dla fal, a bez niego nie da się skończyć gry.
    state.stores = state.stores.filter((one) => one.kind === "girder" || dry(one));
    state.dropped = state.dropped.filter(dry);
    state.buildings = state.buildings.filter(dry);
    const left = state.ashore!.filter((one) => !gone.includes(one));
    if (left.length > 0) state.ashore = left;
    else delete state.ashore;
  }
  const today = cratesAshore(state), before = cratesAshore({ ...state, day: state.day - 1 });
  if (gone.length > 0 || (state.stormed !== state.day && before.some(({ zone }) => !today.some((one) => one.zone === zone)))) turn.events.push({ type: "crateGone", lost });
}
