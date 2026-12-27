import { drawWater } from "./actions";
import { COLLECTOR, WORK } from "./data/balance";
import { crops, WELL, WELLS } from "./data/crops";
import { items, type ItemId } from "./data/items";
import { HIDES } from "./data/carcasses";
import { buildings } from "./data/recipes";
import { SIZE } from "./data/sizes";
import { isTrap, preys, TRAPPING, traps } from "./data/traps";
import { planCraft } from "./crafting";
import { canInHand, drinkFromWell, harvest, isThirsty, plant, plantable, waterBeds } from "./garden";
import { isRipe } from "./growth";
import { hangable, hangHides, takeHides } from "./hides";
import { needsList } from "./parts";
import { isDry as isCured } from "./rot";
import type { Building, GameState } from "./state";
import { isSet } from "./trapping";
import { baitFor, baitTrap, emptyTrap, mendTrap } from "./traps";
import { countOwned, craftSeconds, waterRoom, type TurnResult } from "./turn";
import { hoursToDrink, isWell, portionsIn } from "./wells";

// Codzienne prace przy budowlach obozu: co proponuje duży przycisk i co z tego wynika. To samo w zwykłej grze i na wspólnej wyspie.

export const choreIds = ["sow", "water", "harvest", "well", "rain", "hang", "unhang", "haul", "mendTrap", "bait"] as const;
export interface Chore { what: (typeof choreIds)[number]; index: number; /** Co posadzić. */ kind?: ItemId }
/** `dig` to kopanie studni, czyli zwykła receptura. Bez niczego gracz wybiera nasiona w plecaku. */
export interface Offer { verb: string; detail: string; chore?: Chore; dig?: "waterHole" | "dugWell" | "well" }

/** Z tylu metrów od brzegu budowli da się przy niej pracować. */
const AT = 1.8;
const nearest = (state: GameState, fits: (one: Building) => boolean): { one: Building; index: number } | null => {
  const me = state.position;
  if (!me) return null;
  return state.buildings.map((one, index) => ({ one, index, away: Math.hypot(one.x - me.x, one.z - me.z) })).filter(({ one, away }) => fits(one) && away < SIZE[one.id] + AT).sort((a, b) => a.away - b.away)[0] ?? null;
};

/** Grządka, przy której stoi gracz: zbiory, podlewanie albo sadzenie. */
export function gardenOffer(state: GameState): Offer | null {
  const near = nearest(state, ({ id }) => id === "bed");
  if (!near) return null;
  const { one: bed, index } = near, { crop } = bed;
  if (!crop) {
    const seeds = plantable(state), [first] = seeds;
    return first ? { verb: "Posadź", detail: seeds.length > 1 ? "Wybierz, co ma rosnąć" : crops[first].name, ...(seeds.length === 1 && { chore: { what: "sow", index, kind: first } }) } : null;
  }
  if (isRipe(crop)) return { verb: "Zbierz", detail: `${crops[crop.kind].name} × ${crops[crop.kind].yields}`, chore: { what: "harvest", index } };
  return isThirsty(bed) && canInHand(state) ? { verb: "Podlej", detail: "Wszystkie grządki obok", chore: { what: "water", index } } : null;
}

/** Kopanie z łopatą w ręce: nowy dołek, a przy gotowym następna, głębsza studnia. */
export function digOffer(state: GameState, id: "waterHole" | "dugWell" | "well"): Offer & { ready: boolean } {
  const plan = planCraft(state, id), wants = needsList(plan.missing).map(([one, count]) => `${items[one].icon} ${items[one].name.toLowerCase()} ${count}`).join(", ");
  return { ready: !wants && !plan.tools.length, verb: id === "waterHole" ? "Kop" : "Pogłęb", detail: wants ? `${buildings[id].name}, brakuje: ${wants}` : `${buildings[id].name} · ${Math.round(craftSeconds(id, plan.work))} s`, dig: id };
}
/** Studnie przy graczu: picie, a z łopatą w ręce pogłębianie. */
export function wellOffer(state: GameState): Offer | null {
  const near = nearest(state, ({ id }) => isWell(id));
  if (!near) return null;
  const { one, index } = near, deeper = state.hand === "shovel" && one.id !== "well" ? digOffer(state, one.id === "waterHole" ? "dugWell" : "well") : null, left = portionsIn(one);
  if (deeper?.ready) return deeper;
  const deep = one.id === "well", drinks = state.thirst < 95 || waterRoom(state) > 0;
  if (deeper && !(left > 0 && drinks)) return deeper;
  return { verb: waterRoom(state) ? "Nabierz" : "Pij", detail: `${buildings[one.id].name}${deep ? "" : left ? ` ${left}/${WELLS[one.id as "dugWell"].holds}` : `: pusto, woda za ${Math.max(1, Math.ceil(hoursToDrink(one)))} godz.`}`, chore: { what: "well", index } };
}
/** Zbieracz, w którym jest deszczówka. */
export function rainOffer(state: GameState): Offer | null {
  const near = nearest(state, ({ id, water }) => id === "collector" && (water ?? 0) > 0);
  return near && { verb: waterRoom(state) ? "Nabierz" : "Pij", detail: `Deszczówka ${near.one.water}/${COLLECTOR.holds}`, chore: { what: "rain", index: near.index } };
}

/** Stojak przy graczu: zdjęcie suchych skór albo powieszenie oczyszczonych. */
export function rackOffer(state: GameState): Offer | null {
  const near = nearest(state, ({ id }) => id === "rack");
  if (!near) return null;
  const { one, index } = near, count = hangable(state, index);
  if (isCured(one)) return { verb: "Zdejmij", detail: `Suche skóry × ${one.hides!.count}`, chore: { what: "unhang", index } };
  return count > 0 ? { verb: "Powieś", detail: `Skóry × ${count}`, chore: { what: "hang", index } } : null;
}

/** Pułapka, przy której stoi gracz: zdobycz, naprawa albo przynęta. */
export function trapOffer(state: GameState): Offer | null {
  const near = nearest(state, ({ id }) => isTrap(id));
  if (!near || !isSet(near.one)) return null;
  const { one: { id, trap }, index } = near, { uses, mend } = traps[id], bait = baitFor(state, index), ready = needsList(mend).every(([item, count]) => countOwned(state, item) >= count);
  const detail = `${buildings[id].name} · ${trap.left}/${uses}`;
  if (trap.prey) return { verb: "Zabierz", detail: `${preys[trap.prey].icon} ${preys[trap.prey].name}`, chore: { what: "haul", index } };
  if (trap.left <= 0 || (ready && trap.left * 2 <= uses)) return { verb: "Napraw", detail: ready ? detail : needsList(mend).map(([item, count]) => `${items[item].icon} ${items[item].name.toLowerCase()} ${countOwned(state, item)}/${count}`).join(", "), chore: { what: "mendTrap", index } };
  return bait ? { verb: "Zanęć", detail: `${items[bait].icon} ${detail}`, chore: { what: "bait", index } } : null;
}

/** Napis przy pracy i jej wysiłek. */
export function choreWork(state: GameState, { what, index }: Chore): { text: string; work: number } {
  switch (what) {
    case "sow": return { text: "Sadzisz", work: WORK.garden };
    case "water": return { text: "Podlewasz", work: WORK.garden };
    case "harvest": return { text: "Zbierasz", work: WORK.garden };
    case "well": return state.buildings[index]?.id === "well" ? { text: "Spuszczasz wiadro", work: WELL.bucket } : { text: "Nabierasz wodę", work: WELL.scoop };
    case "rain": return { text: waterRoom(state) ? "Nabierasz wodę" : "Pijesz", work: WORK.drink };
    case "hang": return { text: "Wieszasz skóry", work: HIDES.work };
    case "unhang": return { text: "Zdejmujesz skóry", work: HIDES.work };
    case "haul": return { text: "Zabierasz zdobycz", work: TRAPPING.work };
    case "mendTrap": return { text: "Naprawiasz pułapkę", work: TRAPPING.work };
    case "bait": return { text: "Zakładasz przynętę", work: TRAPPING.work };
  }
}
export function doChore(state: GameState, { what, index, kind }: Chore): TurnResult {
  switch (what) {
    case "sow": return plant(state, index, kind ?? "stick");
    case "water": return waterBeds(state);
    case "harvest": return harvest(state, index);
    case "well": return drinkFromWell(state, index);
    case "rain": return drawWater(state, index);
    case "hang": return hangHides(state, index);
    case "unhang": return takeHides(state, index);
    case "haul": return emptyTrap(state, index);
    case "mendTrap": return mendTrap(state, index);
    case "bait": return baitTrap(state, index);
  }
}
