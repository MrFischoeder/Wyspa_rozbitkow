import { islands, zoneCenter, zones } from "../game/data/zones";
import type { GameState } from "../game/state";
import { countItem } from "../game/turn";
import type { Point } from "../world/hex";
import type { IslandOutline } from "../world/outline";
import { islandCenters, SEA_RADIUS, seaCenter } from "../world/ocean";

const NS = "http://www.w3.org/2000/svg";
const shape = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>, text = ""): SVGElementTagNameMap[K] => {
  const made = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value));
  if (text) made.textContent = text;
  return made;
};
const known = (state: GameState, island: number) => state.charted || zones.some((zone, id) => zone.island === island && state.discovered[id]);

/** Jaskinia, ruiny albo wrak na lądzie. */
export interface Landmark extends Point { zone: number; icon: string }

export interface Chart {
  element: SVGSVGElement;
  /** Zaznacza miejsca nad wrakami. */
  mark(spots: readonly Point[]): void;
  /** Przesuwa strzałkę gracza i odkrywa wyspy. */
  update(state: GameState, at: { x: number; z: number; heading: number }, landmarks?: readonly Landmark[]): void;
}

/** Gładka linia przez środki odcinków. */
const trace = (lines: readonly (readonly Point[])[]) => lines.map((line) => {
  const at = (i: number) => line[i % line.length]!, middle = (i: number) => `${((at(i).x + at(i + 1).x) / 2).toFixed(0)} ${((at(i).z + at(i + 1).z) / 2).toFixed(0)}`;
  return `M${middle(0)}${line.map((_, i) => `Q${at(i + 1).x.toFixed(0)} ${at(i + 1).z.toFixed(0)} ${middle(i + 1)}`).join("")}Z`;
}).join("");

/** Mapa morza. Każda wyspa to jeden ląd o prawdziwym kształcie. Nieodwiedzone są szare i mają znak zapytania, a na dużej mapie widać też nazwy. Krzyżyki to zatopione wraki. */
export function createChart(names: boolean, outlines: readonly IslandOutline[]): Chart {
  const size = SEA_RADIUS * (names ? 0.92 : 1), unit = SEA_RADIUS / 1250, svg = shape("svg", { viewBox: `${seaCenter.x - size} ${seaCenter.z - size} ${size * 2} ${size * 2}`, class: names ? "chart big" : "chart", role: "img", "aria-label": "Mapa archipelagu" });
  svg.append(shape("circle", { cx: seaCenter.x, cy: seaCenter.z, r: SEA_RADIUS, class: "sea" }));
  const labels = islandCenters.map((center, island) => {
    const { coast, terrains } = outlines[island]!, lands = [shape("path", { d: trace(coast), class: "coast" }), ...terrains.map(({ biome, areas }) => shape("path", { d: trace(areas), class: `terrain ${biome}` }))];
    const lowest = Math.max(...zones.flatMap((zone, id) => (zone.island === island ? [zoneCenter(id).z] : [])));
    const label = shape("text", { x: center.x, y: names ? lowest + 190 * unit : center.z + 45 * unit, "font-size": (names ? 76 : 150) * unit, "text-anchor": "middle" }), group = shape("g", {});
    group.append(...lands, label);
    svg.append(group);
    return { group, label };
  });
  const crosses = shape("g", { class: "wreck" });
  svg.append(crosses);
  const marks = shape("g", { class: "marks" });
  svg.append(marks);
  const arrow = shape("path", { d: names ? "M0 70 L42 -48 L0 -22 L-42 -48 Z" : "M0 130 L80 -90 L0 -40 L-80 -90 Z", class: "me" });
  svg.append(arrow);
  let shown = "";
  return {
    element: svg,
    mark(spots) {
      const r = (names ? 26 : 38) * unit;
      crosses.replaceChildren(...spots.map(({ x, z }) => shape("path", { d: `M${x - r} ${z - r} L${x + r} ${z + r} M${x + r} ${z - r} L${x - r} ${z + r}` })));
    },
    update(state, at, landmarks = []) {
      // Z radia znane są wszystkie miejsca, a mapa pokazuje tylko te z odkrytych terenów.
      const seen = landmarks.filter(({ zone }) => state.charted || (countItem(state, "map") > 0 && state.discovered[zone]));
      marks.replaceChildren(...seen.map(({ x, z, icon }) => shape("text", { x, y: z, "font-size": 64 * unit, "text-anchor": "middle", "dominant-baseline": "central" }, icon)));
      const now = islands.map((_, island) => Number(known(state, island))).join("");
      if (now !== shown) labels.forEach(({ group, label }, island) => {
        group.setAttribute("class", known(state, island) ? "known" : "");
        label.textContent = known(state, island) ? (names ? islands[island]!.name : "") : "?";
      });
      shown = now;
      arrow.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.z.toFixed(1)}) rotate(${((-at.heading * 180) / Math.PI).toFixed(1)}) scale(${unit})`);
    },
  };
}
