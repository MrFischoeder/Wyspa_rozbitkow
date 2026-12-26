import type { ItemId } from "./data/items";
import { crops, isSown, sown, WELL, type CropId } from "./data/crops";
import { DRINK_THIRST, WORK } from "./data/balance";
import { fillPots } from "./actions";
import { isRipe, isRainy } from "./growth";
import { vessels } from "./data/liquids";
import { drawFrom, isWell, portionsIn } from "./wells";
import type { Building, GameState } from "./state";
import { addItem, changeStat, countItem, isNear, portions, removeItem, takeTurn, waterIn, type TurnResult } from "./turn";

// Grządki i studnia. Rośliny rosną o świcie (`growGarden` w `growth.ts`), a podlewać trzeba je codziennie, chyba że pada.

const bedsNear = (state: GameState): Building[] => state.buildings.filter((one) => one.id === "bed" && isNear(state, one));
/** Uprawy, które gracz ma przy sobie i może posadzić. */
export const plantable = (state: GameState): CropId[] => sown.filter((id) => countItem(state, id) > 0);
export const emptyBed = (state: GameState): number => state.buildings.findIndex((one) => one.id === "bed" && !one.crop && isNear(state, one));
/** Czy jest co podlać: suchą, jeszcze niedojrzałą roślinę obok. */
export const isThirsty = ({ crop }: Building): boolean => crop !== undefined && !crop.watered && !isRipe(crop);
/** Naczynie z wodą trzymane w którejś ręce: tylko z niego podlewa się grządki. */
export const canInHand = (state: GameState): ItemId | null => [state.hand, state.offhand].find((id) => id !== null && id in vessels && portions(waterIn(state.inventory, id, countItem(state, id))) > 0) ?? null;

/** Sadzi roślinę w grządce. Kompost, jeśli gracz go ma, trafia do ziemi od razu. */
export function plant(state: GameState, index: number, kind: ItemId): TurnResult {
  return takeTurn(state, { work: WORK.garden }, (turn) => {
    const bed = turn.state.buildings[index];
    if (state.sailing !== null || state.site !== null || bed?.id !== "bed" || bed.crop || !isNear(state, bed)) return "notHere";
    if (!isSown(kind) || !removeItem(turn, kind, 1)) return "missingItem";
    const compost = removeItem(turn, "compost", 1);
    bed.crop = { kind, grown: 0, watered: isRainy(state), ...(compost && { compost }) };
    turn.events.push({ type: "planted", kind, compost });
  });
}

/** Jedna porcja wody z naczynia w ręce wystarcza na wszystkie grządki obok. */
export function waterBeds(state: GameState): TurnResult {
  return takeTurn(state, { work: WORK.garden }, (turn) => {
    if (state.sailing !== null || state.site !== null) return "notHere";
    const dry = bedsNear(turn.state).filter(isThirsty);
    if (dry.length === 0) return "notHere";
    // Najpierw idzie brudna woda z bagna, bo do picia i tak się nie nadaje.
    const can = canInHand(state);
    if (!can || !removeItem(turn, waterIn(state.inventory, can, countItem(state, can), true).dirtyWater ? "dirtyWater" : "water", 1)) return "needsWater";
    for (const { crop } of dry) crop!.watered = true;
    turn.events.push({ type: "bedsWatered", count: dry.length });
  });
}

export function harvest(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: WORK.garden }, (turn) => {
    const bed = turn.state.buildings[index];
    if (state.sailing !== null || state.site !== null || !bed?.crop || !isRipe(bed.crop) || !isNear(state, bed)) return "notHere";
    const { kind } = bed.crop, quantity = crops[kind].yields;
    delete bed.crop;
    if (!addItem(turn, kind, quantity)) return "inventoryFull";
    turn.events.push({ type: "itemFound", itemId: kind, quantity });
  });
}

/** Picie ze studni i napełnianie naczyń. W dołku ubywa wody, a studnia z wiadrem ma jej zawsze dość, tylko wiadro długo jedzie na dno. */
export function drinkFromWell(state: GameState, index: number): TurnResult {
  return takeTurn(state, { work: state.buildings[index]?.id === "well" ? WELL.bucket : WELL.scoop }, (turn) => {
    const well = turn.state.buildings[index];
    if (state.sailing !== null || state.site !== null || !well || !isWell(well.id) || !isNear(state, well)) return "notHere";
    if (portionsIn(well) < 1) return "wellEmpty";
    const thirst = changeStat(turn, "thirst", DRINK_THIRST);
    if (thirst >= 1) drawFrom(well, 1);
    turn.events.push({ type: "drank", thirst });
    drawFrom(well, fillPots(turn, portionsIn(well)));
  });
}
