import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Pilnuje najważniejszej zasady projektu: logika gry nie zna grafiki, DOM ani Math.random().
const files = readdirSync("src/game", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));

it.each(files)("src/game/%s nie używa grafiki, DOM ani Math.random", (file) => {
  const code = readFileSync(join("src/game", file), "utf8");
  expect(code).not.toMatch(/from\s+["'](three|.*\/(world|ui|models)\/)/);
  expect(code).not.toMatch(/\b(document|window|localStorage)\./);
  expect(code).not.toMatch(/Math\.random/);
});
