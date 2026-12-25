import { describe, expect, it } from "vitest";
import { recipes, type RecipeId } from "../src/game/data/recipes";
import { recipeName } from "../src/ui/hud";
import { plain, search, topics } from "../src/ui/search";

const find = (text: string) => search(text, () => true)!;

describe("wyszukiwarka w księdze", () => {
  it("każdą recepturę znajduje po nazwie, bez polskich liter i wielkich liter", () => {
    for (const id of Object.keys(recipes) as RecipeId[]) for (const text of [recipeName(id), plain(recipeName(id)), recipeName(id).toUpperCase()]) expect(find(text).exact, text).toContain(id);
  });
  it("igła pokazuje igłę, to, z czego powstaje, i to, do czego służy", () => {
    for (const text of ["igła", "igla", "igły", "IGLY", "igl", " igła "]) {
      const { exact, parts, uses } = find(text);
      expect(exact, text).toEqual(["needle"]);
      expect(parts, text).toContain("knife");
      expect(uses, text).toContain("coat");
    }
  });
  it("hasło szycie daje igłę, nić i resztę potrzebnych rzeczy", () => {
    for (const text of ["szycie", "szyc", "do szycia", "szycia"]) expect(find(text).exact.slice(0, 2).sort(), text).toEqual(["needle", "thread"]);
  });
  it("rozumie odmianę i literówki, ale nie myli podobnych słów", () => {
    expect(find("nici").exact).toContain("thread");
    expect(find("noze").exact[0]).toBe("knife");
    expect(find("sikiera").exact[0]).toBe("axe");
    expect(find("siekeira").exact[0]).toBe("axe");
    expect(find("mlotke").exact[0]).toBe("hammer");
    expect(find("lina").exact).not.toContain("brick");
    expect(find("kora").exact).not.toContain("crankedFiber");
  });
  it("rzecz, której się nie robi, pokazuje, do czego służy, a dom i tratwa mają własny plan", () => {
    expect(find("kość")).toMatchObject({ loose: expect.arrayContaining(["bone"]), uses: expect.arrayContaining(["needle"]) });
    expect(find("sciana").house).toBe(true);
    expect(find("sciana").uses).not.toContain("bambooSpear");
    expect(find("igłami").exact).toEqual(["needle"]);
    expect(find("łódka").raft).toBe(true);
  });
  it("puste i obce hasło nic nie psuje, a nieznanych receptur nie widać", () => {
    expect(search("  ", () => true)).toBeNull();
    expect(find("qwxyz").exact).toEqual([]);
    expect(search("igła", (id) => id !== "needle")!.exact).toEqual([]);
    for (const { recipes: list } of topics) expect(new Set(list).size).toBe(list.length);
  });
});
