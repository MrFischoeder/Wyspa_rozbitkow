import { craft } from "../game/actions";
import { planCraft } from "../game/crafting";
import { needsList } from "../game/parts";
import { isFence, MEND, toughness } from "../game/data/raid";
import { items } from "../game/data/items";
import { buildings, recipes } from "../game/data/recipes";
import { countOwned } from "../game/effects";
import { knows } from "../game/milestones";
import type { Building, GameState } from "../game/state";
import type { Ground } from "../world/field";
import { awayFrom, fenceEnds, fenceSpot, freeEnds, markedSpot, traceFence, type Spot } from "../world/fences";
import type { Point } from "../world/hex";
import type { Block } from "../world/walker";
import { duration } from "./hud";

// Palisada na ekranie: co proponuje duży przycisk przy murze i rysowanie znacznika palcem po ziemi. To samo w zwykłej grze i na wspólnej wyspie.

type Offer = { verb: string; detail: string; effort: number } & ({ do: "mend"; index: number } | { do: "add"; id: "palisade" | "spikes"; spot: Spot } | { do: "learn" } | { do: "lack" });
/** Mur przy graczu: naprawa odcinka, wkopanie następnego ze znacznika albo dostawienie do wolnego końca. */
export function fenceOffer(state: GameState, player: Point, way: Point, land: Pick<Ground, "heightAt">, around: (p: Point) => readonly Block[]): Offer | null {
  const far = (p: Point) => Math.hypot(p.x - player.x, p.z - player.z), refused = (id: "palisade" | "spikes") => craft(state, id, { x: player.x, z: player.z, turn: 0 }).events.some(({ type }) => type === "actionRejected");
  const hurt = state.buildings.map((one, index) => ({ one, index, away: awayFrom(one, player) })).filter(({ one, away }) => one.hurt && isFence(one.id) && away < 2).sort((a, b) => a.away - b.away)[0];
  if (hurt) {
    const { hits, mend } = toughness[hurt.one.id as "palisade"]!, needs = needsList(mend), ready = needs.every(([id, count]) => countOwned(state, id) >= count);
    return { do: "mend", index: hurt.index, effort: MEND, verb: "Napraw", detail: ready ? `${buildings[hurt.one.id].name} · ${hits - hurt.one.hurt!}/${hits}` : needs.map(([id, count]) => `${items[id].icon} ${items[id].name.toLowerCase()} ${countOwned(state, id)}/${count}`).join(", ") };
  }
  const marked = markedSpot(state, land, player, 3, around);
  if (marked) {
    const { work: effort } = planCraft(state, "palisade");
    if (!state.mastered.includes("palisade")) return { do: "learn", effort, verb: "Wkop pale", detail: "Najpierw ułóż na siatce" };
    return refused("palisade") ? { do: "lack", effort, verb: "Wkop pale", detail: "Brakuje rzeczy" } : { do: "add", id: "palisade", spot: marked, effort, verb: "Wkop pale", detail: `Palisada · ${duration(effort)}` };
  }
  const end = freeEnds(state.buildings).filter(({ at }) => far(at) < 2.2).sort((a, b) => far(a.at) - far(b.at))[0];
  if (!end || !knows(state, "palisade")) return null;
  // Za pale dostawia się pale, a za bramę i palisadę palisadę.
  const id = end.of.id === "spikes" ? "spikes" : "palisade", spot = refused(id) ? null : fenceSpot(land, state.buildings, player, way, around(player), false), { work: effort } = planCraft(state, id);
  return spot && { do: "add", id, spot, effort, verb: "Dostaw", detail: `${buildings[id].name} · ${duration(effort)}` };
}

const plural = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many);
interface View { toWorld(x: number, y: number): Point; groundUnder(x: number, y: number): Point | null; setAbove(center: Point | null): void; setFenceDraft(spots: readonly (Spot & { ok: boolean })[]): void }
export interface Fencing { open(): void; close(): void; isOpen(): boolean; update(dt: number): void }
/** Rysowanie palisady palcem po ziemi, widok z góry. Każde pociągnięcie to osobna linia, którą można cofnąć. */
export function createFencing({ element, canvas, view, player, state, fits, done }: {
  element(id: string): HTMLElement; canvas: HTMLElement; view: View;
  player(): Point; state(): GameState;
  fits(spot: Spot): boolean;
  /** Dobre odcinki po naciśnięciu „Gotowe” i napis dla gracza. */
  done(spots: Spot[], note: string | null): void;
}): Fencing {
  let drawing: { strokes: Spot[][]; line: Point[]; finger: { id: number; x: number; y: number } | null; center: Point; stale: boolean } | null = null;
  const ends = (buildings: readonly Building[]) => fenceEnds(buildings, drawing!.strokes.flat()), traced = () => traceFence(drawing!.line, ends(state().buildings));
  const check = () => [...drawing!.strokes.flat(), ...traced()].map((one) => ({ ...one, ok: fits(one) }));
  const close = () => {
    drawing = null;
    document.body.classList.remove("fencing");
    element("fencing").hidden = true;
    view.setAbove(null);
    view.setFenceDraft([]);
  };
  element("fence-done").addEventListener("click", () => {
    if (!drawing) return;
    const spots = check().filter(({ ok }) => ok).map(({ x, z, turn }) => ({ x, z, turn }));
    close();
    done(spots, spots.length ? `Znacznik gotowy: ${spots.length} ${plural(spots.length, "odcinek", "odcinki", "odcinków")}. Podejdź do niego i wkop pale.` : null);
  });
  element("fence-back").addEventListener("click", () => { if (drawing) { drawing.strokes.pop(); drawing.line = []; drawing.stale = true; } });
  element("fence-clear").addEventListener("click", () => { if (drawing) { drawing.strokes = []; drawing.line = []; drawing.stale = true; } });
  window.addEventListener("pointerdown", (e) => {
    if (!drawing || e.target !== canvas) return;
    e.stopPropagation();
    if (!drawing.finger) Object.assign(drawing, { finger: { id: e.pointerId, x: e.clientX, y: e.clientY }, line: [] });
  }, true);
  window.addEventListener("pointermove", (e) => { if (drawing?.finger?.id === e.pointerId) { e.stopPropagation(); Object.assign(drawing.finger, { x: e.clientX, y: e.clientY }); } }, true);
  for (const type of ["pointerup", "pointercancel"] as const) window.addEventListener(type, (e) => {
    if (drawing?.finger?.id !== e.pointerId) return;
    const spots = traced();
    if (spots.length) drawing.strokes.push(spots);
    Object.assign(drawing, { finger: null, line: [], stale: true });
  }, true);
  return {
    isOpen: () => drawing !== null,
    close,
    open() {
      const plan = state().fencePlan, { x, z } = player();
      drawing = { strokes: plan?.length ? [plan] : [], line: [], finger: null, center: { x, z }, stale: true };
      document.body.classList.add("fencing");
      element("fencing").hidden = false;
    },
    update(dt) {
      if (!drawing) return;
      const { finger } = drawing, from = player();
      if (finger) {
        // Palec przy krawędzi przesuwa widok, więc da się obrysować całą bazę jednym ruchem.
        const push = (at: number, size: number) => (at < 48 ? -1 : at > size - 48 ? 1 : 0), way = view.toWorld(push(finger.x, window.innerWidth), push(finger.y, window.innerHeight)), next = { x: drawing.center.x + way.x * dt * 7, z: drawing.center.z + way.z * dt * 7 };
        if (Math.hypot(next.x - from.x, next.z - from.z) < 45) drawing.center = next;
        const at = view.groundUnder(finger.x, finger.y), last = drawing.line.at(-1);
        if (at && (!last || Math.hypot(at.x - last.x, at.z - last.z) > 0.25)) { drawing.line.push(at); drawing.stale = true; }
      }
      view.setAbove(drawing.center);
      if (!drawing.stale) return;
      drawing.stale = false;
      const spots = check(), good = spots.filter(({ ok }) => ok).length, cost = needsList(recipes.palisade.requirements).map(([id, count]) => `${items[id].icon} ${countOwned(state(), id)}/${count * good}`).join("  ");
      view.setFenceDraft(spots);
      element("fence-text").textContent = !spots.length ? "Rysuj palcem po ziemi, którędy ma biec palisada." : good < spots.length ? `Czerwone odcinki się nie zmieszczą. Zostanie ${good}.` : `${good} ${plural(good, "odcinek", "odcinki", "odcinków")}: ${cost}`;
      document.body.dataset.fence = `${good}/${spots.length}`;
    },
  };
}
