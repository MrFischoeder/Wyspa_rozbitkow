import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { ERUPTION } from "../src/game/data/balance";
import { creatures } from "../src/game/data/creatures";
import { items } from "../src/game/data/items";
import { gatherNodes } from "../src/game/data/nodes";
import { buildings, recipes } from "../src/game/data/recipes";
import { sites } from "../src/game/data/sites";
import { pages } from "../src/game/data/story";
import { mends } from "../src/game/data/upkeep";
import { wrecks } from "../src/game/data/wrecks";
import { islands, zones } from "../src/game/data/zones";
import { raftParts } from "../src/game/raftPlan";
import { surveyArchipelago, type Atlas } from "../src/guide/atlas";
import { recipeName, renderGuide } from "../src/guide/page";
import { itemIds, makersOf, nodeIds, placesOf, rawNeeds, recipeIds, sourcesOf } from "../src/guide/sources";

// Poradnik ma opisywać całą grę. Gdy dojdzie coś nowego, a strona o tym milczy, te testy to pokażą.
let atlas: Atlas, html = "";
beforeAll(() => { atlas = surveyArchipelago(); html = renderGuide(atlas, "test"); }, 120_000);

describe("poradnik", () => {
  it("opisuje każdą recepturę, przedmiot, budowlę, stworzenie i miejsce", () => {
    for (const id of recipeIds) expect(html, id).toContain(`id="przepis-${id}"`);
    for (const id of itemIds) expect(html, id).toContain(`id="rzecz-${id}"`);
    for (const { name } of [...Object.values(buildings), ...Object.values(creatures), ...Object.values(raftParts), ...sites, ...wrecks, ...islands, ...zones]) expect(html, name).toContain(name);
    for (const { title, text } of Object.values(pages)) { expect(html).toContain(title); expect(html).toContain(text.slice(0, 40)); }
    expect(recipeIds.map(recipeName).every(Boolean)).toBe(true);
  });
  it("wie, skąd wziąć każdy przedmiot i gdzie leży każda rzecz", () => {
    const start = ["mush", "burntMeal", "rawWater"];
    for (const id of itemIds) if (!start.includes(id)) expect(makersOf(id).length + sourcesOf(id, atlas).filter(({ where }) => where).length, items[id].name).toBeGreaterThan(0);
    for (const kind of nodeIds) expect(placesOf(kind, atlas), gatherNodes[kind].name).not.toBe("");
  });
  it("ma tylko działające odsyłacze i niepowtarzalne kotwice", () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((one) => one[1]!), links = [...html.matchAll(/href="#([^"]+)"/g)].map((one) => one[1]!);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...new Set(links)].filter((id) => !ids.includes(id))).toEqual([]);
    expect(html).not.toMatch(/undefined|NaN|\[object/);
  });
  it("opisuje erupcje i stację badawczą", () => {
    const text = html.slice(html.indexOf('<section id="wulkan">'), html.indexOf('<section id="fabula">'));
    for (const one of ["Drżenie ziemi", "czerwone kręgi", "Sejsmograf", "obsydian", ...ERUPTION.house.map(({ chance }) => `${chance}%`)]) expect(text).toContain(one);
    expect(html).toContain('data-layer="stacja"');
  });
  it("podaje ochronę każdego pancerza", () => {
    const text = html.slice(html.indexOf("<h3>Pancerze</h3>"));
    for (const { name, guard } of Object.values(items)) if (guard) expect(text).toMatch(new RegExp(`${name}[^]{0,90}${guard.blocks}%`));
  });
  it("mówi, jak ostrzyć i naprawiać każdą rzecz, która się zużywa", () => {
    const text = html.slice(html.indexOf("Ostrzenie i naprawa"), html.indexOf("<h3>Broń</h3>"));
    for (const id of Object.keys(mends) as (keyof typeof items)[]) expect(text).toContain(items[id].name);
  });
  it("rozkłada koszt na surowce, licząc całe partie", () => {
    expect(rawNeeds({ nails: 12, rope: 1 })).toEqual({ scrap: 4, fiber: 9 });
    expect(rawNeeds({ nails: 7 })).toEqual(rawNeeds({ nails: 12 }));
    expect(rawNeeds(recipes.radio.requirements)).toMatchObject({ brokenRadio: 1, electronics: 2, wood: 2 });
  });
  it("strona ma miejsce na poradnik, a gra do niej prowadzi", () => {
    expect(readFileSync("poradnik/index.html", "utf8")).toContain("<!--poradnik-->");
    expect(readFileSync("src/ui/panel.ts", "utf8")).toContain('"poradnik/"');
  });
});
