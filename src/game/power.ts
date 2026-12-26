import { drawFrom, portionsIn } from "./wells";
import { wears } from "./armour";
import { LIGHT, POWER } from "./data/balance";
import { countItem, isNear, isNight } from "./effects";
import { isRipe } from "./growth";
import type { Building, GameState, Place } from "./state";

// Prąd w obozie, bez akcji gracza: panel ładuje w dzień akumulator, a biorą z niego lampy, pompy, latarka i radio.

/** Naładowany panel w zasięgu przewodów od tego miejsca. */
export const sourceFor = (buildings: readonly Building[], { x, z }: Pick<Place, "x" | "z">, needed = 0): Building | undefined =>
  buildings.filter((one) => one.id === "solar" && (one.power ?? 0) > needed && Math.hypot(one.x - x, one.z - z) <= POWER.reach).sort((a, b) => b.power! - a.power!)[0];
/** Lampa świeci w nocy, dopóki ma prąd. */
export const isLit = (state: GameState, lamp: Building): boolean => lamp.id === "lamp" && isNight(state) && sourceFor(state.buildings, lamp) !== undefined;
/** Czy gracz stoi w świetle lampy. */
export const byLamp = (state: GameState): boolean => state.buildings.some((one) => isNear(state, one) && isLit(state, one));

const take = (source: Building, amount: number) => { source.power = Math.max(0, (source.power ?? 0) - amount); };

/** Prąd przez tyle minut dnia i nocy. Latarka ładuje się sama, gdy gracz stoi przy panelu. */
export function flow(state: GameState, day: number, night: number): void {
  const { buildings } = state;
  for (const one of buildings) {
    if (one.id === "solar") one.power = Math.min(POWER.holds, (one.power ?? 0) + (day / 60) * POWER.perHour[state.weather]);
    const source = one.id === "lamp" && night > 0 ? sourceFor(buildings, one) : undefined;
    if (source) take(source, (night / 60) * POWER.lamp);
  }
  if (state.position === null || (countItem(state, "flashlight") === 0 && countItem(state, "headlamp") === 0 && !wears(state, "headlamp")) || state.charge >= LIGHT.battery) return;
  const source = sourceFor(buildings, state.position);
  if (!source || !isNear(state, source)) return;
  const gained = Math.min(LIGHT.battery - state.charge, (day + night) * POWER.charging, (source.power! / POWER.flashlight) * LIGHT.battery);
  state.charge += gained;
  take(source, (gained / LIGHT.battery) * POWER.flashlight);
}

/** Świt: pompa bierze wodę ze studni i podlewa wszystkie grządki w zasięgu. */
export function runPumps({ buildings }: GameState): void {
  const reaches = (a: Building, b: Building) => Math.hypot(a.x - b.x, a.z - b.z) <= POWER.reach;
  for (const pump of buildings) {
    if (pump.id !== "pump") continue;
    const source = sourceFor(buildings, pump, POWER.pump), well = buildings.find((one) => portionsIn(one) > 0 && reaches(one, pump));
    const dry = buildings.filter((one) => one.crop && !one.crop.watered && !isRipe(one.crop) && reaches(one, pump));
    if (!source || !well || dry.length === 0) continue;
    take(source, POWER.pump);
    drawFrom(well, 1);
    for (const { crop } of dry) crop!.watered = true;
  }
}
