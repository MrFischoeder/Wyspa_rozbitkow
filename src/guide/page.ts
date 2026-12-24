import { lookIds, looks } from "../game/data/looks";
import { logs } from "../game/hearth";
import { hoursOf } from "../ui/hud";
import { PIER } from "../world/pier";
import { CROWD, NUTS } from "../game/tides";
import { isArmour } from "../game/armour";
import { HEARTH, AILMENTS, BUNK, CAMP_RANGE, CELLAR, CLOCK, COLLECTOR, DIVE, ERUPTION, JUMP, LIGHT, MOON, POWER, RUN, SEA, SLOTS, STAMINA, STORM, TOW, VOYAGE } from "../game/data/balance";
import { nextFullMoon } from "../game/moon";
import { animals, nightAnimals } from "../game/data/animals";
import { creatures, type CreatureId } from "../game/data/creatures";
import { carcasses, carcassOf, HIDES } from "../game/data/carcasses";
import { crops, GROWTH, WELL } from "../game/data/crops";
import { hazards } from "../game/data/hazards";
import { hulks, steelAt } from "../game/data/hulks";
import { isMedicine, items, type ItemId } from "../game/data/items";
import { trapIds, TRAPPING, traps } from "../game/data/traps";
import { FISHING } from "../game/fishing";
import { RAID, toughness } from "../game/data/raid";
import { vessels } from "../game/data/liquids";
import { locks } from "../game/data/locks";
import { milestoneIds, milestones } from "../game/data/milestones";
import { gatherNodes, type NodeKind } from "../game/data/nodes";
import { shooters } from "../game/data/ranged";
import { buildings, recipes, type BuildingId, type RecipeId } from "../game/data/recipes";
import { siteAt, sites, type SiteKind } from "../game/data/sites";
import { isFound, RAFT_CHEST, stores, type StoreKind } from "../game/data/stores";
import { chapters, HEART, pageIds, pages, type ChapterId } from "../game/data/story";
import { edged, mends, UPKEEP } from "../game/data/upkeep";
import { weathers } from "../game/data/weather";
import { wrecks } from "../game/data/wrecks";
import { biomes, hasFreshWater, islands, zoneAt, zoneCenter, zones } from "../game/data/zones";
import { captives, CAPTIVES, runaways, trades } from "../game/data/captives";
import { CREW } from "../game/data/crew";
import { MARKET, wanted, wares } from "../game/data/market";
import { amends, gifts, TRIBE, VILLAGE_ZONE } from "../game/data/tribe";
import { CRATER_ZONE } from "../game/eruption";
import { needsList, total, type Needs } from "../game/parts";
import { houseMaterials, materialIds, pieceType, pieceTypes, type PieceKind } from "../game/plan";
import { homeNeeds, raftCost, raftParts, raftPieces, raftTemplates, traitsOf, type RaftPart, type RaftTemplate } from "../game/raftPlan";
import { jobSeconds } from "../game/turn";
import { TILE } from "../world/interior";
import { ruinShape } from "../world/ruins";
import { cargo } from "../world/underwater";
import type { Atlas } from "./atlas";
import { layoutsOf, type Layout } from "../game/bench";
import { haunts, itemIds, makersOf, rawNeeds, recipeIds, sourcesOf, usedIn } from "./sources";

// Cały poradnik jako jeden tekst HTML. Składa go build strony, więc liczby i receptury są zawsze takie jak w grze.

const safe = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const each = <T>(list: readonly T[], draw: (one: T, index: number) => string) => list.map(draw).join("");
const low = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const keys = <K extends string>(record: Partial<Record<K, unknown>>) => Object.keys(record) as K[];
const seconds = (work: number) => `${Math.max(1, Math.round(jobSeconds(work)))} s`;
const number = (value: number, digits = 1) => value.toFixed(digits).replace(/[.,]0+$/, "").replace(".", ",");

const chip = (id: ItemId, count?: number) => `<a class="chip" href="#rzecz-${id}"><i>${items[id].icon}</i>${safe(items[id].name)}${count === undefined ? "" : `<b>${count}</b>`}</a>`;
const chips = (needs: Needs) => each(needsList(needs), ([id, count]) => chip(id, count));
const tools = (list: readonly ItemId[]) => each(list, (id) => chip(id));
const table = (heads: readonly string[], rows: readonly (readonly string[])[]) =>
  `<div class="scroll"><table><thead><tr>${each(heads, (head) => `<th scope="col">${head}</th>`)}</tr></thead><tbody>${each(rows, (row) => `<tr>${each(row, (cell, i) => (i ? `<td data-l="${heads[i]}"><div>${cell}</div></td>` : `<th scope="row">${cell}</th>`))}</tr>`)}</tbody></table></div>`;
const section = (id: string, title: string, lead: string, body: string) => `<section id="${id}"><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ""}${body}</section>`;

export const recipeName = (id: RecipeId) => { const { name, result } = recipes[id]; return name ?? (result.kind === "item" ? items[result.id].name : result.kind === "building" ? buildings[result.id].name : stores[result.id].name); };
const recipeIcon = (id: RecipeId) => { const { result } = recipes[id]; return result.kind === "item" ? items[result.id].icon : result.kind === "building" ? buildings[result.id].icon : stores[result.id].icon; };
const recipeLink = (id: RecipeId, text = recipeName(id)) => `<a href="#przepis-${id}">${safe(text)}</a>`;
/** Od receptur znanych na początku do tych, które odkrywa się najpóźniej. */
const order = (id: RecipeId) => milestoneIds.findIndex((one) => milestones[one].unlocks.includes(id));
const lasting = (value: number) => (value < 90 ? `${Math.round(value)} s` : `${number(value / 60)} min`);
const learned = (id: RecipeId) => { const step = milestoneIds.find((one) => milestones[one].unlocks.includes(id)); return step ? `po kroku „${safe(milestones[step].goal.replace(/\.$/, ""))}”` : "od początku gry"; };
const categories = { tools: "Narzędzia i broń", materials: "Materiały", building: "Obóz", stations: "Warsztaty i urządzenia", storage: "Skrzynie i meble", traps: "Pułapki", defence: "Obrona bazy", medicine: "Leki", food: "Jedzenie" } as const;

const siteIcon: Record<SiteKind, string> = { cave: "🕳️", temple: "🛕", fort: "🏰", bunker: "🪖" };
const islandOf = (zone: number) => islands[zoneAt(zone).island]!.name;
const place = (zone: number) => `${zoneAt(zone).name} (${islandOf(zone)})`;
const nodeList = (kinds: readonly NodeKind[]) => { const counts = new Map<NodeKind, number>(); for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1); return [...counts].map(([kind, count]) => `${low(gatherNodes[kind].name)}${count > 1 ? ` × ${count}` : ""}`).join(", "); };
const pagePlace = (id: (typeof pageIds)[number]) => { const { site, zone, behind, low: deep } = pages[id]; return site === undefined ? place(zone!) : `${siteAt(site).name} (${islandOf(siteAt(site).zone)})${behind === undefined ? "" : `, za bramą „${locks[behind]!.gate}”`}${deep ? ", dolny poziom" : ""}`; };

/** Co można pokazać na mapie i na których terenach to jest. */
const layers = [
  { id: "podziemia", name: "Podziemia", icon: "🕳️", zones: sites.map(({ zone }) => zone) },
  { id: "maszt", name: "Segmenty masztu", icon: "🏗️", zones: hulks.flatMap((hulk) => (steelAt(hulk) ? [hulk.zone] : [])) },
  { id: "wraki", name: "Wraki na lądzie", icon: "✈️", zones: hulks.map(({ zone }) => zone) },
  { id: "ropa", name: "Ropa", icon: "🛢️", zones: zones.flatMap(({ oil }, id) => (oil ? [id] : [])) },
  { id: "woda", name: "Słodka woda", icon: "💧", zones: zones.flatMap((_, id) => (hasFreshWater(id) ? [id] : [])) },
  { id: "posagi", name: "Posągi", icon: "🗿", zones: zones.flatMap(({ statues }, id) => (statues ? [id] : [])) },
  { id: "stacja", name: "Stacja badawcza", icon: "🔬", zones: [CRATER_ZONE] },
  { id: "osada", name: "Osada tubylców", icon: "🛖", zones: [VILLAGE_ZONE] },
  { id: "dziennik", name: "Strony dziennika", icon: "📜", zones: pageIds.map((id) => pages[id].zone ?? siteAt(pages[id].site!).zone) },
] as const;

function map({ islands: lands, view }: Atlas): string {
  return `<div id="map"><svg viewBox="${[view.x, view.z, view.width, view.height].map(Math.round).join(" ")}" role="group" aria-label="Mapa archipelagu. Wybierz teren, żeby zobaczyć, co na nim jest.">
${each(lands, ({ coast, terrains }) => `<path class="shallow" d="${coast}"/><path class="beach" d="${coast}"/>${each(terrains, ({ biome, path }) => `<path class="${biome}" d="${path}"/>`)}`)}
${each(islands, ({ name }, island) => { const own = zones.flatMap((zone, id) => (zone.island === island ? [zoneCenter(id)] : [])); return `<text class="island" x="${Math.round(own.reduce((sum, o) => sum + o.x, 0) / own.length)}" y="${Math.round(Math.max(...own.map((o) => o.z)) + 400)}">${name}</text>`; })}
${each(zones, ({ name }, id) => { const { x, z } = zoneCenter(id), icons = layers.filter((layer) => (layer.zones as readonly number[]).includes(id)); return `<g class="spot" data-zone="${id}" data-layers="${icons.map((layer) => layer.id).join(" ")}" tabindex="0" role="button" aria-label="${name}" transform="translate(${Math.round(x)} ${Math.round(z)})"><circle r="285" class="hit"/><circle r="150" class="ring"/>${each(icons, (layer) => `<text class="mark" data-layer="${layer.id}" y="8">${layer.icon}</text>`)}</g>`; })}
</svg><div id="layers" role="group" aria-label="Co pokazać na mapie">${each(layers, ({ id, name, icon }, i) => `<button type="button" data-layer="${id}" aria-pressed="${i === 0}">${icon} ${name}</button>`)}</div></div>`;
}

function zoneCard(id: number, atlas: Atlas): string {
  const { name, biome, rich, statues, oil } = zoneAt(id), { things, animals: beasts } = atlas.zones[id]!, own = keys<NodeKind>(things).filter((kind) => kind !== "bush" && things[kind]! >= 0.6 && !gatherNodes[kind].page).sort((a, b) => things[b]! - things[a]!);
  const here = hulks.filter((hulk) => hulk.zone === id), doors = sites.filter((site) => site.zone === id), foes = keys<CreatureId>(beasts).filter((kind) => beasts[kind]! >= 0.6);
  const tale = pageIds.filter((page) => pages[page].zone === id);
  const line = (label: string, text: string) => (text ? `<dt>${label}</dt><dd>${text}</dd>` : "");
  return `<article class="zone" id="teren-${id}"><h4>${name}</h4><p>${biomes[biome].name}, ${islandOf(id)}</p><dl>${
    line("Podziemia", doors.map((site) => `${siteIcon[site.kind]} <a href="#podziemia-${sites.indexOf(site)}">${site.name}</a>`).join(", "))}${
    line("Wraki", here.map((hulk) => `${hulk.name}: ${nodeList([...hulk.loot, ...(hulk.spare ?? []).filter((one) => one !== "mastPart")])}${steelAt(hulk) ? `, <strong>segmenty masztu × ${steelAt(hulk)}</strong>` : ""}`).join("; "))}${
    line("Wyróżnia się", [rich === "hardwood" && "dużo mahoniu", rich === "food" && "dużo jedzenia", oil && "złoża ropy", statues === "tiki" && "posąg strażnika", statues === "moai" && "rząd kamiennych głów", id === CRATER_ZONE && '<a href="#wulkan">wulkan i stacja badawcza</a>', id === VILLAGE_ZONE && '<a href="#osada">osada tubylców</a>', hasFreshWater(id) && "słodka woda"].filter(Boolean).join(", "))}${
    line("Rzeczy (średnio)", own.map((kind) => `${low(gatherNodes[kind].name)} ${Math.round(things[kind]!)}`).join(", "))}${
    line("Stworzenia", foes.map((kind) => `${creatures[kind].icon} ${low(creatures[kind].name)}${creatures[kind].threat ? " ⚠️" : ""}`).join(", "))}${
    line("Dziennik", tale.map((page) => `<a href="#strona-${page}">${gatherNodes[pages[page].kind].name}</a>`).join(", "))}</dl></article>`;
}

/** Droga do ratunku: kroki, koszty i to, skąd wziąć najtrudniejsze części. */
function rescue(atlas: Atlas): string {
  const trio = ["solar", "tower", "radio"] as const, needs = total(trio.map((id) => ({ name: "", work: 0, needs: recipes[id].requirements }))).needs, raw = rawNeeds(needs), steel = hulks.map((hulk) => ({ ...hulk, girders: steelAt(hulk) })).filter(({ girders }) => girders), girders = recipes.tower.girders!;
  const hard = ["brokenPanel", "brokenRadio", "electronics", "wire", "battery", "sheet", "scrap", "tar"] as const satisfies readonly ItemId[], hours = Math.ceil(POWER.call / POWER.perHour.sunny);
  const steps: [string, string][] = [
    ["Zrób pierwsze narzędzia", `Zbierz patyki, włókna i kamienie. Najpierw zrób ${recipeLink("knife", "nóż")}, potem ${recipeLink("axe", "siekierę")} i ${recipeLink("hammer", "młotek")}. Każde z nich odkrywa następne receptury.`],
    ["Wybierz miejsce blisko plaży", `Panel, maszt i radiostacja muszą stać do ${POWER.reach} m od siebie, a ciężkie segmenty masztu przypłyną morzem. Obóz przy brzegu oszczędzi ci pchania ich przez dżunglę.`],
    ["Zbuduj warsztat i odwiedź wrak", `${recipeLink("workshop")} wymaga desek i lin. Przy każdym wraku na lądzie leży skrzynka, a w niej piła, kombinerki i klucz. Bez nich nie rozbierzesz konsoli i nie odkręcisz panelu, ale zrobisz je też później w kuźni.`],
    ["Postaw piec i kuźnię", `${recipeLink("kiln")} wypala cegły na kuźnię i wytapia metal ze złomu. ${recipeLink("forge")} robi blachę i metalowe narzędzia. Potem postaw ${recipeLink("electrics")}: dopiero on uczy, jak zbudować panel, maszt i radiostację.`],
    ["Zbierz elektronikę", `Uszkodzone radio jest tylko w rozbitych samolotach, a uszkodzony panel przy kutrach, frachtowcu i kontenerach. Na wszystkie trzy urządzenia trzeba ${needs.electronics} sztuk elektroniki, a z jednej konsoli są 2.`],
    ["Zbuduj tratwę i przypłyń po stal", `Maszt składa się z ${girders} stalowych segmentów. Nie ma ich na pierwszej wyspie. Odkręć segment kluczem, zepchnij go na plażę i przywiąż liną. Tratwa ciągnie jeden, a od ${TOW.bigDeck} pól pokładu dwa. Każdy spowalnia ją o ${Math.round((1 - TOW.speed) * 100)}%.`],
    ["Postaw panel, maszt i radiostację", "Segmenty muszą leżeć obok miejsca, w którym budujesz maszt. Resztę materiałów możesz mieć przy sobie albo w skrzyni obok."],
    ["Naładuj akumulator", `Wezwanie pomocy bierze ${POWER.call}% prądu. W słońcu panel ładuje ${POWER.perHour.sunny}% na godzinę, więc wystarczy ${hours} godzin. W pochmurny dzień ${POWER.perHour.cloudy}%, w deszczu ${number(POWER.perHour.rain)}%, a w burzę ${POWER.perHour.storm}%.`],
    ["Wezwij pomoc", "Podejdź do radiostacji i wybierz „Wezwij pomoc”. Przylatuje helikopter i to jest wygrana."],
  ];
  return `<ol class="steps">${each(steps, ([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`)}</ol>
<h3>Gdzie są segmenty masztu</h3><p>Potrzebujesz ${girders}, a na archipelagu jest ich ${steel.reduce((sum, { girders: count }) => sum + count!, 0)}. Nadmiar potniesz w kuźni: ${recipeLink("girderSteel", "jeden segment")} daje ${recipes.girderSteel.count} sztuk metalu na bazę. Nowych nie przybędzie, więc trzy zostaw na maszt.</p><div class="bars">${each(steel, ({ name, zone, girders: count }) => `<div><span><strong>${zoneAt(zone).name}</strong> ${islandOf(zone)}, ${low(name)}</span><b>${"🏗️".repeat(count!)} ${count}</b></div>`)}</div>
<h3>Koszt trzech urządzeń</h3>${table(["Urządzenie", "Materiały", "Narzędzia"], trio.map((id) => [`${buildings[id].icon} ${recipeLink(id)}`, chips(recipes[id].requirements) + (recipes[id].girders ? `<span class="chip"><i>🏗️</i>Segment masztu<b>${recipes[id].girders}</b></span>` : ""), tools(recipes[id].tools ?? [])]))}
<h3>Razem, w tym, co trzeba przynieść</h3><p>Półprodukty są tu rozłożone na surowce. Nie ma w tym kosztu warsztatów, narzędzi i tratwy.</p><p class="chips">${chips(raw)}</p>
<h3>Skąd wziąć najtrudniejsze części</h3><dl class="where">${each(hard, (id) => `<dt>${chip(id)}</dt><dd>${sourcesOf(id, atlas).map(({ text, where }) => `${safe(text)}${where ? ` <em>${where}</em>` : ""}`).join("<br>")}</dd>`)}</dl>`;
}

/** Układ receptury na siatce craftingu, z zamiennikami, które leżą inaczej. */
function drawing(id: RecipeId): string {
  const all = layoutsOf(id), shape = (one: Layout) => one.cells.map((item) => (item ? "x" : ".")).join("");
  const shown = all.filter((one, i) => i === 0 || shape(one) !== shape(all[0]!));
  if (!shown.length) return "<p class=\"meta\">Tego nie układa się na siatce: składniki wrzuca się do garnka.</p>";
  return shown.map((one) => `<div class="pattern" role="img" aria-label="Układ na siatce">${one.cells.map((item, i) => `<i${item ? ` title="${safe(items[item].name)}"` : ""}>${item ? items[item].icon : ""}${one.counts[i]! > 1 ? `<b>${one.counts[i]}</b>` : ""}</i>`).join("")}</div>`).join("");
}
function crafting(): string {
  const row = (id: RecipeId) => {
    const { requirements, or = [], tools: wanted = [], station, count = 1, work, purpose, category, girders, sea } = recipes[id];
    return `<article class="recipe" id="przepis-${id}" data-group="${category}" data-find="${safe([recipeName(id), purpose, ...[requirements, ...or].flatMap((needs) => needsList(needs).map(([one]) => items[one].name))].join(" ").toLowerCase())}">
<h3><i>${recipeIcon(id)}</i>${safe(recipeName(id))}${count > 1 ? ` <small>× ${count}</small>` : ""}</h3><p>${safe(purpose)}</p>
<div class="chips">${chips(requirements)}${girders ? `<span class="chip"><i>🏗️</i>Segment masztu<b>${girders}</b></span>` : ""}</div>${each(or, (needs) => `<div class="chips"><span class="or">albo</span>${chips(needs)}</div>`)}
${drawing(id)}
<p class="meta">${[station && `Gdzie: ${low(buildings[station].name)}${station === "campfire" ? ", także z kamieniami, trójnóg albo kuchnia" : station === "fireRing" ? ", ruszt, trójnóg albo kuchnia" : station === "spit" ? ", trójnóg albo kuchnia" : station === "tripod" ? " albo kuchnia" : ""}`, sea && "na terenie z brzegiem morza", wanted.length && `Narzędzia: ${wanted.map((one) => low(items[one].name)).join(", ")}`, `Praca: ${seconds(work)}`, `Znasz ją ${learned(id)}`].filter(Boolean).join(". ")}.</p></article>`;
  };
  return `<p>Za pierwszym razem każdą rzecz układasz na siatce: narzędzia na dwóch polach z boku, a przedmioty na dziewięciu polach pośrodku. Układ może leżeć w dowolnym rogu, byle rzeczy leżały względem siebie tak jak na rysunku. Liczba na polu mówi, ile sztuk z niego zejdzie. Gdy raz coś zrobisz, następne zrobisz już jednym przyciskiem w księdze. W grze przycisk „Ułóż” przy recepturze pokazuje jej wzór na siatce.</p><div class="tools"><label for="find">Szukaj receptury albo składnika</label><input id="find" type="search" placeholder="np. lina, siekiera, glina" autocomplete="off"><div class="scroll" role="group" aria-label="Rodzaj receptur" id="groups"><button type="button" data-group="" aria-pressed="true">Wszystkie</button>${each(keys(categories), (id) => `<button type="button" data-group="${id}" aria-pressed="false">${categories[id]}</button>`)}</div><p id="found" role="status">Receptury: ${recipeIds.length}</p></div>
<div class="list" id="recipes">${each(keys(categories), (group) => each(recipeIds.filter((id) => recipes[id].category === group).sort((a, b) => order(a) - order(b)), row))}</div>
<h3>Kroki, które odkrywają receptury</h3>${table(["Krok", "Nowe receptury"], milestoneIds.map((id) => [`${milestones[id].icon} ${milestones[id].goal}`, milestones[id].unlocks.map((one) => recipeLink(one)).join(", ")]))}`;
}

function resources(atlas: Atlas): string {
  const row = (id: ItemId) => {
    const { name, icon, purpose, stack } = items[id], from = sourcesOf(id, atlas), made = makersOf(id), used = usedIn(id), parts = keys<RaftPart>(raftParts).filter((part) => raftParts[part].needs[id]);
    return `<article class="thing" id="rzecz-${id}"><h4><i>${icon}</i>${safe(name)}</h4>${purpose ? `<p>${safe(purpose)}</p>` : ""}<dl>${
      from.length ? `<dt>Skąd</dt><dd>${each(from, ({ text, where }) => `<span class="line">${safe(text)}${where ? ` <em>${where}</em>` : ""}</span>`)}</dd>` : ""}${
      made.length ? `<dt>Zrobisz</dt><dd>${made.map((one) => recipeLink(one)).join(", ")}</dd>` : ""}${
      used.length ? `<dt>Na co</dt><dd>${used.map((one) => recipeLink(one)).join(", ")}</dd>` : ""}${
      parts.length ? `<dt>Na tratwę</dt><dd>${parts.map((part) => low(raftParts[part].name)).join(", ")}</dd>` : ""}<dt>Stos</dt><dd>${stack}</dd></dl></article>`;
  };
  return `<h3>Materiały</h3><div class="things">${each(itemIds.filter((id) => items[id].category === "material"), row)}</div>`;
}

function gear(atlas: Atlas): string {
  const list = itemIds.filter((id) => items[id].category === "tool"), uses = (id: ItemId) => { const { wear } = items[id]; return wear ? [wear.gather && `${Math.ceil(100 / wear.gather)} zbiorów`, wear.craft && `${Math.ceil(100 / wear.craft)} robót`, wear.hit && `${Math.ceil(100 / wear.hit)} ciosów`].filter(Boolean).join(", ") : "nie zużywa się"; };
  const arms = itemIds.filter((id) => items[id].strike || shooters[id]);
  return `${table(["Rzecz", "Do czego", "Skąd", "Na ile starcza"], list.map((id) => [`<span id="rzecz-${id}">${items[id].icon} ${safe(items[id].name)}</span>`, safe(items[id].purpose ?? recipes[makersOf(id)[0]!].purpose), [...makersOf(id).map((one) => recipeLink(one)), ...sourcesOf(id, atlas).map(({ text, where }) => `${low(safe(text.split(":")[0]!))}${where ? ` <em>${where}</em>` : ""}`)].join("<br>"), uses(id)]))}
<p>Metalowa siekiera, kilof, łopata i włócznia starczają trzy razy dłużej, a ${recipeLink("obsidianKnife")} i ${recipeLink("obsidianAxe")} dwa razy dłużej. Dopóki mają ponad ${UPKEEP.full} punktów stanu, biją o ${Math.round((UPKEEP.keen - 1) * 100)}% mocniej.</p>
<h3>Ostrzenie i naprawa</h3><p>Stan trzymanej rzeczy widać obok zdrowia i sytości. Poniżej ${UPKEEP.dull} punktów broń bije słabiej, a tuż przed złamaniem zostaje jej ${Math.round(UPKEEP.weakest * 100)}% siły. Ostrze poprawisz kamieniem w dowolnym miejscu, po ${UPKEEP.hone} punktów, ale tylko do ${UPKEEP.honeTo}. Naprawa w warsztacie dodaje ${UPKEEP.mend} punktów aż do pełnego stanu. Oba przyciski są w plecaku, przy zużytej rzeczy.</p>${table(["Rzecz", "Kamień", "Naprawa w warsztacie"], keys<ItemId>(mends).map((id) => [`${items[id].icon} ${items[id].name}`, edged.has(id) ? "tak" : "nie", chips(mends[id]!)]))}<p>Metalowe i obsydianowe narzędzia naprawia się metalem, dopóki mają ponad ${UPKEEP.full} punktów stanu.</p>
<h3>Broń</h3>${table(["Broń", "Cios", "Strzał albo rzut", "Rany od zwierząt"], arms.map((id) => { const { strike, swing, hold } = items[id], shot = shooters[id]; return [`${items[id].icon} ${items[id].name}`, strike ? `${strike} pkt${swing ? ` co ${number(swing, 2)} s` : ""}` : "nie bije", shot ? `${shot.power} pkt, prosto ${shot.straight} m${shot.ammo !== id ? `, ${low(items[shot.ammo].name)}` : ""}${shot.water ? ", działa w wodzie" : ""}` : "nie", typeof hold === "number" && hold < 1 ? `mniejsze o ${Math.round((1 - hold) * 100)}%` : "bez zmian"]; }))}
<p>Zranione zwierzę krwawi. Gdy ucieknie, idź po czerwonych śladach, zanim zetrze je czas albo deszcz. Ty też zostawiasz ślady, dopóki nie założysz opatrunku.</p><p>Mocny cios (przytrzymaj przycisk) i cios z zaskoczenia biją dużo mocniej. Rzucona i wystrzelona rzecz leci najpierw prosto, a dopiero potem opada. Krótki zamach daje krótszy lot. Znacznik na ziemi, pniu albo stworzeniu pokazuje, gdzie trafisz. Strzały i bełty podnosisz i używasz znowu: co ${shooters.bow!.uses}. strzał pęka jedna strzała, a co ${shooters.crossbow!.uses}. jeden bełt. ${recipeLink("obsidianArrow")} zadaje ${shooters.bow!.best!.power} pkt i pęka dopiero co ${shooters.bow!.best!.uses}. strzał.</p>
<h3>Pancerze</h3>${table(["Pancerz", "Gdzie", "Rany mniejsze o", "Wytrzyma ciosów"], keys<ItemId>(items).filter(isArmour).map((id) => { const { slot, blocks, wear, heavy, pockets, storm, snakes } = items[id].guard!; return [`${items[id].icon} ${items[id].name}`, { body: "tułów", head: "głowa", feet: "stopy" }[slot], `${blocks}%`, `${Math.ceil(100 / wear)}${heavy ? ", ciężki w wodzie" : ""}${pockets ? `, ${pockets} miejsca w kieszeniach` : ""}${storm ? ", chroni przed burzą" : ""}${snakes ? `, ukąszenia słabsze o ${Math.round(100 - snakes * 100)}%` : ""}`]; }))}<p>Załóż pancerz w plecaku. Na sobie nie zajmuje miejsca, a osłony na tułów, głowę i stopy się sumują. Kamizelka kuloodporna leży tylko na dolnych poziomach bunkrów, a zbroja konkwistadora w fortach: znajdziesz je, ale nie zrobisz. Pomaga na ugryzienia, ciosy, pułapki i kamienie z wulkanu, ale nie na burzę, głód ani wodę. Zniszczony chroni słabiej. Naprawisz go w warsztacie, gdy masz go w plecaku.</p>`;
}

function structures(): string {
  const craftedAt = (id: BuildingId) => recipeIds.filter((one) => recipes[one].station === id), ids = keys<BuildingId>(buildings), kinds = keys<PieceKind>(pieceTypes);
  const boxes = keys<StoreKind>(stores).filter((id) => recipeIds.some((one) => { const { result } = recipes[one]; return result.kind === "store" && result.id === id; }));
  const maker = (kind: "building" | "store", id: string) => recipeIds.find((one) => { const { result } = recipes[one]; return result.kind === kind && result.id === id; })!;
  return `<p>Stanowisko działa, gdy stoisz obok, a schronienie i ognisko do ${CAMP_RANGE} m. Domów i tratw nie robi się z receptur: rysujesz plan, wybierasz miejsce i budujesz po kawałku, z młotkiem w plecaku.</p>
<h3>Obóz, warsztaty i urządzenia</h3>${table(["Budowla", "Do czego", "Materiały", "Co się tu robi"], ids.map((id) => { const one = maker("building", id), made = craftedAt(id); return [`${buildings[id].icon} ${recipeLink(one)}`, safe(recipes[one].purpose), chips(recipes[one].requirements), made.length ? made.map((one) => recipeLink(one)).join(", ") : "nic"]; }))}
<h3>Części domu</h3><p>Dom ma do czterech poziomów, na które prowadzą schody albo drabina. Dwa domy postawione obok siebie łączą się drzwiami, a w gotową ścianę można później wstawić okno albo drzwi.</p>${table(["Część", ...materialIds.map((id) => `${houseMaterials[id].icon} ${houseMaterials[id].name}`)], kinds.map((kind) => [pieceTypes[kind].name, ...materialIds.map((id) => (id !== "wood" && pieceType(kind, id) === pieceTypes[kind] ? "jak z desek" : chips(pieceType(kind, id).needs)))]))}
<ul>${each(materialIds, (id) => `<li><strong>${houseMaterials[id].name}.</strong> ${houseMaterials[id].about}</li>`)}</ul>
<h3>Pojemniki i meble</h3>${table(["Rzecz", "Miejsca", "Materiały", "Uwagi"], boxes.map((id) => { const one = maker("store", id); return [`${stores[id].icon} ${recipeLink(one)}`, stores[id].holds ? needsList(stores[id].holds).map(([what, count]) => `${low(items[what].name)}: ${count}`).join(" albo ") : stores[id].slots ? String(stores[id].slots) : "brak", chips(recipes[one].requirements), safe(recipes[one].purpose)]; }))}
<p>Zaczynasz bez plecaka i masz przy sobie ${SLOTS.pockets} miejsc. Plecak dodaje kolejne: ${keys<ItemId>(items).filter((id) => items[id].carry).map((id) => `${low(items[id].name)} ${items[id].carry}`).join(", ")}. Liczy się tylko największy. Gdy zrobiona rzecz się nie zmieści, leży przed tobą i czeka, aż ją podniesiesz. Kosz, skrzynię, beczkę i posłanie weźmiesz w obie ręce razem z zawartością: stań obok i dotknij „Weź w ręce”. Większe rzeczy tylko przesuniesz. Skrzynie i walizki znalezione na wyspach nie znikają po otwarciu: zostają jako pojemniki (${(Object.keys(stores) as StoreKind[]).filter(isFound).map((id) => `${low(stores[id].name)} ${stores[id].slots}`).join(", ")} miejsc), które też weźmiesz w ręce i zaniesiesz do bazy. Przy pojemniku wybierz „Przekładaj”: ustawiasz, ile sztuk przechodzi za jednym dotknięciem, i przenosisz rzeczy z plecaka albo prosto z jednego pojemnika do drugiego. Stary worek leży na plaży przy twoim rozbitym statku, a z igłą, skórą i nicią go powiększysz. Łóżko pod dachem przyspiesza leczenie we śnie ${number(BUNK.sleep, 2)} raza.</p>`;
}

function rafts(): string {
  const plans = keys<RaftTemplate>(raftTemplates), home = homeNeeds({ plan: raftTemplates.home.plan, built: raftPieces(raftTemplates.home.plan).map(({ id }) => id) });
  return `<p>Jedyną łodzią jest tratwa. Rysujesz jej plan na siatce, budujesz ją na brzegu i spychasz na wodę. Dwie tratwy leżące obok siebie można połączyć w jedną.</p>
<h3>Części tratwy</h3>${table(["Część", "Materiały na jedno pole", "Narzędzie"], keys<RaftPart>(raftParts).map((id) => [`${raftParts[id].icon} ${raftParts[id].name}`, chips(raftParts[id].needs), raftParts[id].tool ? chip(raftParts[id].tool!) : "młotek"]))}
<h3>Gotowe plany</h3>${table(["Plan", "Pola", "Prędkość", "Kadłub", "Materiały razem"], plans.map((id) => { const { name, plan } = raftTemplates[id], { speed, hull } = traitsOf(plan); return [name, String(plan.deck.length), `${number(speed)} m/s`, String(hull), chips(raftCost(raftPieces(plan)).needs)]; }))}
<ul><li><strong>Silnik.</strong> Bak starcza na ${SEA.tank} minut na zegarze gry, a kanister na ${SEA.can}. Paliwo robi rafineria albo wyrzuca je morze.</li><li><strong>Skrzynia na pokładzie</strong> daje ${RAFT_CHEST} miejsc. Tonie razem z tratwą.</li><li><strong>Naprawa.</strong> Jedna kłoda przywraca ${SEA.repairPerWood} punktów kadłuba.</li></ul>
<h3>Powrót do domu tratwą</h3><p>To drugie zakończenie. Tratwa musi mieć: ${home.map(({ kind, wanted }) => `${low(raftParts[kind].name)}${wanted > 1 ? ` na ${wanted} polach (albo kadłub łodzi)` : ""}`).join(", ")}. Plan „${raftTemplates.home.name}” spełnia te warunki. Kadłub musi być sprawny co najmniej w połowie, a zapas jedzenia wart ${VOYAGE.food} punktów sytości, z kompasem ${VOYAGE.foodWithCompass}. To ${Math.ceil(VOYAGE.food / items.cookedFish.restores!.hunger!)} gotowanych ryb, a z kompasem ${Math.ceil(VOYAGE.foodWithCompass / items.cookedFish.restores!.hunger!)}.</p>`;
}

/** Leki od najsłabszego do najmocniejszego i to, na co pomagają. */
function medicines(atlas: Atlas): string {
  const list = itemIds.filter(isMedicine).sort((a, b) => items[a].restores!.health! - items[b].restores!.health!), helps = { bleeding: "krwawienie", venom: "jad" }, { deep, lasts, perHour, floor } = AILMENTS;
  return `<p>Cios, który zabierze co najmniej ${deep} zdrowia, zostawia głęboką ranę: krwawisz przez ${lasts.bleeding / 60} godziny i tracisz ${perHour.bleeding} zdrowia na godzinę. Jad węży i pająków działa ${lasts.venom / 60} godzin i zabiera ${perHour.venom} na godzinę. Jedno i drugie mija samo i nie zabije, bo zatrzymuje się przy ${floor} zdrowia, ale lepiej od razu użyć leku. Pancerz osłabia ciosy, więc rzadziej się krwawi.</p>
${table(["Lek", "Zdrowie", "Zatrzymuje", "Skąd"], list.map((id) => [`<span id="rzecz-${id}">${items[id].icon} ${safe(items[id].name)}</span>`, `+${items[id].restores!.health}`, (items[id].cures ?? []).map((one) => helps[one]).join(", ") || "nic", [...makersOf(id).map((one) => recipeLink(one)), ...new Set(sourcesOf(id, atlas).map(({ text }) => low(safe(text.split(":")[0]!))))].join(", ")]))}
<p>Skrzynki z lekami, białe z czerwonym krzyżem, stoją w bunkrach i przy wrakach samolotów i statków. Aloes rośnie na plażach, sawannach i zboczach, a guako w dżungli i na bagnach. Zerwane zioła wyrastają po kilku dniach w innym miejscu na tym samym terenie.</p>`;
}

function food(atlas: Atlas): string {
  const list = itemIds.filter((id) => items[id].category === "food" && !isMedicine(id)).sort((a, b) => (items[b].restores?.hunger ?? 0) - (items[a].restores?.hunger ?? 0)), sign = (value = 0) => (value ? `${value > 0 ? "+" : "−"}${Math.abs(value)}` : "0");
  return `${table(["Jedzenie", "Sytość", "Napojenie", "Zdrowie", "Psuje się", "Skąd"], list.map((id) => { const { restores = {}, spoils, hearty } = items[id]; return [`<span id="rzecz-${id}">${items[id].icon} ${safe(items[id].name)}</span>${hearty ? " <small>rozgrzewa</small>" : ""}`, sign(restores.hunger), sign(restores.thirst), sign(restores.health), spoils ? "tak" : "nie", [...makersOf(id).map((one) => recipeLink(one)), ...sourcesOf(id, atlas).map(({ text }) => low(safe(text.split(":")[0]!)))].join(", ") || (id === "rawWater" ? "zbieracz deszczówki i studnia" : "nieudane gotowanie")]; }))}
<ul><li><strong>Świeże jedzenie</strong> psuje się o świcie. W piwniczce każda sztuka ma ${CELLAR}% szans, że się zepsuje.</li><li><strong>Łowienie.</strong> Ławice pływają przy brzegu, więc łowi się z plaży albo stojąc w wodzie. Z głębszej wody łowisz przyciskiem „Łów ryby”: z tratwy (ryby wracają tam po ${FISHING.seaRegrow} dniach) i z długiego pomostu (po ${FISHING.pierRegrow}). <em>Wędka:</em> zatnij, gdy spławik się zanurzy, i ciągnij, ale puść, kiedy ryba szarpie. <em>Rzutka:</em> okrągła sieć z kamieniami, rzuć ją, gdy cień ryb wpłynie na zielone pole, i wciągnij. Łapie 2 albo 3 ryby, ale masz tylko ${FISHING.net.throws} rzuty. <em>Włócznia:</em> ${FISHING.throws} rzuty na płyciźnie. Łowisz tym, co trzymasz w ręce.</li><li><strong>Bojka.</strong> Klatka na homary leży pod wodą, a nad nią pływa czerwona bojka z chorągiewką. Gdy bojka szarpie, coś się złapało: podejdź i wyciągnij klatkę na linie.</li><li><strong>Pułapki.</strong> Łapią o świcie i o zmroku, a zdobycz czeka w nich ${TRAPPING.keeps} dni. Z przynętą szansa rośnie: ${trapIds.map((id) => `${low(buildings[id].name)} ${traps[id].chance}%${traps[id].baited > traps[id].chance ? `, z przynętą ${traps[id].baited}%` : ""}`).join("; ")}. Po kilku zdobyczach trzeba je naprawić, a sztorm psuje te w morzu. Druga taka sama na jednym terenie łapie słabiej.</li><li><strong>Od ogniska do kuchni.</strong> Nad ogniskiem pieczesz ryby i warzywa, a gdy obłożysz je kamieniami i dostawisz ruszt, także mięso i szaszłyki. Trójnóg z garnkiem robi zupy, gulasze i kompot, a kuchnia także sałatki, dżem i słoiki. Kamienny piec piecze i wędzi na zapas, bez pilnowania ognia.</li><li><strong>Gotowanie na żywo.</strong> Przy ognisku, trójnogu i w kuchni sam wybierasz składniki. Zdjęte w najlepszej chwili dają więcej, a za późno zostają przypalone resztki.</li><li><strong>Ciepły posiłek</strong> („rozgrzewa”) sprawia, że stamina wraca szybciej.</li><li><strong>Naczynia.</strong> Wodę nosisz tylko w naczyniach: ${needsList(vessels).map(([id, count]) => `${low(items[id].name)} mieści ${count}`).join(", ")}. Drewniana beczka trzyma wodę w obozie, a metalowa wodę, ropę albo paliwo, zawsze jedno naraz. Gotowanie i podlewanie obok bierze wodę prosto z beczki.</li><li><strong>Woda.</strong> Surowa poi słabiej niż przegotowana. Zbieracz mieści ${COLLECTOR.holds} porcji, a studnia ${WELL.holds} i musi stać ${WELL.inland} m od morza.</li></ul>
<h3>Grządki</h3>${table(["Roślina", "Dni", "Plon"], keys(crops).map((id) => [`${items[id].icon} ${crops[id].name}`, String(crops[id].days), `${crops[id].yields} szt.`]))}<p>Dzień liczy się w całości tylko na podlanej ziemi. Na suchej roślina rośnie o ${Math.round((1 - GROWTH.dry) * 100)}% wolniej, a kompost przyspiesza ją o ${GROWTH.compost * 100}%.</p>`;
}

function undergrounds(atlas: Atlas): string {
  const about: Record<SiteKind, string> = {
    cave: "Wchodzi się prosto z powierzchni.", temple: "Drzwi są na szczycie piramidy, a schody prowadzą w głąb.",
    fort: `Lochy dzielą dwie bramy. ${locks[0]!.key} leży w gnieździe dzików, a ${low(locks[1]!.key)} za pierwszą bramą. Od środka bramę otwiera rygiel, więc nie da się tam utknąć.`,
    bunker: "Ma dwa poziomy. Winda rusza po włączeniu generatora, a kanister paliwa leży obok niego. Drabina działa dopiero po odryglowaniu włazu od dołu. Nazwy tych urządzeń są wymalowane na ścianach obok.",
  };
  return `${each(keys(siteIcon), (kind) => `<h3>${siteIcon[kind]} ${{ cave: "Jaskinie", temple: "Świątynie", fort: "Forty", bunker: "Bunkry" }[kind]}</h3><p>${about[kind]}</p>${table(["Miejsce", "Gdzie", "Łupy", "Kto tam mieszka"], sites.flatMap((site, id) => {
    if (site.kind !== kind) return [];
    const { things, animals: beasts } = atlas.sites[id]!, loot = keys<NodeKind>(things).filter((one) => things[one]! >= 0.5 && !gatherNodes[one].page && !gatherNodes[one].hint && gatherNodes[one].key === undefined);
    return [[`<span id="podziemia-${id}">${site.name}</span>`, place(site.zone), `${loot.map((one) => `${low(gatherNodes[one].name)} × ${Math.max(1, Math.round(things[one]!))}`).join(", ")}${site.tunnel ? `<br><em>Zalany tunel, ${site.tunnel.cells * TILE} m pod wodą. Za nim: ${nodeList(site.tunnel.loot)}.</em>` : ""}`, keys<CreatureId>(beasts).filter((one) => beasts[one]! >= 0.5).map((one) => `${creatures[one].icon} ${low(creatures[one].name)} × ${Math.round(beasts[one]!)}`).join(", ")]];
  }))}`)}
<ul><li><strong>Światło.</strong> Pochodnia pali się ${LIGHT.torch} minut na zegarze gry, a bateria w latarce ${LIGHT.battery}. Woda gasi pochodnię.</li><li><strong>Gniazdo.</strong> W jaskiniach, świątyniach i bunkrach leży w nim wskazówka: po jej znalezieniu gra pokazuje kierunek i odległość do skarbu.</li><li><strong>Puste miejsca.</strong> Zabrane łupy i pokonane potwory nie wracają.</li></ul>
<h3>Zatopione wraki</h3><p>Wystarczy wypłynąć, popatrzeć w dół i płynąć. Popatrz w górę i płyń, a postać sama wystawi głowę nad wodę i złapie oddech. Tratwa, z której skaczesz, czeka na kotwicy: podpłyń i wybierz „Na tratwę”. Wdech starcza na ${DIVE.lungs} s, butla na ${DIVE.tank} s, a z rurką oddycha się do ${DIVE.snorkel} m głębokości.</p>${table(["Wrak", "Gdzie", "Głębokość", "Skarb i ładunek", "Zagrożenia"], wrecks.map(({ name, island, depth }, id) => { const { treasure, loot, sharks, barracudas, morays, jellyfish } = cargo[id]!; return [name, islands[island]!.name, `${depth} m`, `<strong>${low(gatherNodes[treasure].name)}</strong>, ${nodeList(loot)}`, ([["rekin", sharks], ["barakuda", barracudas], ["murena", morays], ["meduza", jellyfish]] as const).filter(([, count]) => count).map(([kind, count]) => `${kind} × ${count}`).join(", ")]; }))}<p>Poza nimi nurkuje się w dowolnym miejscu morza. Na dnie są rafy, głazy, małże z perłami i małe wraki, o których nie mówi żadna boja.</p>`;
}

function beasts(atlas: Atlas): string {
  const all = keys<CreatureId>(creatures), foes = all.filter((id) => creatures[id].threat), sea: Partial<Record<CreatureId, string>> = { reefShark: "morze, przy pływających wpław", dolphin: "morze, przy tratwie", manta: "morze, przy wrakach", seaTurtle: "morze, przy wrakach", cannibal: "przy bazie, podczas najazdu", cannibalBrute: "przy bazie, podczas najazdu", worker: "twoja baza", workerWoman: "twoja baza" };
  const night = [...new Set(Object.values(nightAnimals))].map((id) => `${low(animals[id].name)} (rany ${animals[id].minDamage}-${animals[id].maxDamage})`).join(" i ");
  const moonlight = `<p>Noc bywa jasna albo ciemna. Księżyc przechodzi wszystkie fazy co ${MOON.days} dni: w pełni wschodzi o zmroku i świeci do rana, a w nów nie widać go wcale. Pierwsza pełnia wypada około ${nextFullMoon(1)}. dnia.</p>`;
  return `<h3>Groźne</h3>${table(["Stworzenie", "Zdrowie", "Rany", "Jak je podejść", "Gdzie", "Zostawia"], foes.map((id) => { const { name, icon, threat } = creatures[id]; return [`${icon} ${name}`, String(threat!.health), `${threat!.minDamage}-${threat!.maxDamage}`, threat!.habit, sea[id] ?? haunts(id, atlas), [...(carcassOf(id) ? [`tuszę: ${carcasses[carcassOf(id)!].gives.map((one) => `${low(items[one.id].name)} × ${one.count}`).join(", ")}`] : []), ...threat!.loot.map((one) => `${low(items[one.id].name)} ${one.chance}%`)].join(", ") || "nic"]; }))}
<h3>Tusze i skóry</h3><p>Duże zwierzę zostaje na ziemi. Z nożem oprawisz je na miejscu przyciskiem „Oprawiaj” albo podniesiesz i zaniesiesz do obozu. Do rana tusza gnije i zostają z niej tylko kości. Surowa skóra wytrzyma dwie noce, więc oczyść ją nożem (${recipeLink("scrapedHide")}). Oczyszczona już się nie psuje. Powieś ją na stojaku (${recipeLink("rack")}): mieści ${HIDES.rack} skóry, a schną one ${HIDES.days} suche dni, w deszcz wcale. </p><h3 id="agawa">Agawa i szycie</h3><p>Agawa rośnie na plażach, sawannach i zboczach. Jej liście zetniesz tylko nożem. Z kolca na końcu liścia jest igła (${recipeLink("needle")}), a ze środka włókno. Nożem wyskrobiesz go mało: ${recipes.agaveFiber.count} z ${recipes.agaveFiber.requirements.agave} liści. ${recipeLink("decorticator")} daje ${recipes.crankedFiber.count} z ${recipes.crankedFiber.requirements.agave}. Składa się z ramy z desek, bębna z ostrzami (${recipeLink("roller")}), korby (${recipeLink("crank")}) i kamieni, które dociskają liść. Z włókna jest nić (${recipeLink("thread")}), sznurek i płótno. Nić zrobisz też ze ścięgna, a igłę z kości albo z ości ryby. Ścięta agawa wyrasta po kilku dniach w innym miejscu na tym samym terenie, a w grządce możesz sadzić własną.</p>
<h3>Bezpieczne</h3><p>Same nie atakują. Kraba, kapibarę, żółwia, małpę i papugę upolujesz na mięso: podejdź z bronią w ręce, najlepiej skradając się, albo rzuć włócznią. Najprostszą włócznię robi się nożem z kija albo z bambusa, a bambusowa sięga najdalej. Bronić się można zawsze, także bez sił, tylko cios jest wtedy o połowę słabszy.</p><ul>${each(all.filter((id) => !creatures[id].threat), (id) => `<li><strong>${creatures[id].icon} ${creatures[id].name}.</strong> ${sea[id] ? `${sea[id]!.charAt(0).toUpperCase()}${sea[id]!.slice(1)}` : haunts(id, atlas)}.</li>`)}</ul>
<h3>Pułapki i inne zagrożenia</h3><ul class="columns">${each(keys(hazards), (id) => `<li>${hazards[id].icon} ${hazards[id].name}: rany ${hazards[id].minDamage}-${hazards[id].maxDamage}</li>`)}</ul>
<p>Nocą do śpiących podchodzi ${night}. Ognisko razem ze schronieniem chroni całkowicie, a w świetle lampy nie zaatakuje cię żadne zwierzę.</p>${moonlight}`;
}

/** Pomost: gdzie go zacząć i co daje. */
const piers = () => `<h3>Pomost</h3><p>Stań na plaży blisko wody i zbuduj pierwszy odcinek (${recipeLink("pier")}). Zaczyna się równo z piaskiem i biegnie prosto w morze, a każdy ma ${PIER.span} m. Następne dostawiasz z końca pomostu przyciskiem „Dostaw”. Gdy pod końcem jest dość głęboko, podpłyń tratwą i wybierz „Przycumuj”: tratwa zostaje na wodzie, więc nie trzeba jej potem spychać z piasku. Z pokładu nie spadniesz przypadkiem, ale możesz zeskoczyć do wody. Wraca się przyciskiem „Na pomost”.</p>`;

/** Osada tubylców: jak się zachować, co przynieść i co grozi za napaść. */
function tribe(): string {
  const price = amends.map((set) => needsList(set).map(([id, count]) => `${low(items[id].name)} × ${count}`).join(", ")).join(" albo ");
  return `<p>Osada stoi na terenie ${place(VILLAGE_ZONE)}, przodem do morza: osiem chat wokół ogniska i ruiny kościoła. Zbudowali go polscy misjonarze, dlatego mieszkańcy mówią po polsku. Mają swój dzień: gotują, łowią, tkają, uprawiają ogród i rąbią drewno, a dzieci gonią się po placu, w południe i wieczorem jedzą przy ognisku, a nocą śpią. Co siódmy dzień rano spotykają się w kościele.</p>
<ol class="steps"><li><h3>Schowaj broń</h3><p>Kto trzyma w ręce broń, siekierę albo nóż, z tym nikt nie porozmawia. Potem podejdź do kogokolwiek i się przywitaj (zaufanie +${TRIBE.greeting}).</p></li><li><h3>Przynoś dary</h3><p>Osada przyjmuje jeden dar dziennie. Od zaufania ${TRIBE.friend} uznają cię za przyjaciela i raz dziennie dostaniesz miskę gulaszu.</p></li><li><h3>Nie buduj</h3><p>Na całej Wyspie Ognia tubylcy nie pozwalają stawiać budowli, domów ani pojemników. Tratwę możesz tam naprawić i zbudować.</p></li></ol>
<h3>Dary i zaufanie</h3><ul class="columns">${each((Object.entries(gifts) as [ItemId, number][]).sort((a, b) => b[1] - a[1]), ([id, worth]) => `<li>${items[id].icon} ${items[id].name}: +${worth}</li>`)}</ul>
<h3 id="handel">Handel</h3><p>Od zaufania ${MARKET.from} osada handluje. Płacisz złotymi monetami albo perłami (perła to ${MARKET.pearl} monet), a przyjaciel płaci ${MARKET.friend}% ceny. Każdego dnia towar jest od nowa.</p>
${table(["Towar", "Cena", "Dziennie"], wares.map(({ id, count, price, daily }) => [`${items[id].icon} ${items[id].name} × ${count}`, `${price} 🪙`, String(daily)]))}
<p>Osada kupuje też od ciebie, za najwyżej ${MARKET.purse} monet dziennie: ${(Object.entries(wanted) as [ItemId, number][]).map(([id, price]) => `${low(items[id].name)} (${price})`).join(", ")}.</p>
<h3 id="jency">Wykup jeńców</h3><p>W zagrodzie za chatami osada trzyma ludzi, których odbiła wrogom albo złapała na swojej ziemi. Na początku jest ich ${CAPTIVES.first}, a następna osoba trafia tam co ${CAPTIVES.every} dni. Okup przyjmą tylko od przyjaciela. Wykupiony od razu jest wolny i czeka przy ognisku jako gość.</p><ul>${each(captives.filter(({ price }) => price), ({ name, price, skill }) => `<li><strong>${name}.</strong> Okup ${price} 🪙, najlepiej zna się na ${trades[skill]}.</li>`)}</ul>
<h3 id="pracownicy">Pracownicy i spichlerz</h3><p>Wolnych ludzi można zaprosić do bazy, a <a href="#uciekinierzy">uratowani uciekinierzy</a> zostają w niej sami. Potrzebny jest spichlerz, wolne miejsce pod dachem do ${CREW.reach} m od niego (schronienie albo pokój na parterze), wolne łóżko pod tym dachem i jedzenie na dzień dla wszystkich. Zaproszona osoba przypływa o świcie.</p><p>Każdy pracownik ma swoje łóżko: posłanie (${recipeLink("cot")}) albo zwykłe łóżko (${recipeLink("bunk")}). Postaw je w pokoju na parterze albo tuż obok schronienia, a jedno schronienie osłania jedno łóżko. Nowa osoba dostaje pierwsze wolne, a w zakładce ludzi przydzielisz inne. Kto nie ma łóżka, ten nie odejdzie, ale nie będzie pracować.</p>
<ul><li>Każdy zjada ze spichlerza ${CREW.eats} sytości na dobę. Sadzonki i surowe warzywa się nie liczą.</li><li>Kto głoduje albo nie ma gdzie spać, ten nie pracuje, a po ${CREW.patience} takich dniach z rzędu odchodzi do osady. Można wtedy zaprosić go znowu.</li><li>Pracują ${CREW.hours.length} razy dziennie, między ${CREW.hours[0]}:00 a ${CREW.hours.at(-1)}:00, także gdy cię nie ma. Biorą i odkładają rzeczy tylko w spichlerzu i w składziku. Narzędzia i wodę mają swoje.</li></ul>
${table(["Praca", "Co daje", "Czego potrzebuje"], [["🌱 Ogród", "Podlewa, zbiera i sadzi od nowa", "Grządki, sadzonki w spichlerzu"], ["🪤 Pułapki", "Zabiera zdobycz, zakłada przynętę, naprawia", `Pułapki do ${CREW.traps} m od spichlerza`], ["🪓 Drewno", "Kłoda i gałąź za każdym razem", "Składzik"], ["🍲 Kuchnia", "Gotuje i wędzi to, co świeże", "Ogień, a do wędzenia kamienny piec i patyki"], ["🔥 Ogień", "Dokłada drewna w dzień i w nocy, a zgaszony ogień rozpala", "Ognisko i patyki w składziku albo w spichlerzu"], ["🛠️ Warsztat", `Półprodukt, który wskażesz, do ${CREW.enough} sztuk`, "Stanowisko z receptury i materiały"]])}
<h3>Gdy ich zaatakujesz</h3><p>Uderzenie albo strzał do kogokolwiek z osady obraża wszystkich. Bezbronni chowają się w chatach, a czterech wojowników rusza na ciebie. Nie gonią dalej niż do kamienia darów, który leży przed bramą od strony morza. Połóż na nim ${price}, a osada ci wybaczy, ale zaufanie zaczniesz od zera.</p>
<p>Przed erupcją i gdy drapieżnik podejdzie do osady, mieszkańcy też chowają się w chatach. Wojownicy przepędzają zwierzęta, a dachy chat chronią także ciebie przed kamieniami z wulkanu.</p>`;
}

function raids(): string {
  const { from, worth, pause, hours, warning, lookout, stays, size, rout, spikes, tower, grabs, near, gold, chase, chasers } = RAID, real = (minutes: number) => lasting(minutes / CLOCK.perSecond);
  return `<p>Kanibale to osobne plemię, zawsze wrogie. Z osadą na Wyspie Ognia nie mają nic wspólnego, a rozmawiać z nimi się nie da. Przypływają długimi łodziami tam, gdzie stoi twoja baza, na każdą wyspę.</p>
<h3>Kiedy przypływają</h3><ul><li>Najwcześniej ${from}. dnia i tylko do bazy, w której jest co zabrać: liczy się co najmniej ${worth} budowli, pokoi, pełnych pojemników i pracowników (pracownik za dwa). Palisada, wieża i dzwon się nie liczą.</li><li>Potem co ${pause[0]}-${pause[1]} dni, między ${hours[0]}:00 a ${hours[1]}:00, nigdy w burzę.</li><li>Jest ich od ${size[0]} do ${size[1]}. Im większa baza, tym więcej.</li><li>Łodzie widać około ${real(warning)} przed lądowaniem, a z wieżą strażniczą ${real(warning + lookout)}. Z daleka ostrzega tylko dzwon: słychać go na całej wyspie i budzi śpiących.</li></ul>
<h3>Jak walczą</h3><ul><li>Podchodzą z kilku stron i biegną od osłony do osłony: za drzewa, skały i głazy. Biegnie najwyżej połowa naraz, a reszta w tym czasie rzuca oszczepami.</li><li><strong>Kiedy trafić:</strong> gdy przebiegają i gdy wychylają się do rzutu. Czerwony kryształ nad głową znaczy, że napastnik jest odsłonięty. Kto siedzi w kryjówce, tego można zajść z boku i zaskoczyć mocnym ciosem.</li><li>Oszczep zatrzyma drzewo, dom i palisada, a unik w porę też wystarczy. Kto stoi w miejscu, tego łatwo trafić.</li><li>Ci z maczugami biegną na wprost. Wręcz walczy naraz najwyżej dwóch.</li><li>Co trzeci dobiera się do pojemników: zabiera do ${grabs} sztuk i ucieka do łodzi. Drewna, kamieni i silników nie rusza.</li><li>Gdy padnie ${Math.round(rout * 100)}% z nich, reszta ucieka i porzuca zdobycz, a w łodziach zostaje ${gold[0]}-${gold[1]} złotych monet i czasem perła. Bez tego odpływają sami po około ${real(stays)}.</li></ul>
<h3 id="uciekinierzy">Uciekinierzy</h3><p>Co jakiś czas (${chase}% najazdów) kanibale nie napadają, tylko gonią bezbronnego człowieka, który ucieka do twojej bazy. Jest ich wtedy najwyżej ${chasers}. Najwyżej dwóch naraz próbuje go złapać, a złapanego ciągną powoli do łodzi. Każde trafienie w tego, kto go trzyma, uwalnia uciekiniera. Brama jest dla niego otwarta. Uratowana osoba od razu zostaje w bazie jako pracownik, jeśli masz spichlerz, jedzenie i wolne łóżko pod dachem. Jeśli nie, popłynie do osady i tam poczeka na zaproszenie. Są to: ${runaways.map((who) => `${captives[who]!.name} (${trades[captives[who]!.skill]})`).join(", ")}.</p>
<h3>Obrona</h3>${table(["Budowla", "Co daje"], [["🪵 Palisada", `Odcinki same dostawiają się koniec do końca: stań przy końcu muru i wybierz „Dostaw”. Wytrzymuje ${toughness.palisade!.hits} uderzeń i da się ją naprawić. Stojąc tuż za nią, strzelasz ponad nią.`], ["🚪 Brama", `Przechodzisz ty i pracownicy. Obcy i zwierzęta muszą ją wyważyć (${toughness.gate!.hits} uderzeń).`], ["🔺 Zaostrzone pale", `Ranią za ${spikes} i na chwilę spowalniają każdego, kto przez nie biegnie.`], ["🗼 Wieża strażnicza", `Wejdź na nią po drabinie i strzelaj z góry z łuku albo z kuszy: nikt nie dosięgnie cię tam bronią, ale włócznie kanibali dolatują. Łodzie widać wcześniej, a gdy w bazie są pracownicy, ktoś z nich strzela z łuku (rana ${tower.power}, zasięg ${tower.reach} m).`], ["🔔 Dzwon alarmowy", "Ostrzega na całej wyspie."]])}
<p>Podczas najazdu pracownicy chowają się pod dachem i nic im nie grozi. Gdy jesteś dalej niż ${near} m od bazy, o wyniku decydują palisada, wieża, dzwon i liczba pracowników: dobrze umocniona baza obroni się sama.</p>`;
}

function volcano(): string {
  const { first, pause, warning, last, lasts, house, roof, hit } = ERUPTION, real = (minutes: number) => lasting(minutes / CLOCK.perSecond);
  const reach = (within: number, before: number) => (within === Infinity ? `dalej niż ${number(before / 1000)} km` : before ? `do ${number(within / 1000)} km` : `do ${number(within / 1000)} km, czyli na samej wyspie wulkanu`);
  return `<p>Wulkan stoi na terenie ${place(CRATER_ZONE)}. Pierwsza erupcja przychodzi po ${first[0]}-${first[1]} dniach, a następne co ${pause[0]}-${pause[1]} dni.</p>
<ol class="steps"><li><h3>Drżenie ziemi</h3><p>${warning / 60} godziny przed erupcją (około ${real(warning)}) ziemia drży, a dym nad kraterem ciemnieje. Drugi, mocniejszy wstrząs jest ${last} minut przed wybuchem. Wstrząs budzi śpiących.</p></li><li><h3>Erupcja</h3><p>Trwa ${lasts} minut na zegarze gry, czyli około ${real(lasts)}. Na ziemi pojawiają się czerwone kręgi: tam za chwilę spadnie kamień. Wyjdź z kręgu. Trafienie zabiera ${hit.direct.damage} zdrowia, a upadek tuż obok ${hit.near.damage}. W pracującego kamienie nie celują.</p></li><li><h3>Schowaj się</h3><p>Pod dachem domu, chaty i stacji, w podziemiach i pod wodą nic ci nie grozi. Na morzu kamienie mogą uszkodzić tratwę, ale jej nie zatopią.</p></li><li><h3>Sprawdź dach</h3><p>Jeden kamień na erupcję może trafić w dom i zerwać od 1 do ${roof} części dachu najwyższego poziomu. Odbudujesz je jak każdą inną część. Reszta domu i skrzynie są bezpieczne.</p></li></ol>
<h3>Szansa, że kamień trafi w dom</h3>${table(["Odległość od krateru", "Szansa na erupcję"], house.map(({ within, chance }, i) => [reach(within, house[i - 1]?.within ?? 0), `${chance}%`]))}
<p>Część kamieni zostaje na ziemi: to zwykły kamień albo obsydian. Po każdej erupcji na wyspach stygną też duże skały: do ${ERUPTION.boulders[0].count} na teren przy wulkanie i po jednej daleko od niego. Odłupiesz z nich obsydian młotkiem albo kilofem. Po ${ERUPTION.sinks} dniach skała zaczyna zarastać i zapadać się w ziemię, a po ${ERUPTION.gone} znika. Oddanie Serca Góry kończy erupcje na zawsze (${"<a href=\"#fabula\">fabuła</a>"}).</p>
<h3>Stacja badawcza</h3><p>Zrujnowany budynek u stóp wulkanu, w połowie zasypany popiołem. Wejdziesz do niego po hałdzie popiołu. W środku są: ${nodeList(ruinShape("station").loot.map(([kind]) => kind).filter((kind) => !gatherNodes[kind].page))} oraz dwie strony dziennika. Sejsmograf dalej działa: odczytaj go, a powie, ile dni zostało do erupcji.</p>`;
}

function story(): string {
  return `<div class="spoiler"><p><strong>Ta część zdradza całą fabułę.</strong> Fabuły nie trzeba kończyć, żeby wrócić do domu.</p></div>
<h3>O co chodzi</h3><p>Na archipelag od wieków ktoś przypływa i nikt nie wraca. Przyczyną jest Serce Góry: kamień, który lud wysp trzymał w kraterze, żeby wulkan spał. Każda kolejna grupa zabierała go dalej od wulkanu, a wtedy góra się budziła i zmarli przestawali odpoczywać. Dlatego w podziemiach chodzą szkielety, mumie i zombi.</p>
<h3>Jak przejść wątek</h3><ol class="steps"><li><h3>Znajdź dwa słowniki</h3><p>${pages.helenaBook.title}: ${pagePlace("helenaBook")}. ${pages.friarBook.title}: ${pagePlace("friarBook")}. Razem tłumaczą tablice wyspiarzy na polski.</p></li><li><h3>Zdobądź szyfr do sejfu</h3><p>Jest na stronie „${pages[HEART.code].title}”: ${pagePlace(HEART.code)}.</p></li><li><h3>Otwórz sejf</h3><p>${siteAt(HEART.site).name} (${islandOf(siteAt(HEART.site).zone)}), dolny poziom. W środku leży Serce Góry.</p></li><li><h3>Oddaj Serce górze</h3><p>Popłyń na ${islands[zoneAt(HEART.zone).island]!.name.replace("Wyspa", "Wyspę")}, wejdź na brzeg krateru na terenie ${zoneAt(HEART.zone).name} i wybierz „Oddaj Serce”. Wulkan gaśnie, zmarli w podziemiach zasypiają na zawsze, a napis na końcu gry o tym wspomina.</p></li></ol>
<h3>Strony dziennika</h3><p>Możesz je zbierać w dowolnej kolejności. Tablice widać jako znaki, a listy po hiszpańsku, dopóki nie masz słowników.</p>${each(keys<ChapterId>(chapters), (id) => `<h4 class="chapter">${chapters[id].icon} ${chapters[id].name}</h4>${each(pageIds.filter((page) => pages[page].chapter === id), (page) => `<details id="strona-${page}"><summary><span>${pages[page].title}</span><em>${pagePlace(page)}</em></summary><blockquote>${safe(pages[page].text)}</blockquote></details>`)}`)}`;
}

const moving = () => `<h3>Bieg i skok</h3><ul><li><strong>Bieg</strong> jest o ${Math.round((RUN.pace - 1) * 100)}% szybszy od chodu. Włącza go przycisk „Biegnij”, a na komputerze przytrzymany Shift. Pełna stamina starcza na około ${Math.round(100 / -STAMINA.perMinute.run / CLOCK.perSecond)} sekund, a potem trzeba odetchnąć. W biegu szybciej chce się jeść i pić, a zwierzęta słyszą cię z większej odległości.</li><li><strong>Skok</strong> kosztuje ${JUMP.stamina} staminy (przycisk „Skok” albo spacja). Przeskoczysz nim zwalony pień, niski głaz, skrzynkę, węża i pułapkę. Drzew, wielkich skał i palisady nie przeskoczysz.</li><li>Z pniem w rękach się nie biega ani nie skacze.</li></ul>`;
const felling = () => `<h3>Drzewa, głazy i kokosy</h3><ul><li><strong>Drzewa i głazy nie odrastają.</strong> Każde ścięte drzewo znika na zawsze, więc wyspę da się kiedyś ogołocić, a wtedy ratuje tylko maszt radiowy. Wszystko, co z nich zostaje, leży na ziemi. Drobiazgi podnosisz garścią: wszystkie takie same naraz.</li><li><strong>Liany i bambusy wędrują.</strong> Po ścięciu miejsce zostaje puste, a po kilku dniach nowa roślina wyrasta gdzie indziej w tej samej okolicy: liana na innym drzewie, bambus na wolnej ziemi. Nigdy nie ma ich więcej niż na początku. Gdzie wytniesz wszystkie drzewa, tam nie będzie też lian.</li><li><strong>Pień</strong> nosi się w obu rękach, wolniej i bez broni. Obrabiasz go tam, gdzie leży: siekiera daje ${recipes.chopSticks.count} patyków, siekiera z młotkiem ${recipes.splitLog.count} kłody, a piła ${recipes.trunkPlank.count} desek.</li><li><strong>Kokosy dojrzewają co tydzień.</strong> Zielone trzymają się mocno. Na ${NUTS.ripe} dni przed spadnięciem brązowieją, a po ${NUTS.falls[0]}-${NUTS.falls[1]} dniach spadają pod palmę. Brązowy strącisz wcześniej, gdy trafisz go kamieniem albo patykiem.</li><li><strong>Rzucanie:</strong> weź kamień lub patyk do ręki, naciśnij „Celuj” i przytrzymaj. Kropki pokazują łuk lotu, a dłuższy zamach rzuca dalej.</li></ul>`;
const fires = () => `<h3>Skąd wziąć ogień</h3><p><strong>Ognisko</strong> najpierw układasz z 5 patyków, a potem stajesz obok i dotykasz „Rozpal”. Potrzebna jest podpałka: liść palmowy, wióry, kora albo hubka. Liście leżą pod palmami, a co kilka dni spadają nowe. Te same liście idą na pochodnie, dachy i plecionki. Wióry zostają, gdy strugasz patyk nożem. Trójnóg i kuchnię też trzeba raz rozpalić. <strong>Pochodnię weź do ręki i dotknij „Zapal”.</strong> W ciemności zapala się sama, jeśli jest od czego. Gdy jedna się dopala, następna od razu łapie od niej ogień.</p>
<ul><li><strong>Dwa patyki</strong> masz zawsze, ale pocieranie trwa najdłużej i męczy. W burzy pod gołym niebem są za mokre.</li><li><strong>Krzesiwo i hubka.</strong> Krzesiwo robi się ze złomu i kamienia, a hubkę z kory i włókna. Zamiast hubki wystarczą wióry. Działają też w burzy.</li><li><strong>Zapałki</strong> bywają w walizkach i skrzyniach przy wrakach. Jedna to jedno zapalenie.</li><li><strong>Zapalniczka</strong> leży w szafce oficera w bunkrze i starcza na 20 razy.</li><li><strong>Ognisko albo paląca się pochodnia</strong> nic nie kosztują.</li></ul>
<h3>Żeby ogień nie zgasł</h3><p>Drewno się wypala. Stań przy ogniu i dotknij „Dołóż” albo wybierz drewno w oknie gotowania. Mieści się go na ${HEARTH.holds / 60} godzin. Gdy zgaśnie, dołóż patyków i rozpal ogień jeszcze raz. W bazie może go pilnować pracownik.</p>
${table(["Drewno", "Ognisko z patyków", "Z kamieniami, z rusztem i trójnóg", "Kuchnia"], logs.map((log) => [`${items[log].icon} ${items[log].name}`, ...(["campfire", "fireRing", "kitchen"] as const).map((id) => hoursOf(HEARTH.logs[log] / HEARTH.spends[id]))]))}
<ul><li><strong>Ognisko z patyków:</strong> ryba, bataty, kukurydza i węgiel.</li><li><strong>Kamienie dookoła</strong> trzymają żar i można na nich postawić garnek: woda, sól, maść i homar.</li><li><strong>Ruszt na dwóch stojakach</strong> dostawiasz do ogniska w kamieniach: mięso i szaszłyki.</li></ul>
<h3>Ostrze z muszli</h3><p>Rozbij muszlę kamieniem. Ostrze zastąpi nóż przy jednej robocie, na przykład przy cięciu agawy, i pęknie.</p>`;
const beginning = () => `<ul>${each(lookIds, (id) => `<li><strong>${looks[id].name}:</strong> ${looks[id].about.toLowerCase()}.</li>`)}</ul><p>Postacie różnią się tylko wyglądem. Potem wybierasz, co się stanie po śmierci: przy „Jednym życiu” gra się kończy, a przy „Kolejnym rozbitku” na plaży budzi się następna osoba, którą znów wybierasz. Wyspa, budowle i zapasy wtedy zostają. Tej zasady nie da się zmienić w trakcie gry.</p><p>Co robić dalej, mówi dziennik w plecaku: są w nim cele od pierwszego noża do ratunku. Na ekranie cel pojawia się tylko na chwilę.</p><p>Poszukaj kompasu: pierwszy leży przy statku, z którego cię wyrzuciło, a następne przy rozbitych samolotach i statkach, a z kuźnią zrobisz go z igły. Dopóki masz go w plecaku, na ekranie widać strony świata, a złota strzałka na obręczy pokazuje drogę do domu albo schronienia. Obok leży zwinięta mapa, a pod palmami w pobliżu kokosy strącone przez sztorm: to jedzenie na pierwsze dni. Przycisk „Mapa” na ekranie działa od początku i pokazuje teren, który już widziałeś, a z tą mapą także znalezione jaskinie, ruiny i wraki.</p>`;
const together = () => `<p>To próba. Wejdź na <a href="../razem/">stronę wspólnej wyspy</a>, wybierz postać i załóż nową wyspę, a potem wyślij zaproszenie drugiej osobie. Każdy gra na swoim telefonie i wybiera inną postać.</p>
<ul><li><strong>Co już działa:</strong> chodzenie, zbieranie, wytwarzanie, ognisko i szałas. Zwierząt, domów, tratw, skrzyń, podziemi i pływania jeszcze nie ma.</li><li><strong>Rzeczy.</strong> Zaczynasz z pustym plecakiem, a obok leżą szczątki łodzi. Są dla każdego, kto je podniesie. Żeby coś dać drugiej osobie, połóż to na ziemi.</li><li><strong>Jedzenie.</strong> Gdy dołącza druga osoba, owoców, ryb i kokosów przybywa co świt, aż jest ich o ${Math.round(CROWD.each * 100)}% więcej. Gdy odejdzie, wraca to powoli do dawnej ilości.</li><li><strong>Przerwa w grze.</strong> Po krótkiej przerwie wróć przez ten sam link z kodem. Gdy przez kilkanaście minut nikt nie gra, serwer zasypia i wyspa znika. Potem budzi się około minuty.</li></ul>`;
const chapterList = [["poczatek", "Początek"], ["razem", "We dwoje"], ["maszt", "Ratunek"], ["mapa", "Gdzie co jest"], ["wytwarzanie", "Receptury"], ["zasoby", "Zasoby"], ["narzedzia", "Narzędzia"], ["budowle", "Budynki"], ["tratwy", "Tratwy"], ["jedzenie", "Jedzenie"], ["leki", "Rany i leki"], ["podziemia", "Podziemia i wraki"], ["stworzenia", "Stworzenia"], ["wulkan", "Wulkan"], ["fabula", "Fabuła"]] as const;

export function renderGuide(atlas: Atlas, version: string): string {
  const day = CLOCK.dusk / 60 - CLOCK.dawn / 60, minutes = Math.round((24 * 60) / CLOCK.perSecond / 60);
  return `<header><div class="title"><h1>Poradnik rozbitka</h1><p>Receptury, mapa i droga do domu w grze Wyspa Rozbitków. Dotknij terenu na mapie, żeby zobaczyć, co na nim znajdziesz.</p><p><a class="play" href="../">Zagraj</a></p></div>${map(atlas)}<div id="picked" aria-live="polite">${zoneCard(0, atlas).replace('id="teren-0"', "")}</div></header>
<nav aria-label="Rozdziały"><div class="scroll">${each(chapterList, ([id, name]) => `<a href="#${id}">${name}</a>`)}</div></nav><main>
${section("poczatek", "Początek gry", "Na początku wybierasz jedną z czterech postaci.", beginning())}
${section("razem", "Wspólna wyspa", "Dwie osoby na jednej wyspie, każda na swoim telefonie.", together())}
${section("maszt", "Jak wezwać ratunek przez radio", `Główny cel gry: panel z akumulatorem, maszt i radiostacja, wszystko do ${POWER.reach} m od siebie.`, rescue(atlas))}
${section("mapa", "Gdzie co jest", `Archipelag ma ${islands.length} wysp i ${zones.length} terenów. W każdej nowej grze wyspy leżą inaczej, ale Wyspa Rozbitków jest zawsze w środku, a Wyspa Bunkrów i Wyspa Mgieł daleko. Mapa na górze to tylko przykład. Tereny, wraki i podziemia zostają na swoich wyspach, a dokładne miejsce na terenie jest za każdym razem inne. Liczby to średnia z kilku światów.`, each(islands, ({ name, about }, island) => `<h3>${name}</h3><p>${about}</p><div class="zones">${each(zones.flatMap((zone, id) => (zone.island === island ? [id] : [])), (id) => zoneCard(id, atlas))}</div>`))}
${section("wytwarzanie", "Wszystkie receptury", "Brakujące półprodukty gra dorabia sama, jeśli masz na nie surowce. Materiały ze skrzyń obok też się liczą.", crafting())}
${section("zasoby", "Zasoby", "Skąd pochodzi każdy materiał i do czego służy.", `${moving()}${fires()}${felling()}${resources(atlas)}`)}
${section("narzedzia", "Narzędzia i broń", "Narzędzie wystarczy mieć przy sobie. Broń, światło i większe narzędzia bierze się do ręki, naraz jedną rzecz: dotknij jej w plecaku.", gear(atlas))}
${section("budowle", "Budynki", "", structures())}
${section("tratwy", "Pojazdy: tratwy", "", `${rafts()}${piers()}`)}
${section("jedzenie", "Jedzenie i woda", `Doba trwa ${minutes} minut, a dzień ${day} godzin na zegarze gry, od ${CLOCK.dawn / 60}:00 do ${CLOCK.dusk / 60}:00. Głód i pragnienie rosną cały czas, a szybciej przy ciężkiej pracy.`, food(atlas))}
${section("leki", "Rany i leki", "Im więcej pracy albo monet kosztuje lek, tym mocniej działa.", medicines(atlas))}
${section("podziemia", "Podziemia i zatopione wraki", "Do środka po prostu się wchodzi. Weź światło, broń i coś do jedzenia.", undergrounds(atlas))}
${section("stworzenia", "Stworzenia i zagrożenia", `Pogoda też szkodzi: burza przychodzi co ${STORM.every[0]}-${STORM.every[1]} dni i bez dachu zabiera nocą ${weathers.storm.nightDamageWithoutShelter} zdrowia. Dzień wcześniej zbierają się chmury. Na morzu są wtedy wielkie fale, a wiatr znosi tratwę. Rano po burzy na plażach leżą nowe rzeczy, a w lesie nowe patyki i kamienie, za każdym razem gdzie indziej. Zebrane nie wracają w to samo miejsce. Kokosy spadają co kilka dni pod losowymi palmami.`, beasts(atlas))}
${section("wulkan", "Wulkan i stacja badawcza", "Erupcje są rzadkie i zawsze zapowiada je drżenie ziemi.", volcano())}
${section("kanibale", "Kanibale i obrona bazy", "Najazdy są rzadkie, ale lepiej być na nie gotowym.", raids())}
${section("osada", "Osada tubylców", "Można ją odwiedzać i się z nią zaprzyjaźnić.", tribe())}
${section("fabula", "Fabuła: Serce Góry", "", story())}
</main><footer><p>Poradnik powstaje z danych gry przy każdej publikacji. Wersja ${safe(version)}.</p><p>Rysunki ikon: autorzy <a href="https://game-icons.net">game-icons.net</a>, licencja <a href="https://creativecommons.org/licenses/by/3.0/deed.pl">CC BY 3.0</a>, dodane kolory i kontury.</p><p><a href="../">Wróć do gry</a></p></footer>`;
}
