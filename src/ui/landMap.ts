import { zoneCenter, zones } from "../game/data/zones";
import { cellAt, SURVEY } from "../game/explore";
import type { GameState } from "../game/state";
import { countItem } from "../game/turn";
import { contours, type IslandOutline } from "../world/outline";
import { shape, trace, type Landmark } from "./chart";
import { homeOf } from "./compass";

/** Ile metrów od środka do brzegu mapy: okolica, wyspa i cały archipelag. */
const ZOOMS = [180, 420, 1000, 2600] as const;
export interface Whereabouts { x: number; z: number; /** Kąt, w którym patrzy gracz: 0 to +z. */ heading: number }

/** Mapa rysowana na pergaminie: widać tylko to, obok czego gracz już był. Przesuwa się ją palcem. */
export function createLandMap(outlines: readonly IslandOutline[], onTap: (at: { x: number; z: number }, pin: number, /** Ile metrów mapy to grubość palca. */ finger: number) => void = () => {}) {
  const svg = shape("svg", { class: "land-map", role: "img", "aria-label": "Mapa odkrytego terenu" }), clip = shape("clipPath", { id: "seen-land" }), drawn = shape("g", { "clip-path": "url(#seen-land)", class: "chart" }), known = shape("g", { class: "known" });
  drawn.append(shape("rect", { x: -9000, y: -9000, width: 18_000, height: 18_000, class: "sea" }), known);
  for (const { coast, terrains } of outlines) known.append(shape("path", { d: trace(coast), class: "coast" }), ...terrains.map(({ biome, areas }) => shape("path", { d: trace(areas), class: `terrain ${biome}` })));
  const edge = shape("path", { class: "edge" }), marks = shape("g", { class: "marks" }), arrow = shape("path", { d: "M0 70 L42 -48 L0 -22 L-42 -48 Z", class: "me" });
  const pins = shape("g", { class: "pins" });
  svg.append(shape("defs", {}), drawn, edge, marks, pins, arrow);
  /** Miejsce wybrane dotknięciem i wskazany znak. */
  let picked: { x: number; z: number } | null = null, chosen = -1;
  svg.querySelector("defs")!.append(clip);
  let zoom = 0, middle = { x: 0, z: 0 }, count = -1, latest: { state: GameState; at: Whereabouts; landmarks: readonly Landmark[] } | null = null;
  const drawSeen = (seen: readonly number[]) => {
    if (seen.length === count) return;
    count = seen.length;
    const cells = new Set(seen), all = seen.map(cellAt), { cell } = SURVEY, key = (x: number, z: number) => (Math.floor(x / cell) + 500) * 1000 + Math.floor(z / cell) + 500;
    if (!all.length) return clip.replaceChildren();
    const i0 = Math.min(...all.map(({ i }) => i)) - 2, j0 = Math.min(...all.map(({ j }) => j)) - 2, i1 = Math.max(...all.map(({ i }) => i)) + 3, j1 = Math.max(...all.map(({ j }) => j)) + 3;
    // Węzły siatki leżą w środkach kratek, a linia przez środki odcinków zaokrągla rogi.
    const d = trace(contours((x, z) => (cells.has(key(x, z)) ? 1 : -1), { x: (i0 + 0.5) * cell, z: (j0 + 0.5) * cell }, i1 - i0, j1 - j0, cell));
    clip.replaceChildren(shape("path", { d }));
    edge.setAttribute("d", d);
  };
  const draw = () => {
    if (!latest) return;
    const { state, at, landmarks } = latest, reach = ZOOMS[zoom]!, unit = reach / 420, seen = new Set(state.seen ?? []), { cell } = SURVEY;
    const isSeen = ({ x, z }: { x: number; z: number }) => state.charted || seen.has((Math.floor(x / cell) + 500) * 1000 + Math.floor(z / cell) + 500);
    svg.setAttribute("viewBox", `${middle.x - reach} ${middle.z - reach} ${reach * 2} ${reach * 2}`);
    drawSeen(state.seen ?? []);
    if (state.charted) drawn.removeAttribute("clip-path");
    edge.style.display = state.charted ? "none" : "";
    edge.setAttribute("stroke-width", String(7 * unit));
    const home = homeOf(state, at), text = (o: { x: number; z: number }, icon: string, size: number) => shape("text", { x: o.x, y: o.z, "font-size": size * unit, "stroke-width": 7 * unit, "text-anchor": "middle", "dominant-baseline": "central" }, icon);
    marks.replaceChildren(
      ...(zoom < 3 ? zones.flatMap(({ name }, id) => (isSeen(zoneCenter(id)) || state.zone === id ? [text(zoneCenter(id), name, 38)] : [])) : []),
      ...landmarks.filter((o) => o.known || ((countItem(state, "map") > 0 || state.charted) && isSeen(o))).map((o) => text(o, o.icon, 46)),
      ...state.boats.flatMap((boat, i) => (state.sailing === i ? [] : [text(boat, "🛶", 50)])),
      ...(home ? [text(home, "🏠", 54)] : []),
    );
    const cross = ({ x, z }: { x: number; z: number }, look: string, wide = 11) => shape("path", { d: `M${x - 17 * unit} ${z - 17 * unit} l${34 * unit} ${34 * unit} m0 ${-34 * unit} l${-34 * unit} ${34 * unit}`, class: look, "stroke-width": wide * unit });
    pins.replaceChildren(
      ...(state.pins ?? []).flatMap((pin, i) => [cross(pin, "cross under", 20), cross(pin, `cross${i === chosen ? " chosen" : ""}`), ...(pin.text ? [shape("text", { x: pin.x, y: pin.z + 44 * unit, "font-size": 34 * unit, "stroke-width": 7 * unit, "text-anchor": "middle", "dominant-baseline": "central" }, pin.text)] : [])]),
      ...(picked ? [shape("circle", { cx: picked.x, cy: picked.z, r: 26 * unit, class: "spot", "stroke-width": 8 * unit })] : []),
    );
    arrow.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.z.toFixed(1)}) rotate(${((-at.heading * 180) / Math.PI).toFixed(1)}) scale(${(unit * 0.62).toFixed(3)})`);
  };
  let held: { id: number; x: number; y: number } | null = null, moved = 0;
  svg.addEventListener("pointerdown", (e) => { held = { id: e.pointerId, x: e.clientX, y: e.clientY }; moved = 0; });
  window.addEventListener("pointermove", (e) => {
    if (!held || e.pointerId !== held.id) return;
    const scale = (ZOOMS[zoom]! * 2) / Math.max(1, svg.clientWidth);
    middle = { x: middle.x - (e.clientX - held.x) * scale, z: middle.z - (e.clientY - held.y) * scale };
    moved += Math.hypot(e.clientX - held.x, e.clientY - held.y);
    held = { ...held, x: e.clientX, y: e.clientY };
    draw();
  });
  window.addEventListener("pointercancel", () => { held = null; });
  window.addEventListener("pointerup", (e) => {
    const tap = held?.id === e.pointerId && moved < 9 && latest !== null;
    held = null;
    if (!tap) return;
    // Krótkie dotknięcie bez przesuwania wybiera miejsce albo znak, który tam stoi.
    const box = svg.getBoundingClientRect(), scale = (ZOOMS[zoom]! * 2) / Math.max(1, box.width), at = { x: middle.x + (e.clientX - box.x - box.width / 2) * scale, z: middle.z + (e.clientY - box.y - box.height / 2) * scale };
    const near = (latest!.state.pins ?? []).map((pin, i) => ({ i, away: Math.hypot(pin.x - at.x, pin.z - at.z) / scale })).filter(({ away }) => away < 24).sort((a, b) => a.away - b.away)[0];
    onTap(at, near?.i ?? -1, 24 * scale);
  });
  return {
    element: svg,
    update(state: GameState, at: Whereabouts, landmarks: readonly Landmark[]) { latest = { state, at, landmarks }; draw(); },
    /** Zaznacza wybrane miejsce i wskazany znak. */
    select(at: { x: number; z: number } | null, pin: number) { picked = at; chosen = pin; draw(); },
    /** Ustawia mapę na podanym miejscu. */
    look({ x, z }: { x: number; z: number }) { middle = { x, z }; draw(); },
    /** Ustawia mapę na graczu. */
    center() { if (latest) middle = { x: latest.at.x, z: latest.at.z }; draw(); },
    canZoom: (step: number) => ZOOMS[zoom + step] !== undefined,
    zoom(step: number) { if (ZOOMS[zoom + step] !== undefined) zoom += step; draw(); },
  };
}
