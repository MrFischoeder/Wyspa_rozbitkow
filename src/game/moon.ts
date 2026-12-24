import { MOON } from "./data/balance";

// Fazy księżyca. Zależą tylko od dnia i godziny, więc nie ma ich w zapisie. Bez zasad tury.

/** Wiek księżyca od 0 do 1: 0 to nów, 0,25 pierwsza kwadra, a 0,5 pełnia. */
export const moonAge = (day: number, minute = 0): number => { const age = ((day - 1 + minute / (24 * 60)) / MOON.days + MOON.first) % 1; return age < 0 ? age + 1 : age; };
/** Jaka część tarczy świeci. */
export const moonLit = (age: number): number => (1 - Math.cos(age * Math.PI * 2)) / 2;
const names = ["nów", "sierp przybywający", "pierwsza kwadra", "garb przybywający", "pełnia", "garb ubywający", "ostatnia kwadra", "sierp ubywający"] as const;
export const moonName = (age: number): (typeof names)[number] => names[Math.round(age * 8) % 8]!;
/** Najbliższy dzień od podanego, w którym o północy jest pełnia. */
export function nextFullMoon(day: number): number {
  for (let next = day; ; next++) if (Math.abs(moonAge(next, 0) - 0.5) <= 0.5 / MOON.days) return next;
}
