import { wares } from "../game/data/market";
import { carcasses, carcassIds } from "../game/data/carcasses";
import { AGAVE } from "../game/agave";
import { crops, isSown } from "../game/data/crops";
import { creatures, lifeOf, type CreatureId } from "../game/data/creatures";
import { items, type ItemId } from "../game/data/items";
import { gatherNodes, type NodeKind } from "../game/data/nodes";
import { buildings, recipes, type RecipeId } from "../game/data/recipes";
import { siteAt, sites, type SiteKind } from "../game/data/sites";
import { wrecks } from "../game/data/wrecks";
import { biomes, zones , type BiomeId } from "../game/data/zones";
import { preys, trapIds, traps } from "../game/data/traps";
import { needsList, type Needs } from "../game/parts";
import { cargo } from "../world/underwater";
import type { Atlas } from "./atlas";

// Skąd się co bierze i ile kosztuje w surowcach. Wszystko liczone z danych gry.

export const recipeIds = Object.keys(recipes) as RecipeId[];
export const itemIds = Object.keys(items) as ItemId[];
export const nodeIds = Object.keys(gatherNodes) as NodeKind[];
const siteNames: Record<SiteKind, string> = { cave: "we wszystkich jaskiniach", temple: "w świątyniach", fort: "w lochach fortów", bunker: "w bunkrach" };
/** Tych rzeczy nie ma na wyspach od początku: rozstawia je `underwater.ts` albo `finds.ts`. */
const seabed: Partial<Record<NodeKind, string>> = { cratePlate: "na kontenerze, który przynosi burza", crateDoor: "na kontenerze, który przynosi burza", clam: "na dnie morza", grouper: "na dnie morza, przy rafach i wrakach", fallenFrond: "pod palmami, co kilka dni spadają nowe", fallenObsidian: "na Wyspie Ognia po każdej erupcji, najwięcej przy wulkanie", agavePlant: `tylko na Wyspie Fortów, naraz do ${AGAVE.stand} krzaków w losowych miejscach` };

/** Gdzie leży dana rzecz: tereny od najbogatszego, podziemia i zatopione wraki. */
export function placesOf(kind: NodeKind, atlas: Atlas): string {
  const found = atlas.zones.map(({ things }, id) => ({ name: zones[id]!.name, count: things[kind] ?? 0 })).filter(({ count }) => count >= 0.6).sort((a, b) => b.count - a.count), places: string[] = [];
  const top = found.slice(0, 3).map(({ name }) => name).join(", ");
  if (found.length > 12) places.push(`prawie wszędzie, najwięcej: ${top}`);
  else if (found.length > 4) places.push(`${top} i ${found.length - 3} inne tereny`);
  else if (found.length) places.push(found.map(({ name }) => name).join(", "));
  const inside = sites.flatMap((_, site) => ((atlas.sites[site]!.things[kind] ?? 0) >= 0.6 ? [site] : []));
  for (const type of Object.keys(siteNames) as SiteKind[]) {
    const all = sites.flatMap((one, site) => (one.kind === type ? [site] : [])), mine = all.filter((site) => inside.includes(site));
    if (mine.length) places.push(mine.length === all.length ? siteNames[type] : mine.map((site) => siteAt(site).name).join(", "));
  }
  const sunk = wrecks.filter((_, i) => cargo[i]!.treasure === kind || cargo[i]!.loot.includes(kind));
  if (sunk.length) places.push(sunk.length > 3 ? "zatopione wraki" : `zatopione wraki: ${sunk.map(({ name }) => name).join(", ")}`);
  const deep = seabed[kind];
  return [...places, ...(deep ? [deep] : [])].join("; ");
}

export interface Source { text: string; where: string }
/** Wszystkie sposoby zdobycia przedmiotu poza wytwarzaniem. */
export function sourcesOf(id: ItemId, atlas: Atlas): Source[] {
  const from = nodeIds.filter((kind) => gatherNodes[kind].gives.includes(id) || gatherNodes[kind].extra?.id === id).map((kind) => {
    const { name, needs, orNeeds, gives, all, min, max, extra, chance } = gatherNodes[kind], mine = gives.includes(id);
    const amount = all ? "1" : mine ? (min === max ? `${min}` : `${min}-${max}`) : `${extra!.min}-${extra!.max}`, odds = mine && !all && gives.length > 1 ? Math.round((gives.filter((one) => one === id).length / gives.length) * 100) : chance;
    return { text: `${name}: ${amount} szt.${odds ? `, szansa ${odds}%` : ""}${needs ? `, potrzebne: ${items[needs].name.toLowerCase()}${orNeeds ? ` albo ${items[orNeeds].name.toLowerCase()}` : ""}` : ""}`, where: placesOf(kind, atlas) };
  });
  const beasts = (Object.keys(creatures) as CreatureId[]).flatMap((kind) => { const drop = lifeOf(kind)?.loot.find((one) => one.id === id); return drop ? [{ text: `${creatures[kind].name}: szansa ${drop.chance}%`, where: haunts(kind, atlas) }] : []; });
  const cut = carcassIds.flatMap((one) => { const part = carcasses[one].gives.find((given) => given.id === id); return part ? [{ text: `${items[one].name}: ${part.count} szt. po oprawieniu`, where: haunts(carcasses[one].kind, atlas) }] : id === one ? [{ text: `Upolowane zwierzę: ${creatures[carcasses[one].kind].name.toLowerCase()}`, where: haunts(carcasses[one].kind, atlas) }] : []; });
  const grown = isSown(id) ? [{ text: `Grządka: ${crops[id].yields} szt. po ${crops[id].days} dniach podlewania`, where: "w obozie" }] : [];
  const trapped = trapIds.flatMap((trap) => {
    const homes = Object.entries(traps[trap].preys).filter(([, list]) => list.some((prey) => preys[prey].gives.some((one) => one.id === id))).map(([biome]) => biomes[biome as BiomeId].name.toLowerCase());
    return homes.length ? [{ text: `Pułapka: ${buildings[trap].name.toLowerCase()}`, where: traps[trap].sea ? "płytka woda przy brzegu" : homes.join(", ") }] : [];
  });
  const left = id === "dirtyWater" ? [{ text: "Nabierana pustym naczyniem z rozlewiska", where: biomes.swamp.name.toLowerCase() }] : id === "coconutCup" ? [{ text: "Zostaje po zjedzonym kokosie", where: "w plecaku" }] : id === "gourdFlask" ? [{ text: "Zostaje po zjedzonej tykwie", where: "w plecaku" }] : id === "oldHide" ? [{ text: "Surowa skóra po jednej nocy", where: "w plecaku i skrzyniach" }] : id === "hide" ? [{ text: "Oczyszczona skóra po dwóch suchych dniach na stojaku", where: "w obozie" }] : id === "canister" ? [{ text: "Zostaje po zużytym paliwie", where: "w plecaku" }] : [];
  const ware = wares.find((one) => one.id === id), sold = ware ? [{ text: `Osada tubylców: ${ware.price} monet za ${ware.count} szt.`, where: "Wyspa Ognia" }] : [];
  return [...from, ...beasts, ...cut, ...grown, ...trapped, ...sold, ...left];
}
/** Gdzie spotyka się stworzenie. */
export function haunts(kind: CreatureId, atlas: Atlas): string {
  const lands = zones.flatMap(({ name }, id) => ((atlas.zones[id]!.animals[kind] ?? 0) >= 0.6 ? [{ name, count: atlas.zones[id]!.animals[kind]! }] : [])).sort((a, b) => b.count - a.count).map(({ name }) => name);
  const kinds = [...new Set(sites.flatMap(({ kind: type }, site) => ((atlas.sites[site]!.animals[kind] ?? 0) >= 0.6 ? [type] : [])))].map((type) => siteNames[type].replace("we wszystkich ", "w "));
  return [lands.length > 5 ? `${lands.slice(0, 4).join(", ")} i ${lands.length - 4} inne tereny` : lands.join(", "), ...kinds].filter(Boolean).join("; ");
}

export const makersOf = (id: ItemId) => recipeIds.filter((recipe) => { const { result, also } = recipes[recipe]; return (result.kind === "item" && result.id === id) || also?.[id] !== undefined; });
export const usedIn = (id: ItemId) => recipeIds.filter((recipe) => [recipes[recipe].requirements, ...(recipes[recipe].or ?? [])].some((needs) => needs[id]));

/** Te półprodukty łatwiej nazbierać, niż zrobić. */
const gathered: ReadonlySet<ItemId> = new Set<ItemId>(["stick", "fiber", "tar", "wire", "charcoal"]);
/** Rozkłada koszt na to, co trzeba naprawdę przynieść do obozu. */
export function rawNeeds(needs: Needs): Needs {
  const total: Needs = {}, wanted: Needs = {};
  // Resztę z partii (na przykład 6 gwoździ z metalu) liczymy raz na całość, więc idziemy od złożonych do prostych.
  const add = (to: Needs, id: ItemId, count: number) => { to[id] = (to[id] ?? 0) + count; };
  const partsOf = (id: ItemId) => (gathered.has(id) ? undefined : makersOf(id).map((one) => recipes[one]).find(({ category }) => category === "materials"));
  const depth = (id: ItemId): number => { const made = partsOf(id); return made ? 1 + Math.max(...needsList(made.requirements).map(([one]) => depth(one))) : 0; };
  for (const [id, count] of needsList(needs)) add(wanted, id, count);
  for (;;) {
    const [next] = needsList(wanted).sort((a, b) => depth(b[0]) - depth(a[0]));
    if (!next) return total;
    const [id, count] = next, made = partsOf(id);
    delete wanted[id];
    if (!made) { add(total, id, count); continue; }
    for (const [one, each] of needsList(made.requirements)) add(wanted, one, each * Math.ceil(count / (made.count ?? 1)));
  }
}
