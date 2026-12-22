import { randomEvents } from "./data/randomEvents";
import { zoneAt } from "./data/zones";
import { chance, changeStat, damage, findItem, randomInt, type TurnResult } from "./turn";

/** Losowe wydarzenia po ruchu i szukaniu. Każde losowane jest osobno. */
export function triggerRandomEvents(turn: TurnResult): void {
  const { biome } = zoneAt(turn.state.zone);
  for (const { id, biomes, chance: percent, effect } of randomEvents) {
    if (turn.state.status !== "playing") return;
    if (biomes && !biomes.includes(biome)) continue;
    if (!chance(turn, percent)) continue;

    turn.events.push({ type: "randomEvent", id });
    switch (effect.kind) {
      case "oneOf": {
        const item = effect.items[randomInt(turn, 0, effect.items.length - 1)];
        if (item) findItem(turn, item, 1);
        break;
      }
      case "items":
        findItem(turn, effect.id, randomInt(turn, effect.min, effect.max));
        break;
      case "damage":
        damage(turn, randomInt(turn, effect.min, effect.max), "animal");
        break;
      case "thirst":
        turn.events.push({ type: "drank", thirst: changeStat(turn, "thirst", effect.amount) });
        break;
    }
  }
}
