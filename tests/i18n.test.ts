import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import words from "../src/i18n/en.json";
import skipped from "../src/i18n/skip.json";
import { bilingual, pageTexts } from "../tools/i18n/pages";
import { readable, translate, visit } from "../tools/i18n/texts";

const root = fileURLToPath(new URL("..", import.meta.url)), read = (file: string) => readFileSync(`${root}/${file}`, "utf8");
const files = globSync("src/**/*.ts", { cwd: root }).filter((file) => !file.endsWith("meshyData.ts")), english: Record<string, string> = words, technical = new Set(skipped);
const pages = ["index.html", "razem/index.html", "poradnik/index.html", "poradnik/pl/index.html"];
const used = new Set<string>(), missing: string[] = [];
for (const file of files) visit(file, read(file), ({ key, parts }) => {
  used.add(key);
  if (readable(key, parts !== null) && !Object.hasOwn(english, key) && !technical.has(key)) missing.push(`${file}: ${key}`);
});
for (const page of pages) for (const text of pageTexts(read(page))) { used.add(text); if (!Object.hasOwn(english, text)) missing.push(`${page}: ${text}`); }

test("każdy tekst z gry i ze stron ma angielskie tłumaczenie", () => {
  // Nowy tekst dopisz do src/i18n/en.json, a techniczny napis, którego gracz nie widzi, do src/i18n/skip.json.
  expect(missing).toEqual([]);
});
test("w słowniku nie ma tekstów, których już nie ma w grze", () => {
  expect(Object.keys(english).filter((key) => !used.has(key))).toEqual([]);
  expect(skipped.filter((key) => !used.has(key))).toEqual([]);
});
test("tłumaczenia mają te same miejsca na wartości i nie zostało w nich nic po polsku", () => {
  const holes = (text: string) => [...new Set(text.match(/\{\d+\}/g) ?? [])].sort();
  expect(Object.entries(english).filter(([key, text]) => holes(key).join() !== holes(text).join())).toEqual([]);
  // Nazwisko Heleny Wrońskiej zostaje w oryginale.
  expect(Object.entries(english).filter(([, text]) => /[ąćęłńśźżĄĆĘŁŃŚŹŻ]/.test(text.replaceAll("Wrońska", "")))).toEqual([]);
  // Spacja na brzegu skleja tekst z sąsiednim.
  expect(Object.entries(english).filter(([key, text]) => /^\s/.test(key) !== /^\s/.test(text) || /\s$/.test(key) !== /\s$/.test(text))).toEqual([]);
});
test("budowanie wstawia oba języki także w teksty zagnieżdżone w szablonach", () => {
  const code = 'export const say = (n) => `Dzień ${n > 1 ? "Woda" : `Dzień ${n}`}`;', made = translate("a.ts", code, { "Dzień {0}": "Day {0}", Woda: "Water" })!.code;
  const run = (EN: boolean) => { const place = globalThis as { EN?: boolean }; place.EN = EN; try { const say = new Function(`${made.replace("export const say =", "return")}`)() as (n: number) => string; return [say(1), say(2)]; } finally { delete place.EN; } };
  expect(run(true)).toEqual(["Day Day 1", "Day Water"]);
  expect(run(false)).toEqual(["Dzień Dzień 1", "Dzień Woda"]);
});
test("strona jest po angielsku i wie, jak wrócić do polskiego", () => {
  const page = bilingual(read("index.html"), english, "k");
  expect(page).toContain('<html lang="en">');
  expect(page).toContain("🎒 Backpack");
  expect(page.replace(/<script>[\s\S]*?<\/script>/g, "")).not.toMatch(/[ąćęłńśźż]/);
});
test("obie strony poradnika mają ten sam szablon", () => {
  expect(read("poradnik/pl/index.html")).toBe(read("poradnik/index.html"));
});
