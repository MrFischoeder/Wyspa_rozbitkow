import { constellations, type ConstellationId } from "../game/data/stars";

/** Podpis gwiazdozbioru, na który patrzy gracz, i rada, jak według niego płynąć. */
export function createStarName(element: HTMLElement) {
  const name = element.querySelector("b")!, hint = element.querySelector("span")!;
  let shown: ConstellationId | null = null;
  return (id: ConstellationId | null): void => {
    if (id === shown) return;
    shown = id;
    element.hidden = id === null;
    if (!id) return;
    name.textContent = constellations[id].name;
    hint.textContent = constellations[id].hint;
  };
}
