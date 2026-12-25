import { FINDS } from "./tides";
import type { TurnResult } from "./effects";
import type { GameState } from "./state";
import { createRng } from "./rng";
import { isCoastal, zones } from "./data/zones";

// Kontenery, które wyrzuca sztorm. Leżą kilka dni, a potem fale zabierają je z całą zawartością. Gdzie dokładnie stoją, mówi `world/finds.ts`.

/** Kontener leży od `stays[0]` do `stays[1]` dni po burzy. Na wyspie, na której zaczyna gracz, jest po każdej burzy, na innych z szansą `odds` procent. */
export const CRATE = { stays: [2, 4] as const, odds: 55, inside: 2 };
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

/** Świt: fale zabierają stare kontenery razem ze skrzyniami, których gracz nie wyniósł na zewnątrz. */
export function washAway(turn: TurnResult): void {
  const { state } = turn;
  state.stores = state.stores.filter(({ washed }) => washed === undefined || washed > state.day);
  const today = cratesAshore(state), before = cratesAshore({ ...state, day: state.day - 1 });
  if (state.stormed !== state.day && before.some(({ zone }) => !today.some((one) => one.zone === zone))) turn.events.push({ type: "crateGone" });
}
