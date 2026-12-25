import { everyZone, islands, OLD_ZONES, type Layout, type Shift } from "./data/zones";
import { createRng } from "./rng";

// Układ wysp w nowej grze. Wyspy przesuwają się całe po tej samej siatce heksów, więc ich kształt się nie zmienia.

/** Jak daleko od Wyspy Rozbitków leży wyspa, w heksach. Blisko jest to, co potrzebne wcześniej, a najdalej to, co najcenniejsze. */
const reach = [0, 2.8, 3.5, 3.3, 4.5, 2.7, 3.6, 3.3, 4.3];
/** To samo dla większych wysp. */
const wideReach = [0, 3.8, 4.8, 4.6, 6.2, 3.6, 5, 4.6, 6];
/** Najmniej tyle heksów dzieli wyspy: jeden pusty zostaje na morze. */
export const GAP = 2;

const away = (a: Shift, b: Shift) => { const q = a.q - b.q, r = a.r - b.r; return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); };

/**
 * Losuje przesunięcia wysp względem ich miejsca w `zones`. Wyspa Rozbitków zostaje w środku, a każda inna dostaje
 * własny wycinek morza dookoła niej i najbliższe wolne miejsce przy swojej odległości.
 */
export function rollLayout(seed: number, wide = true, split = wide, deep = split): Layout {
  const range = wide ? wideReach : reach, rng = createRng(seed + 7411), cells = islands.map((_, island) => everyZone.slice(0, wide ? everyZone.length : OLD_ZONES).filter((zone) => zone.island === island));
  const others = islands.map((_, island) => island).slice(1), slots = others.map((_, slot) => slot);
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [slots[i], slots[j]] = [slots[j]!, slots[i]!]; }
  const turn = rng() * Math.PI * 2, shifts: Shift[] = islands.map(() => ({ q: 0, r: 0 })), taken: Shift[] = [...cells[0]!];
  // Bliskie wyspy wybierają pierwsze, dalekie omijają je po zewnętrznej stronie.
  for (const [index, island] of others.map((island, index) => [index, island] as const).sort((a, b) => range[a[1]]! - range[b[1]]!)) {
    const angle = turn + ((slots[index]! + (rng() - 0.5) * 0.5) / others.length) * Math.PI * 2, far = range[island]! + (rng() - 0.5) * 0.4, mine = cells[island]!;
    const x = Math.cos(angle) * far, z = Math.sin(angle) * far, middle = { q: mine.reduce((sum, o) => sum + o.q, 0) / mine.length, r: mine.reduce((sum, o) => sum + o.r, 0) / mine.length };
    let best: Shift | null = null, least = Infinity;
    for (let q = -12; q <= 12; q++) for (let r = -12; r <= 12; r++) {
      const at = { q: middle.q + q, r: middle.r + r }, off = Math.hypot(at.q + at.r / 2 - x, (at.r * Math.sqrt(3)) / 2 - z);
      if (off < least && mine.every((one) => taken.every((other) => away({ q: one.q + q, r: one.r + r }, other) >= GAP))) { least = off; best = { q, r }; }
    }
    shifts[island] = best!;
    taken.push(...mine.map((one) => ({ q: one.q + best!.q, r: one.r + best!.r })));
  }
  return { wide, ...(split && { split: true as const }), ...(deep && { deep: true as const }), shifts };
}
