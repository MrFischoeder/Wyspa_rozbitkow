import { zones, type BiomeId, biomes } from "../game/data/zones";
import { isSeen, PINS } from "../game/explore";
import type { GameState } from "../game/state";
import { countItem } from "../game/turn";
import type { Point } from "../world/hex";
import type { IslandOutline } from "../world/outline";
import type { Landmark } from "./chart";
import { make } from "./grid";
import { createLandMap, type Whereabouts } from "./landMap";

// Zakładka z mapą odkrytego terenu i znakami gracza. Ta sama w zwykłej grze i na wspólnej wyspie.

export interface MapTools {
  outlines: readonly IslandOutline[];
  button(key: string, label: string, run: () => void): HTMLButtonElement;
  redraw(): void;
  whereabouts(): Whereabouts;
  landmarks(): readonly Landmark[];
  addPin(at: Point, text: string): void;
  renamePin(index: number, text: string): void;
  removePin(index: number): void;
  /** Dotknięcie, które nie trafiło w znak, może otworzyć coś innego. */
  tapped?(at: Point, finger: number): boolean;
  /** Ile osób korzysta z tej mapy. */
  shared: boolean;
}

export function createLegend(s: GameState): HTMLElement {
  const seen = new Set(zones.filter((zone) => s.charted || zones.some((one, id) => one.island === zone.island && s.discovered[id])).map(({ biome }) => biome)), list = make("div", "legend");
  for (const biome of Object.keys(biomes) as BiomeId[]) if (seen.has(biome)) list.append(make("span", biome, biomes[biome].name));
  return list;
}

export function createMapPage(tools: MapTools) {
  const { button, redraw, whereabouts, landmarks } = tools;
  let state: GameState | null = null;
  /** Miejsce wybrane na mapie i znak, którego podpis jest w polu. */
  let spot: Point | null = null, pin = -1, name = "";
  const label = document.createElement("input"), save = { run: () => {} };
  label.type = "text";
  label.maxLength = PINS.text;
  label.placeholder = "Podpis, np. jagody";
  label.className = "pin-text";
  label.dataset.key = "pin-text";
  label.setAttribute("aria-label", "Podpis znaku");
  label.autocomplete = "off";
  // Litery podpisu to nie sterowanie postacią.
  label.addEventListener("keydown", (e) => { if (e.code === "Escape") return; e.stopPropagation(); if (e.code === "Enter") save.run(); });
  const place = (one: Point | undefined) => (one ? `${one.x}/${one.z}` : "");
  const choose = (at: Point | null, index: number) => { spot = index < 0 ? at : null; pin = index; name = place(state?.pins?.[index]); label.value = state?.pins?.[index]?.text ?? ""; label.blur(); redraw(); };
  const map = createLandMap(tools.outlines, (at, index, finger) => { if (index >= 0 || !tools.tapped?.(at, finger)) choose(at, index); });
  /** Znaki gracza: podpis, postawienie nowego i lista. */
  const drawPins = (s: GameState): Node[] => {
    const pins = s.pins ?? [], one = pins[pin], full = pins.length >= PINS.most, { x, z } = whereabouts(), at = spot ?? { x, z }, blank = !isSeen(s, at);
    const go = button("pin-save", one ? "Zapisz podpis" : spot ? "Postaw w wybranym miejscu" : "Postaw tam, gdzie stoję", () => {
      const text = label.value;
      if (one) tools.renamePin(pin, text); else tools.addPin(at, text);
      choose(null, -1);
    });
    go.disabled = !one && (full || blank);
    save.run = () => go.click();
    return [
      make("h3", "", tools.shared ? `Wspólne znaki ${pins.length}/${PINS.most}` : `Twoje znaki ${pins.length}/${PINS.most}`),
      make("p", "lead", one ? "Zmień podpis albo zabierz znak." : full ? "Więcej znaków się nie zmieści. Dotknij któregoś, żeby go zabrać." : blank && spot ? "Tego miejsca jeszcze nie znasz. Wybierz odkryty teren." : "Dotknij mapy, żeby wybrać miejsce na krzyżyk."),
      make("div", "ends", label, go, ...(one ? [button("pin-remove", "Zabierz znak", () => { tools.removePin(pin); choose(null, -1); }), button("pin-back", "Wróć", () => choose(null, -1))] : [])),
      ...(pins.length ? [make("div", "groups", ...pins.map(({ text, ...where }, i) => {
        const made = button(`pin-${i}`, `✕ ${text || "bez podpisu"}`, () => { map.look(where); choose(null, i); });
        made.setAttribute("aria-pressed", String(i === pin));
        return made;
      }))] : []),
    ];
  };
  const signs = (s: GameState) => (countItem(s, "map") || s.charted ? "🕳️ to jaskinie, 🏛️ ruiny, a 🔩 wraki." : "Zwinięta mapa ze statku zaznaczy też jaskinie, ruiny i wraki.");
  return {
    /** Czy gracz właśnie pisze podpis. Okna nie wolno wtedy układać od nowa, bo schowałaby się klawiatura. */
    typing: () => document.activeElement === label,
    /** Sama mapa, bez układania reszty okna. */
    tick(s: GameState) { state = s; map.update(s, whereabouts(), landmarks()); },
    /** Mapa i przyciski pod nią, a potem to, co dokłada okno, i znaki. */
    draw(s: GameState, buttons: Node[] = [], more: Node[] = []): Node[] {
      state = s;
      // Druga osoba mogła zabrać wybrany znak albo znak przed nim.
      if (pin >= 0 && place(s.pins?.[pin]) !== name) pin = (s.pins ?? []).findIndex((one) => place(one) === name);
      map.update(s, whereabouts(), landmarks());
      map.select(spot, pin);
      const zoom = (key: string, text: string, step: number) => { const made = button(key, text, () => { map.zoom(step); redraw(); }); made.disabled = !map.canZoom(step); return made; };
      return [
        map.element, make("div", "ends", zoom("map-in", "Bliżej", -1), zoom("map-out", "Dalej", 1), button("map-me", "Gdzie jestem", () => map.center())), ...buttons, ...more, ...drawPins(s),
        make("p", "lead", tools.shared ? `Strzałka to ty. Mapa rysuje się sama wzdłuż waszej drogi. ${signs(s)}` : `Strzałka to ty. Mapa rysuje się sama wzdłuż twojej drogi. ${signs(s)}`), createLegend(s),
      ];
    },
    /** Pokazuje okolicę gracza i zapomina wybrany znak. */
    open(s: GameState) { this.tick(s); choose(null, -1); map.center(); },
    center: () => map.center(),
  };
}
