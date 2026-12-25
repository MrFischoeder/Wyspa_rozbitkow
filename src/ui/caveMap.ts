import { siteAt } from "../game/data/sites";
import { cellAt } from "../game/explore";
import { isUnlocked } from "../game/locks";
import type { GameState } from "../game/state";
import { cellUnder, insideAt, outline, wayBack, type Line } from "../world/caveMap";
import type { Point } from "../world/hex";
import { TILE, type Interior } from "../world/interior";
import { shape } from "./chart";
import type { Whereabouts } from "./landMap";

/** Plan jednych podziemi na pergaminie. Północ jest u góry, tak jak na mapie wyspy, a rysują się tylko poznane korytarze. */
export function createCaveMap() {
  const svg = shape("svg", { class: "land-map cave-map", role: "img" }), plan = shape("g", {}), marks = shape("g", { class: "marks" }), arrow = shape("path", { d: "M0 70 L42 -48 L0 -22 L-42 -48 Z", class: "me" });
  svg.append(plan, marks, arrow);
  let close = false;
  return {
    element: svg,
    /** Czy widać tylko okolicę gracza, czy cały poznany plan. */
    get close() { return close; },
    zoom(near: boolean) { close = near; },
    /** Rysuje plan. Droga do wyjścia jest tylko wtedy, gdy gracz stoi w tych podziemiach. */
    update(state: GameState, interior: Interior, at: Whereabouts) {
      const seen = state.caves?.[interior.site] ?? [], { local, toWorld, spot, siphons, basement, gates } = interior, cells = seen.map(cellAt), here = state.site === interior.site;
      const there = { ...state, site: interior.site }, unlocked = (lock: 0 | 1) => isUnlocked(there, lock), half = TILE / 2, known = new Set(seen), has = (p: Point) => { const { i, j } = cellUnder(interior, p); return known.has((i + 500) * 1000 + j + 500); };
      const squares = (some: typeof cells) => some.map((cell) => { const { x, z } = local.center(cell); return `M${x - half - 0.05} ${z - half - 0.05}h${TILE + 0.1}v${TILE + 0.1}h${-TILE - 0.1}Z`; }).join(""), lines = (some: readonly Line[]) => some.map(({ from, to }) => `M${from.x} ${from.z}L${to.x} ${to.z}`).join("");
      const wet = new Set(siphons.flatMap(({ path }) => path).map(({ i, j }) => (i + 500) * 1000 + j + 500)), isLow = ({ i, j }: { i: number; j: number }) => (basement !== null && i < 0 && j > 0) || local.levelAt(local.center({ i, j })) > 0;
      const { walls, ends } = outline(interior, seen), path = here ? wayBack(interior, seen, at, unlocked).map((cell, i) => (i ? local.center(cell) : insideAt(interior, at))) : [];
      // Układ wnętrza jest obrócony względem mapy.
      const sin = Math.sin(spot.turn), cos = Math.cos(spot.turn);
      plan.setAttribute("transform", `matrix(${cos} ${-sin} ${sin} ${cos} ${spot.x} ${spot.z})`);
      plan.replaceChildren(
        shape("path", { d: squares(cells.filter((cell) => !isLow(cell) && !wet.has((cell.i + 500) * 1000 + cell.j + 500))), class: "floor" }),
        shape("path", { d: squares(cells.filter((cell) => isLow(cell) && !wet.has((cell.i + 500) * 1000 + cell.j + 500))), class: "floor low" }),
        shape("path", { d: squares(cells.filter(({ i, j }) => wet.has((i + 500) * 1000 + j + 500))), class: "floor wet" }),
        shape("path", { d: lines(walls), class: "wall" }), shape("path", { d: lines(ends), class: "onward" }),
        ...(path.length > 1 ? [shape("path", { d: `M${path.map(({ x, z }) => `${x} ${z}`).join("L")}`, class: "way" })] : []),
      );
      const spots = [interior.door, ...cells.map((cell) => { const { x, z } = local.center(cell); return toWorld(x, z); })], xs = spots.map(({ x }) => x), zs = spots.map(({ z }) => z), left = Math.min(...xs), top = Math.min(...zs), wide = Math.max(...xs) - left, tall = Math.max(...zs) - top;
      const near = close && here, reach = near ? 18 : Math.max(18, Math.max(wide, tall) / 2 + 7), middle = near ? at : { x: left + wide / 2, z: top + tall / 2 }, unit = reach / 420;
      svg.setAttribute("viewBox", `${middle.x - reach} ${middle.z - reach} ${reach * 2} ${reach * 2}`);
      svg.setAttribute("aria-label", `Plan: ${siteAt(interior.site).name}`);
      const text = ({ x, z }: Point, words: string, size: number) => shape("text", { x, y: z, "font-size": size * unit, "stroke-width": 7 * unit, "text-anchor": "middle", "dominant-baseline": "central" }, words);
      const under = [basement ? cells.filter(isLow) : [], ...interior.levels.map(({ cells: own }) => own.filter(({ i, j }) => known.has((i + 500) * 1000 + j + 500)))].map((some) => some.map((cell) => local.center(cell))).map((below) => (below.length ? toWorld(below.reduce((sum, { x }) => sum + x, 0) / below.length, below.reduce((sum, { z }) => sum + z, 0) / below.length) : null));
      const met = gates.filter((gate) => [-2, 2].some((d) => has({ x: gate.x + Math.sin(gate.turn) * d, z: gate.z + Math.cos(gate.turn) * d })));
      plan.append(shape("path", { d: met.filter(({ lock }) => lock === null || !unlocked(lock)).map(({ x, z, turn }) => { const p = local.gates[gates.findIndex((o) => o.x === x && o.z === z)]!, along = turn - spot.turn; return `M${p.x - Math.cos(along) * half} ${p.z + Math.sin(along) * half}L${p.x + Math.cos(along) * half} ${p.z - Math.sin(along) * half}`; }).join(""), class: "bars" }));
      marks.replaceChildren(
        text(interior.door, "🚪", 58),
        ...met.flatMap((gate) => (gate.lock === null ? [] : [text(gate, unlocked(gate.lock) ? "🔓" : "🔒", 40)])),
        ...(basement ? [[basement.lift, "Winda"] as const, [basement.hatch, "Drabina"] as const].filter(([shaft]) => has(shaft.upper) || has(shaft.lower) || [1, -1].some((i) => known.has((i + 500) * 1000 + shaft.cell.j + 500))).map(([shaft, name]) => text(shaft.middle, name, 32)) : []),
        ...(basement && has(basement.generator) ? [text(basement.generator, "⚡", 44)] : []),
        ...(near ? [] : under.flatMap((at, n) => (at ? [text(at, n === 0 || interior.levels.length === 1 ? "Dolny poziom" : `Poziom ${n + 1}`, 34)] : []))),
      );
      arrow.style.display = here ? "" : "none";
      arrow.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.z.toFixed(1)}) rotate(${((-at.heading * 180) / Math.PI).toFixed(1)}) scale(${(unit * 0.55).toFixed(4)})`);
    },
  };
}
