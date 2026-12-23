import { ERUPTION } from "./data/balance";
import { SHOOTING } from "./data/ranged";
import type { Dropped, GameState } from "./state";
import { chance, damage, houseCover, takeTurn, type TurnResult } from "./turn";

// Kamienie z wulkanu: kogo ranią i co po nich zostaje. Gdzie i kiedy spadają, liczy `src/world/fallout.ts`.

/** Czy gracza chroni przed kamieniami dach, skała albo woda nad głową. Dach stacji badawczej zna tylko świat. */
export const isCovered = (state: GameState) => state.site !== null || state.dive !== null || houseCover(state) !== null;

/** Kamień spadł tyle metrów od gracza. `spot` to miejsce na ziemi, na którym czasem zostaje coś do podniesienia. */
export function rockLands(state: GameState, away: number, spot: Omit<Dropped, "itemId"> | null = null): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const { direct, near } = ERUPTION.hit, amount = isCovered(state) ? 0 : away < direct.within ? direct.damage : away < near.within ? near.damage : 0;
    damage(turn, amount, "eruption");
    const raft = turn.state.sailing === null ? undefined : turn.state.boats[turn.state.sailing];
    // Kamień z nieba uszkadza tratwę, ale jej nie zatapia.
    if (raft && amount > 0 && raft.hull > 1) {
      const lost = Math.min(raft.hull - 1, amount);
      raft.hull -= lost;
      turn.events.push({ type: "boatHit", amount: Math.round(lost), hull: raft.hull });
    }
    if (!spot || turn.state.status !== "playing" || !chance(turn, ERUPTION.leaves)) return;
    turn.state.dropped = [...turn.state.dropped, { ...spot, itemId: chance(turn, ERUPTION.obsidian) ? "obsidian" as const : "stone" as const }].slice(-SHOOTING.lying);
  });
}
