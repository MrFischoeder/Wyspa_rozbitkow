import { everyZone, SPECIAL, type BiomeId } from "./data/zones";
import { createRng } from "./rng";
import type { GameState } from "./state";

// Agawa w nowym świecie rośnie tylko na jednej wyspie i nigdy nie stoi stale w tym samym miejscu. Trzeba chodzić i szukać.

/** `spots` to miejsca, w których może wyrosnąć, `stand` to ile krzaków stoi naraz, a nowy wyrasta od `back[0]` do `back[1]` dni po ścięciu. */
export const AGAVE = { spots: 50, stand: 15, back: [1, 2] } as const;
/** Od tego numeru zaczynają się na heksach miejsca na agawę. */
export const AGAVE_IDS = 16_500;
/** Lubi słońce, więc omija dżunglę i bagna. */
const shady: ReadonlySet<BiomeId> = new Set(["jungle", "swamp", "glowwood"]);
export const agaveZones: readonly number[] = everyZone.flatMap(({ island, biome }, id) => (island === SPECIAL.agave && !shady.has(biome) ? [id] : []));
const spots = Array.from({ length: AGAVE.spots }, (_, i) => ({ zone: agaveZones[i % agaveZones.length]!, id: AGAVE_IDS + i, kind: "agavePlant" as const }));
export const isAgaveSpot = (id: number): boolean => id >= AGAVE_IDS && id < AGAVE_IDS + AGAVE.spots;

/** Krzaki, które stoją na początku gry. Nie przesuwa generatora losowego gry. */
export function firstAgave(seed: number): GameState["sprouts"] {
  const rng = createRng(seed * 61 + 5_077), left = [...spots];
  return Array.from({ length: AGAVE.stand }, () => left.splice(Math.floor(rng() * left.length), 1)[0]!);
}

/** Nowy krzak w losowym miejscu, z którego dawno nic nie zerwano. `pick` losuje liczbę mniejszą od podanej. */
export function growAgave(state: GameState, pick: (count: number) => number): void {
  const standing = new Set(state.sprouts.filter(({ kind }) => kind === "agavePlant").map(({ id }) => id)), empty = spots.filter(({ id }) => !standing.has(id));
  let free = empty.filter(({ zone, id }) => !state.gathered[zone]?.includes(id));
  if (free.length === 0) {
    // Zerwano już wszędzie, więc wyspa zaczyna od nowa.
    for (const zone of agaveZones) if (state.gathered[zone]) state.gathered[zone] = state.gathered[zone]!.filter((id) => !isAgaveSpot(id));
    free = empty;
  }
  const next = free[pick(free.length)];
  if (next) state.sprouts.push({ ...next });
}
