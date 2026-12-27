import { CAMP_RANGE } from "../game/data/balance";
import { SHOOTING } from "../game/data/ranged";
import { burns } from "../game/effects";
import { isLit } from "../game/power";
import type { GameState } from "../game/state";
import type { Point } from "./hex";

// Miejsca, do których dzikie zwierzęta nie podchodzą: palący się ogień, lampa i pochodnia wbita w ziemię.

/** Tyle metrów od ognia zwierzęta trzymają się z daleka. */
const HAVEN = 7;
export const havensOf = (state: GameState): (Point & { reach: number })[] => [
  ...state.buildings.filter(burns).map(({ x, z }) => ({ x, z, reach: HAVEN })),
  ...state.buildings.filter((one) => isLit(state, one)).map(({ x, z }) => ({ x, z, reach: CAMP_RANGE })),
  ...state.dropped.filter(({ burns, site }) => burns && site === null).map(({ x, z }) => ({ x, z, reach: SHOOTING.scares })),
];
