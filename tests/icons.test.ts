import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { items, type ItemId } from "../src/game/data/items";
import { carve, hoop, logSlice, parchment, plank } from "../src/ui/carving";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
/** Znaki, które telefon narysowałby jako kolorowe emoji, bez dopisków zmieniających ich wygląd. */
const emoji = /(?:\p{Extended_Pictographic}|✕|↻)(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200d\p{Extended_Pictographic}\uFE0F?)*/gu;
const plain = (sign: string) => sign.replace(/\uFE0F|\p{Emoji_Modifier}/gu, "");

test("każda ikona w grze i w poradniku ma własny rysunek", () => {
  const drawn = new Set(read("tools/icons/icons.txt").split("\n").filter((line) => line && !line.startsWith("#")).map((line) => plain(line.split(" ")[0]!)));
  const files = readdirSync(new URL("../src", import.meta.url), { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".ts")).map((name) => `src/${name}`);
  // Znaki z tablic wyspiarzy to pismo, a nie ikony.
  const signs = [...(/SIGNS = \[\.\.\."(.*?)"/.exec(read("src/game/journal.ts"))?.[1] ?? "")];
  const missing = new Set([...files, "index.html"].flatMap((name) => [...read(name).replace(/\\u200d/g, "\u200d").matchAll(emoji)].map(([sign]) => plain(sign))).filter((sign) => !drawn.has(sign) && !signs.includes(sign) && !/[©®™]/.test(sign)));
  expect([...missing]).toEqual([]);
});

test("drewno i pergamin to poprawne rysunki, za każdym razem takie same", () => {
  const wood = ["#fff", "#aaa", "#555"] as const;
  for (const draw of [() => logSlice(wood, 1), hoop, () => plank(wood, 2), parchment]) {
    expect(draw()).toBe(draw());
    expect(draw()).toMatch(/^<svg .*<\/svg>$/s);
    expect(draw()).not.toMatch(/NaN|undefined/);
  }
  const set: string[] = [];
  carve({ style: { setProperty: (name: string) => set.push(name) } } as unknown as HTMLElement);
  const css = read("src/ui/style.css");
  for (const name of set) expect(css, name).toContain(`var(${name})`);
});

test("jeden znak ma na liście tylko jeden rysunek", () => {
  const signs = read("tools/icons/icons.txt").split("\n").filter((line) => line && !line.startsWith("#")).map((line) => plain(line.split(" ")[0]!));
  expect(signs.filter((sign, i) => signs.indexOf(sign) !== i)).toEqual([]);
});

test("każdy materiał ma własną ikonę", () => {
  const seen = new Map<string, ItemId[]>();
  for (const id of Object.keys(items) as ItemId[]) if (items[id].category === "material") seen.set(items[id].icon, [...(seen.get(items[id].icon) ?? []), id]);
  expect([...seen.values()].filter((ids) => ids.length > 1)).toEqual([]);
});
