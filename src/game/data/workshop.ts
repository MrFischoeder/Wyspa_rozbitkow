import { buildings, recipes, type BuildingId, type RecipeId } from "./recipes";
import { creatures, type CreatureId } from "./creatures";
import { hazards, type HazardKind } from "./hazards";
import { items, type ItemId } from "./items";
import { gatherNodes, treeKinds, type NodeKind } from "./nodes";
import { stores, type StoreKind } from "./stores";
import { templates } from "../plan";
import { raftTemplates, type RaftTemplate } from "../raftPlan";

// Wersja deweloperska (`?warsztat`): wszystko, co da się postawić przed graczem. Listy powstają z danych gry, więc nowe rzeczy trafiają tu same.

/** Rośliny i skały, których się nie zbiera. */
const scenery = { grass: ["🌿", "Kępa trawy"], flowers: ["🌺", "Kwiaty"], rock: ["🪨", "Skała"], spire: ["🪨", "Wysoka skała"], bulrush: ["🌿", "Pałki wodne"], lilyPads: ["🌿", "Lilie wodne"], tiki: ["🗿", "Posąg tiki"], moai: ["🗿", "Posąg moai"] } as const;
export type Scenery = keyof typeof scenery;
export type Thing = NodeKind | HazardKind | Scenery;
export type Ware =
  | { type: "thing"; kind: Thing }
  | { type: "creature"; id: CreatureId }
  | { type: "building"; id: BuildingId }
  | { type: "store"; id: StoreKind }
  | { type: "house"; index: number }
  | { type: "raft"; id: RaftTemplate }
  | { type: "item"; id: ItemId }
  /** Skrzynia ze składnikami i narzędziami do jednej receptury, a obok potrzebne stanowisko. */
  | { type: "kit"; id: RecipeId }
  /** Skrzynia z podanymi rzeczami. */
  | { type: "trove"; ids: readonly ItemId[] };
export interface Listed { icon: string; name: string; ware: Ware }
export interface Shelf { id: string; icon: string; name: string; /** Czy można postawić całą półkę naraz. */ all: boolean; wares: readonly Listed[] }

/** Działają tylko pod wodą albo tylko w podziemiach, razem z resztą tego miejsca. */
const ELSEWHERE: ReadonlySet<string> = new Set(["goldChest", "airRack", "divingGear", "timber", "sledgeChest", "tankChest", "harpoonChest", "navyChest", "grouper", "clam", "fish", "ironKey", "captainKey", "nest", "tablet", "friarBook", "letter", "report", "heartSafe", "altar"]);
const GROWS: ReadonlySet<string> = new Set([...treeKinds, "bush", "grass", "flowers", "vine", "leafPlant", "berryBush", "fiberPlant", "bambooClump", "agavePlant", "aloePlant", "guacoPlant", "redBerryBush", "wolfBerryBush", "mintPatch", "plantainPatch", "gourdVine", "boleteRing", "amanitaRing", "treeFungus", "mooncapRing", "reedBed", "bananaPlant", "mangoTree", "pineapplePlant", "wildPotato", "wildCorn", "glowcap", "resinStump", "fallenLog"]);
const MONSTERS: readonly CreatureId[] = ["skeleton", "zombie", "mummy", "bat", "giantSpider"];

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const keys = <Id extends string>(record: Record<Id, unknown>) => Object.keys(record) as Id[];
const thing = (kind: Thing): Listed => {
  if (Object.hasOwn(scenery, kind)) { const [icon, name] = scenery[kind as Scenery]; return { icon, name, ware: { type: "thing", kind } }; }
  if (Object.hasOwn(hazards, kind)) { const { icon, name } = hazards[kind as HazardKind]; return { icon, name: upper(name), ware: { type: "thing", kind } }; }
  const { name, gives } = gatherNodes[kind as NodeKind];
  return { icon: kind === "palm" ? "🌴" : treeKinds.has(kind) ? "🌳" : gives[0] ? items[gives[0]].icon : "📦", name: upper(name), ware: { type: "thing", kind } };
};
const things: readonly Thing[] = [...keys(gatherNodes).filter((kind) => !ELSEWHERE.has(kind)), ...keys(scenery)];
const creature = (id: CreatureId): Listed => ({ icon: creatures[id].icon, name: creatures[id].name, ware: { type: "creature", id } });
const ashore = keys(creatures).filter((id) => !creatures[id].swims);
const item = (id: ItemId): Listed => ({ icon: items[id].icon, name: items[id].name, ware: { type: "item", id } });
const people = ashore.filter((id) => creatures[id].folk || id === "cannibal" || id === "cannibalBrute");

export const nameOf = (id: RecipeId): string => { const { name, result } = recipes[id]; return name ?? (result.kind === "item" ? items[result.id].name : result.kind === "building" ? buildings[result.id].name : stores[result.id].name); };
export const iconOf = (id: RecipeId): string => { const { result } = recipes[id]; return result.kind === "item" ? items[result.id].icon : result.kind === "building" ? buildings[result.id].icon : stores[result.id].icon; };

export const shelves: readonly Shelf[] = [
  { id: "plants", icon: "🌴", name: "Rośliny", all: true, wares: things.filter((kind) => GROWS.has(kind)).map(thing) },
  { id: "finds", icon: "🪨", name: "Skały i znaleziska", all: true, wares: things.filter((kind) => !GROWS.has(kind)).map(thing) },
  { id: "animals", icon: "🐗", name: "Zwierzęta", all: true, wares: [...ashore.filter((id) => !MONSTERS.includes(id) && !people.includes(id)).map(creature), ...(["snake", "treeSnake"] as const).map(thing)] },
  { id: "monsters", icon: "💀", name: "Potwory", all: true, wares: [...MONSTERS.map(creature), ...(["spider", "mine"] as const).map(thing)] },
  { id: "people", icon: "🧑", name: "Ludzie", all: true, wares: people.map(creature) },
  { id: "camp", icon: "⛺", name: "Budowle", all: true, wares: [
    ...keys(buildings).map((id): Listed => ({ icon: buildings[id].icon, name: buildings[id].name, ware: { type: "building", id } })),
    ...keys(stores).filter((id) => id !== "bundle").map((id): Listed => ({ icon: stores[id].icon, name: stores[id].name, ware: { type: "store", id } })),
    ...templates.map(({ name }, index): Listed => ({ icon: "🏠", name: `Dom: ${name.toLowerCase()}`, ware: { type: "house", index } })),
    ...keys(raftTemplates).map((id): Listed => ({ icon: "🛶", name: `Tratwa: ${raftTemplates[id].name.toLowerCase()}`, ware: { type: "raft", id } })),
  ] },
  { id: "tools", icon: "🪓", name: "Narzędzia i broń", all: true, wares: keys(items).filter((id) => items[id].category === "tool").map(item) },
  { id: "materials", icon: "🧱", name: "Materiały", all: true, wares: keys(items).filter((id) => items[id].category === "material").map(item) },
  { id: "food", icon: "🍖", name: "Jedzenie", all: true, wares: keys(items).filter((id) => items[id].category === "food").map(item) },
  { id: "kits", icon: "📖", name: "Zestawy do craftingu", all: false, wares: keys(recipes).map((id): Listed => ({ icon: iconOf(id), name: nameOf(id), ware: { type: "kit", id } })) },
];

/** Co staje przed graczem po „Postaw wszystko”: przedmioty lepiej widać w skrzyniach niż w kilkudziesięciu workach. */
export function wholeShelf({ name, wares }: Shelf): readonly Listed[] {
  const ids = wares.flatMap(({ ware }) => (ware.type === "item" && !items[ware.id].heavy ? [ware.id] : [])), { slots } = stores.strongChest;
  if (ids.length === 0) return wares;
  return [
    ...Array.from({ length: Math.ceil(ids.length / slots) }, (_, i): Listed => ({ icon: stores.strongChest.icon, name, ware: { type: "trove", ids: ids.slice(i * slots, (i + 1) * slots) } })),
    ...wares.filter(({ ware }) => ware.type === "item" && items[ware.id].heavy),
  ];
}

/** Co trzeba mieć, żeby kilka razy zrobić rzecz z tej receptury. */
export function kitOf(id: RecipeId, times = 3): { slots: { id: ItemId; quantity: number }[]; heavy: ItemId[]; station: BuildingId | null; girders: number } {
  const { requirements, tools = [], station, upgrades, girders = 0 } = recipes[id], needs = Object.entries(requirements) as [ItemId, number][];
  return {
    slots: [...tools.flatMap((tool) => slotsOf(tool, 1)), ...needs.filter(([need]) => !items[need].heavy).flatMap(([need, quantity]) => slotsOf(need, quantity * times))],
    heavy: needs.filter(([need]) => items[need].heavy).flatMap(([need, quantity]) => Array.from({ length: quantity * times }, () => need)),
    station: station ?? upgrades ?? null, girders,
  };
}
/** Podzielone na stosy takiej wielkości, jaka mieści się w jednym miejscu. */
export function slotsOf(id: ItemId, quantity: number): { id: ItemId; quantity: number }[] {
  const { stack } = items[id];
  return Array.from({ length: Math.ceil(quantity / stack) }, (_, i) => ({ id, quantity: Math.min(stack, quantity - i * stack) }));
}
