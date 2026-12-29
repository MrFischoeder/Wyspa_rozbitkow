import type { NodeKind } from "../game/data/nodes";
import type { SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { holds, type Beached } from "./beached";
import type { Position } from "../game/state";
import type { Point } from "./hex";

// Wielkie ruiny na heksach: bryły, po których się chodzi, i ściany, które zatrzymują. Czysta matematyka, bez Three.js.

export type RuinKind = Exclude<SiteKind, "cave">;
/** Wszystko, co jest zbudowane z brył. Stacja badawcza nie ma podziemi, więc nie jest miejscem z listy `sites`. */
export type Structure = SiteKind | "station" | "village" | Beached;
/** Bryły bez podziemi, każda z własnym losowaniem miejsca. */
export type Outpost = "station" | "village";
export const isRuin = (kind: string): kind is RuinKind => kind === "temple" || kind === "fort" || kind === "bunker";

/** Z jakiego materiału jest bryła. Kolor dobiera model. */
export type Stuff = "stone" | "stoneDark" | "steps" | "rubble" | "metal" | "ash";

/**
 * Prostopadłościan w układzie ruiny: x w prawo, z w stronę wyjścia, y od poziomu gruntu.
 * Środek układu leży `DOOR` metrów za drzwiami, więc drzwi są zawsze w punkcie [0, DOOR].
 */
export interface Slab extends Point {
  w: number;
  d: number;
  /** Wysokość góry, a przy pochylni wysokość w jej środku. */
  top: number;
  /** Od jakiej wysokości się zaczyna. Zwykle od gruntu. */
  base: number;
  /** O ile metrów rośnie na każdy metr w stronę x i z. */
  gx: number;
  gz: number;
  stuff: Stuff;
  /** Wisi nad głową, więc nie da się na to wejść ani w to uderzyć. */
  over?: boolean;
  /** Tylko zatrzymuje. Wygląd dodaje model, bo to nie jest zwykła bryła. */
  bare?: boolean;
  /** Numer pokładu, z którego ta bryła się liczy. Kto jest niżej, przechodzi pod nią. */
  floor?: number;
  /** Zamknięte drzwi: gracza przepuszczają, a zwierzęta zatrzymują. */
  door?: boolean;
}

/** Jak daleko od środka układu są drzwi. Tyle samo co przy wejściach do jaskiń. */
export const DOOR = 4.4;
/** Na taki próg postać wchodzi i z takiego schodzi bez zatrzymania. */
const STEP = 0.55;
/** Tyle miejsca nad stopami potrzebuje głowa. */
const HEAD = 1.8;

interface Shape {
  slabs: Slab[];
  /** Obrys razem z wolnym placem przed drzwiami. */
  bounds: { x: number; z: number; w: number; d: number };
  /** Na jakiej wysokości są drzwi. */
  door: number;
  /** Rzeczy do znalezienia, każda na swojej wysokości. */
  loot: readonly (readonly [NodeKind, number, number])[];
  /** Gdzie stoi sejsmograf. */
  gauge?: Point;
  /** Działa i inne ozdoby, które zajmują miejsce. */
  props: readonly { kind: "cannon" | "gun" | "well" | "tooth" | "antenna" | "tank" | "sign" | "hut" | "chiefHut" | "hearth" | "loom" | "rack" | "block" | "garden" | "bell" | "cross" | "seat" | "giftStone" | "torch" | "pen"; x: number; z: number; y: number; turn: number }[];
}

const slab = (x: number, z: number, w: number, d: number, top: number, more: Partial<Slab> = {}): Slab => ({ x, z, w, d, top, base: 0, gx: 0, gz: 0, stuff: "stone", ...more });
/** Prostokąt z krawędzi zamiast ze środka. */
const span = (x0: number, x1: number, z0: number, z1: number, top: number, more: Partial<Slab> = {}): Slab => slab((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, top, more);
/** Pochylnia: `y0` przy pierwszej krawędzi i `y1` przy drugiej. */
const rampZ = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, stuff: Stuff = "steps", base = 0) => span(x0, x1, z0, z1, (y0 + y1) / 2, { gz: (y1 - y0) / (z1 - z0), stuff, base });
const rampX = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, stuff: Stuff = "steps", base = 0) => span(x0, x1, z0, z1, (y0 + y1) / 2, { gx: (y1 - y0) / (x1 - x0), stuff, base });

/** Schodkowa piramida: 93 metry razem z placem i 22 metry wysokości. Drzwi są na samej górze. */
function temple(): Shape {
  const slabs: Slab[] = [];
  for (let level = 0; level < 5; level++) {
    const out = (4 - level) * 5.5;
    slabs.push(span(-11 - out, 11 + out, -8 - out, 11 + out, 3 * (level + 1), { stuff: level % 2 ? "stoneDark" : "stone" }));
  }
  slabs.push(span(-6, 6, -4, DOOR, 20), span(-4.4, 4.4, -2.6, 2.8, 22, { stuff: "stoneDark" }));
  slabs.push(rampZ(-4.5, 4.5, 11, 38.5, 15, 0));
  // Plac z dwoma rzędami kolumn, z których część się przewróciła.
  slabs.push(span(-13.5, 13.5, 40, 63, 0.35, { stuff: "stoneDark" }));
  const heights = [8, 3.2, 6.6, 1.6, 8, 5];
  heights.forEach((height, i) => slabs.push(slab(i % 2 ? 11 : -11, 43 + Math.floor(i / 2) * 8.5, 2, 2, height)));
  for (const x of [-5.2, 5.2]) slabs.push(slab(x, 39.2, 1.3, 1.3, 1.9));
  slabs.push(slab(3.5, 56, 7.5, 1.7, 1.5, { stuff: "rubble" }));
  // Kapliczki na pierwszym tarasie.
  for (const x of [-27, 27]) slabs.push(slab(x, 26, 6, 6, 6.2, { stuff: "stoneDark" }));
  return { slabs, bounds: { x: 0, z: 16.5, w: 66, d: 95 }, door: 15, loot: [["urn", -30, -5], ["urn", 24.5, -10], ["urn", 9, -5.5]], props: [] };
}

/** Fort: mury z chodnikiem na górze, cztery baszty i donżon wysoki na 20 metrów. Razem 82 na 80 metrów. */
function fort(): Shape {
  const wall = 8, slabs: Slab[] = [
    span(-8, 8, -14, DOOR, 20), span(-35, -8, -14, -10, wall), span(8, 35, -14, -10, wall),
    // Lewy mur ma wyrwę, przez którą można wejść po gruzie.
    span(-35, -31, -10, 10, wall), span(-35, -31, 10, 13, 5.4), span(-35, -31, 25, 28, 6.4), span(-35, -31, 28, 52, wall),
    rampX(-41, -34, 13, 25, 0, 3, "rubble"), rampX(-34, -27, 13, 25, 3, 0, "rubble"),
    span(31, 35, -10, 52, wall),
    // Brama z łukiem nad głową.
    span(-35, -4, 52, 56, wall), span(4, 35, 52, 56, wall), span(-4, 4, 52, 56, 9.4, { base: 5.4, over: true, stuff: "stoneDark" }),
    // Schody na mur i dalej na basztę.
    rampZ(27.4, 31, 12, 26, 0, wall), span(27.4, 31, 26, 30, wall), rampZ(31, 35, 40, 49, wall, 13, "steps", wall),
    // Z baszty na basztę obchodzi się prawą stronę murów.
    rampX(20, 29, 52, 56, wall, 13, "steps", wall), rampZ(31, 35, -7, 2, 13, wall, "steps", wall), rampX(20, 29, -14, -10, wall, 13, "steps", wall),
  ];
  for (const [x, z, top] of [[-35, -13, 13], [35, -13, 13], [-35, 55, 10.5], [35, 55, 13]] as const) slabs.push(slab(x, z, 12, 12, top, { stuff: "stoneDark" }));
  // Przedpiersie po zewnętrznej stronie murów.
  slabs.push(span(-29, -4, 55.2, 56, 9.1, { base: wall }), span(4, 29, 55.2, 56, 9.1, { base: wall }), span(34.2, 35, -7, 40, 9.1, { base: wall }), span(-35, -34.2, 28, 49, 9.1, { base: wall }), span(-35, -34.2, -7, 10, 9.1, { base: wall }), span(-29, -8, -14, -13.2, 9.1, { base: wall }), span(8, 29, -14, -13.2, 9.1, { base: wall }));
  // Koszary bez dachu.
  const inner = { stuff: "stoneDark" as const };
  slabs.push(span(-28, -12, 45, 46, 4.6, inner), span(-28, -27, 32, 45, 3.8, inner), span(-13, -12, 32, 36, 2.6, inner), span(-13, -12, 40, 45, 4.2, inner), span(-27, -22, 32, 33, 4.2, inner), span(-18, -13, 32, 33, 1.7, inner));
  for (const [x, z, w, d] of [[18, 54, 1.7, 1.8], [-18, 54, 1.7, 1.8], [33, 5, 1.8, 1.7]] as const) slabs.push(slab(x, z, w, d, wall + 0.65, { ...inner, base: wall }));
  slabs.push(slab(9, 32, 2.6, 2.6, 1.1, inner), slab(16, 45, 5, 3.4, 1.3, { stuff: "rubble" }), slab(-20, 5, 4, 5, 1.6, { stuff: "rubble" }));
  return {
    slabs, bounds: { x: 0, z: 21, w: 82, d: 80 }, door: 0, loot: [["barrel", -25, 42], ["barrel", 13, -11.4], ["chest", 36.5, 56.5]],
    props: [{ kind: "well", x: 9, z: 32, y: 1.1, turn: 0 }, { kind: "cannon", x: 18, z: 54, y: wall + 0.65, turn: 0 }, { kind: "cannon", x: -18, z: 54, y: wall + 0.65, turn: 0 }, { kind: "cannon", x: 33, z: 5, y: wall + 0.65, turn: Math.PI / 2 }],
  };
}

/** Bunkier: nad ziemię wystaje tylko niska betonowa skorupa z wieżyczką, a reszta jest pod spodem. Obrys obejmuje też plac z zębami przeciw czołgom i osobny schron. */
function bunker(): Shape {
  const roof = 4.6, slabs: Slab[] = [
    span(-8, 8, -9, DOOR, roof), span(-4.5, 4.5, -7.5, -2, 6.4, { stuff: "stoneDark" }), slab(-10.5, -5.5, 5, 5, 8.6), slab(-10.5, -5.5, 6.4, 6.4, 9.3, { base: 8.6, over: true, stuff: "stoneDark" }),
    // Kazamaty po bokach drzwi.
    span(5, 13, DOOR, 10, 4.8), span(-13, -5, DOOR, 10, 4.8), span(-3, 3, 3, 6.2, 5, { base: 4.1, over: true, stuff: "stoneDark" }),
    rampX(8, 19, -9, -5, roof, 0),
    // Osobny schron i mur łączący go z główną częścią.
    span(28, 38, 12, 22, 4.6), span(26, 40, 10, 24, 5.4, { base: 4.6, over: true, stuff: "stoneDark" }), span(17, 28, 12.4, 13.6, 2.2, { stuff: "stoneDark" }),
    slab(-16, 21, 5, 3, 1.4, { stuff: "rubble" }), slab(24, -13, 4, 6, 1.7, { stuff: "rubble" }), slab(-19, -2, 3, 4, 1.1, { stuff: "rubble" }),
  ];
  const props: Shape["props"][number][] = [{ kind: "gun", x: 9, z: 9, y: 3.2, turn: 0 }, { kind: "gun", x: -9, z: 9, y: 3.2, turn: 0 }];
  // Betonowe zęby przeciw czołgom.
  for (let i = 0; i < 9; i++) for (let row = 0; row < 2; row++) {
    const x = -18 + i * 4.2 + row * 2.1, z = 26 + row * 3.4;
    if (Math.abs(x) < 3) continue;
    slabs.push(slab(x, z, 1.3, 1.3, 1.2, { stuff: "stoneDark" }));
  }
  return { slabs, bounds: { x: 9, z: 4, w: 62, d: 54 }, door: 0, loot: [["barrel", 15.5, -2], ["crate", 3, 1], ["crate", 10, 7]], props };
}

/** Skały wokół wejścia do jaskini: wzgórze i dwa skrzydła, między którymi wchodzi się do groty. Model (`createCaveMouth`) jest okrągły, a to są tylko bryły, które zatrzymują. */
function mound(): Shape {
  const rock = { stuff: "rubble" as const };
  return { slabs: [span(-5.2, 5.2, -7.5, DOOR, 7, rock), span(-7.6, -5.2, -5, 3, 5, rock), span(5.2, 7.6, -5, 3, 5, rock), span(-6.6, -2.7, 3, 6.2, 4, rock), span(2.7, 6.6, 3, 6.2, 4, rock)], bounds: { x: 0, z: 0, w: 15.2, d: 15 }, door: 0, loot: [], props: [] };
}

/** Stacja badawcza: betonowy pawilon pod wulkanem. Nad tyłem lewej sali został dach, a prawą zasypał popiół, po którym też da się wejść. */
function station(): Shape {
  const wall = 3.9, inner = { stuff: "stoneDark" as const }, ash = { stuff: "ash" as const };
  /** Ściana z oknem: niski mur, a nad nim nadproże. */
  const window = (x0: number, x1: number, z0: number, z1: number) => [span(x0, x1, z0, z1, 1.1), span(x0, x1, z0, z1, wall, { base: 2.4, over: true })];
  const slabs: Slab[] = [
    span(-9, 9, -6, 6, 0.25, inner),
    span(-9, -7, -6, -5.6, wall), ...window(-7, -4, -6, -5.6), span(-4, 4.5, -6, -5.6, wall), span(4.5, 9, -6, -5.6, 2.2),
    span(-9, -8.6, -5.6, -1.5, wall), ...window(-9, -8.6, -1.5, 1.5), span(-9, -8.6, 1.5, 3, 2.6), span(-9, -8.6, 3, 6, 1.4),
    // Drzwi, a za nimi wyrwa zasypana popiołem.
    span(-8.6, -5.4, 5.6, 6, 1.2), span(-3.2, 0.2, 5.6, 6, 1.5), span(0.2, 2.6, 5.6, 6, 1.9), span(2.6, 4, 5.6, 6, 0.9),
    span(8.6, 9, -5.6, -0.5, 2.6), span(8.6, 9, -0.5, 2.5, 1.3),
    span(-0.2, 0.2, -5.6, -1.4, wall, inner), span(-0.2, 0.2, 1, 2.6, 3, inner), span(-0.2, 0.2, 2.6, 5.6, 1.6, inner), span(-0.2, 0.2, -1.4, 1, wall, { base: 2.7, over: true, ...inner }),
    span(-9.5, 0.7, -6.5, 1.8, wall + 0.35, { base: wall, over: true, stuff: "metal" }),
    // Zapadnięta druga połowa dachu.
    rampX(1.4, 5.2, -5.4, -2.2, 2.2, 0.3, "metal"),
    // Hałda popiołu, którą wchodzi się przez wyrwę i schodzi do środka.
    rampZ(4.2, 9.4, 6, 10.5, 1.4, 0, "ash"), rampZ(4.2, 8.6, 2.4, 6, 0.3, 1.4, "ash"),
    rampX(-12, -9, -5, 3.4, 0, 1.1, "ash"), rampZ(-8, 3.5, -9, -6, 0, 0.9, "ash"), slab(-1.6, 7.4, 3, 1.7, 0.4, ash),
    // Szopa z agregatem, zamknięta na głucho.
    span(14, 18, -5, -1, 2.7), span(13.6, 18.4, -5.4, -0.6, 2.95, { base: 2.7, over: true, stuff: "metal" }), rampZ(13.5, 18.4, -1, 2, 1.2, 0, "ash"),
    slab(12.4, 6.5, 2.2, 1.6, 0.8, { stuff: "rubble" }), slab(6.6, -3.6, 1.1, 0.9, 0.7, { stuff: "rubble" }),
  ];
  return {
    slabs, bounds: { x: 3.4, z: 0.8, w: 31, d: 20 }, door: Infinity,
    gauge: { x: -6.6, z: -4.5 },
    loot: [["console", -3.2, -4.7], ["stationLog", -7.7, 3.6], ["crate", -1.1, 4.7], ["toolbox", 7.6, -4.6], ["wiring", 1.6, 1.6], ["batteryBox", 1.3, 4.5], ["crate", 7.5, -1.4], ["stationLog", 11.6, -3.4], ["wreckPanel", 15.6, 4.2]],
    props: [{ kind: "antenna", x: 11.6, z: 0.6, y: 0, turn: 0.3 }, { kind: "tank", x: -11.2, z: 6.6, y: 0, turn: 0.4 }, { kind: "sign", x: -7.6, z: 8.8, y: 0, turn: 0.15 }],
  };
}

/** Chaty w osadzie: środek i kierunek drzwi (0 to +z, 1 to +x, 2 to -z, 3 to -x). Numery chat są w `tribe.ts`. */
export const huts: readonly (Point & { way: 0 | 1 | 2 | 3 })[] = [
  { x: 15, z: -8, way: 3 }, { x: -7, z: 15, way: 2 }, { x: 7, z: 15, way: 2 }, { x: -15, z: -8, way: 1 },
  { x: -15, z: 0, way: 1 }, { x: -15, z: 8, way: 1 }, { x: 15, z: 8, way: 3 }, { x: 15, z: 0, way: 3 },
];
/** Odległość od środka chaty do drzwi. Długi dom wodza (chata 0) jest otwarty z obu końców. */
export const doorAway = (hut: number) => (hut === 0 ? 4.3 : 2.9);
/** Zagroda, w której siedzą jeńcy. */
export const PEN = { x: -14, z: -21, half: 2.6 };
/** Miejsce na ziemi, na którym leżą dary i przeprosiny, i koniec ścieżki od bramy. */
export const GIFT_STONE = { x: 3.4, z: 30 };
const waysOut = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
export const wayOutOf = (hut: number) => waysOut[huts[hut]!.way];

/** Osada tubylców: osiem chat wokół ogniska, a za nimi ruiny kościoła misjonarzy. Przód jest od strony morza. */
function village(): Shape {
  const high = 2.1, bare = { bare: true };
  // Chaty rysuje `village.ts`, a tu są tylko ściany, w które nie da się wejść, i dach, który osłania. Okrągłe są w przybliżeniu ośmiokątem.
  const hut = ({ x, z, way }: (typeof huts)[number], number: number): Slab[] => {
    const [ox] = waysOut[way], chief = number === 0;
    // Ściana we własnym układzie chaty: `u` w poprzek drzwi, `v` w ich stronę.
    const wall = (u0: number, u1: number, v0: number, v1: number, top = high + 0.4, more: Partial<Slab> = {}) => (ox === 0 ? span(x + u0, x + u1, z + v0, z + v1, top, { ...bare, ...more }) : span(x + v0, x + v1, z + u0, z + u1, top, { ...bare, ...more }));
    const both = (u0: number, u1: number, v0: number, v1: number) => [wall(u0, u1, v0, v1), wall(-u1, -u0, v0, v1)];
    return chief ? [...both(2.05, 2.5, -4.35, 4.35), ...both(0.6, 2.05, 3.95, 4.35), ...both(0.6, 2.05, -4.35, -3.95), wall(-2.7, 2.7, -4.5, 4.5, high + 1.2, { base: high, over: true })]
      : [...both(2.45, 3, -2.1, 2.1), ...both(0.6, 2.1, 2.45, 3), ...both(0.6, 2.1, -3, -2.45), wall(-3.5, 3.5, -3.5, 3.5, high + 1.2, { base: high, over: true })];
  };
  const [px, pz] = [PEN.x, PEN.z], pole = { bare: true };
  const slabs: Slab[] = [
    ...huts.flatMap(hut),
    // Zagroda dla jeńców za chatami.
    ...[-1, 1].flatMap((side) => [slab(px + side * PEN.half, pz, 0.24, PEN.half * 2 + 0.24, 1.7, pole), slab(px, pz + side * PEN.half, PEN.half * 2 + 0.24, 0.24, 1.7, pole)]),
    // Kościół: nawa z wyrwami w murach, prezbiterium z ołtarzem i kikut dzwonnicy.
    span(-5.5, 5.5, -33, -16, 0.2, { stuff: "steps" }),
    span(-5.5, -1.3, -16.8, -16, 5.4), span(1.3, 5.5, -16.8, -16, 4), span(-1.3, 1.3, -16.8, -16, 5, { base: 3.4, over: true }),
    span(-5.5, -4.8, -21, -16.8, 4.4), span(-5.5, -4.8, -23.5, -21, 1.5), span(-5.5, -4.8, -29, -23.5, 3.6), span(-5.5, -4.8, -33, -29, 5),
    span(4.8, 5.5, -19, -16.8, 3.2), span(4.8, 5.5, -24, -19, 1), span(4.8, 5.5, -28, -24, 4.2), span(4.8, 5.5, -33, -28, 5.4),
    span(-4.8, 4.8, -33, -32.2, 6.6), span(-1.3, 1.3, -31.2, -30.2, 1.2, { stuff: "stoneDark" }),
    span(5.5, 9, -19.6, -16, 6.8), span(6.1, 8.4, -19, -16.6, 7.6, { stuff: "stoneDark" }),
    slab(7.6, -23, 3, 2.4, 0.9, { stuff: "rubble" }), slab(-7.4, -22, 2.4, 2.8, 0.7, { stuff: "rubble" }), slab(2.8, -26, 1.8, 1.4, 0.75, { stuff: "rubble" }),
    // Plac: ognisko, krosno, pieniek, suszarka na ryby, dzwon, siedzisko wodza i kamień darów.
    slab(0, 0, 1.7, 1.7, 0.7, bare), slab(-9.6, -4.1, 1.9, 0.5, 1.7, bare), slab(10.2, 4.1, 0.8, 0.8, 0.65, bare), slab(-14, 16, 3, 0.5, 1.8, bare),
    slab(8.4, -12.6, 1.2, 1.2, 1.1, bare), slab(0, -9.6, 1.1, 0.8, 1.1, bare), slab(GIFT_STONE.x, GIFT_STONE.z, 1.5, 1.1, 0.75, bare),
  ];
  return {
    slabs, bounds: { x: 0, z: -1, w: 42, d: 66 }, door: Infinity, loot: [],
    props: [
      ...huts.map(({ x, z, way }, number) => ({ kind: number === 0 ? ("chiefHut" as const) : ("hut" as const), x, z, y: 0, turn: (way * Math.PI) / 2 })),
      { kind: "hearth", x: 0, z: 0, y: 0, turn: 0 }, { kind: "loom", x: -9.6, z: -4.1, y: 0, turn: 0 }, { kind: "block", x: 10.2, z: 4.1, y: 0, turn: 0 }, { kind: "rack", x: -14, z: 16, y: 0, turn: 0 },
      { kind: "garden", x: 15.2, z: 15.8, y: 0, turn: 0 }, { kind: "bell", x: 8.4, z: -12.6, y: 0, turn: 0.4 }, { kind: "cross", x: 0, z: -32, y: 0, turn: 0 }, { kind: "seat", x: 0, z: -9.6, y: 0, turn: 0 },
      { kind: "pen", x: PEN.x, z: PEN.z, y: 0, turn: 0 },
      { kind: "giftStone", ...GIFT_STONE, y: 0, turn: 0 },
      ...([[-3.4, 21], [3.4, 21], [-5.4, -11], [5.4, -11]] as const).map(([x, z]) => ({ kind: "torch" as const, x, z, y: 0, turn: 0 })),
    ],
  };
}

/** Statek na brzegu nie ma drzwi do podziemi. */
const beached = (kind: Beached): Shape => ({ slabs: holds[kind].slabs, bounds: holds[kind].bounds, door: Infinity, loot: [], props: [] });
const shapes: Record<Structure, Shape> = { station: station(), village: village(), temple: temple(), fort: fort(), bunker: bunker(), cave: mound(), ship: beached("ship"), freighter: beached("freighter"), plane: beached("plane") };
export const ruinShape = (kind: Structure): Shape => shapes[kind];

/** Przedsionek: tyle metrów za drzwiami da się wejść, zanim zacznie się wnętrze z własnym układem. */
const PORCH = { half: 1.3, depth: 1.6 };
/** Bryły do chodzenia. Ta, w której są drzwi, ma w nich wnękę. */
const hollow = ({ slabs, door }: Shape): Slab[] => slabs.filter((o) => !o.over).flatMap((o) => {
  const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, back = DOOR - PORCH.depth;
  if (o.top < door + 1 || x0 > -PORCH.half || x1 < PORCH.half || z0 >= back || z1 < DOOR - 0.1) return [o];
  return [{ ...o, z: (z0 + back) / 2, d: back - z0 }, { ...o, x: (x0 - PORCH.half) / 2, w: -PORCH.half - x0, z: (back + z1) / 2, d: z1 - back }, { ...o, x: (x1 + PORCH.half) / 2, w: x1 - PORCH.half, z: (back + z1) / 2, d: z1 - back }];
});
/** Tyle metrów wokół środka obrysu grunt pod ruiną jest równy. */
export const levelRadius = (kind: RuinKind | Outpost) => { const { w, d } = shapes[kind].bounds; return Math.hypot(w, d) * 0.46; };

/** Wysokość góry bryły w punkcie, w układzie ruiny. */
export const slabTop = (o: Slab, x: number, z: number) => o.top + o.gx * (x - o.x) + o.gz * (z - o.z);

export interface Ruin extends Point {
  kind: Structure;
  /** Numer podziemi, a przy stacji badawczej -1. */
  site: number;
  /** Poziom gruntu i kierunek drzwi. */
  y: number;
  turn: number;
  /** Obrys razem z zapasem. Poza nim ruina na nic nie wpływa. */
  within(p: Point, pad: number): boolean;
  /** Na czym stoi postać. Null, gdy pod nogami jest zwykły grunt. */
  topAt(p: Position): number | null;
  /** Na którym pokładzie stanie ktoś, kto idzie tu na podanej wysokości. */
  levelAt(p: Point, footing: number): number;
  /** Punkt mapy w układzie ruiny. */
  inside(p: Point): Point;
  /** Odległość od najbliższej bryły. Zero, gdy punkt jest nad nią. */
  distance(p: Point): number;
  /** Wypycha ze ścian kogoś, kto stoi na podanej wysokości. */
  push(p: Point, body: number, footing: number, stranger?: boolean): Point;
  /** Czy w tym punkcie jest mur. Do kamery i cienia. */
  solid(x: number, y: number, z: number): boolean;
  /** To samo, ale co do centymetra: bez zapasu na kamerę. */
  wall(x: number, y: number, z: number): boolean;
  /** Czy nad punktem na ziemi wisi dach. Chroni przed kamieniami z wulkanu. */
  covers(p: Position): boolean;
  toWorld(x: number, z: number): Point;
  /** Koła, które razem zakrywają bryły. Na nich nie stanie dom ani obóz, ale na dziedzińcu już tak. */
  guards: readonly (Point & { radius: number })[];
}

/** Środek układu ruiny, której obrys ma środek w danym miejscu. */
export function ruinOrigin(kind: Structure, middle: Point, turn: number): Point {
  const { x, z } = shapes[kind].bounds, sin = Math.sin(turn), cos = Math.cos(turn);
  return { x: middle.x - x * cos - z * sin, z: middle.z + x * sin - z * cos };
}

export function createRuin(kind: Structure, site: number, { x: cx, z: cz }: Point, turn: number, y: number): Ruin {
  const { bounds } = shapes[kind], sin = Math.sin(turn), cos = Math.cos(turn), all = hollow(shapes[kind]), firm = all.filter((o) => !o.door), slabs = [...firm, ...shapes[kind].slabs.filter((o) => o.over)];
  const inside = ({ x, z }: Point): Point => ({ x: (x - cx) * cos - (z - cz) * sin, z: (x - cx) * sin + (z - cz) * cos });
  const toWorld = (x: number, z: number): Point => ({ x: cx + x * cos + z * sin, z: cz - x * sin + z * cos });
  const gap = (o: Slab, p: Point) => Math.hypot(Math.max(0, Math.abs(p.x - o.x) - o.w / 2), Math.max(0, Math.abs(p.z - o.z) - o.d / 2));
  const within = (p: Point, pad: number) => { const q = inside(p); return Math.abs(q.x - bounds.x) < bounds.w / 2 + pad && Math.abs(q.z - bounds.z) < bounds.d / 2 + pad; };
  const guards = firm.filter((o) => o.top > 0.5).flatMap((o) => {
    const cols = Math.ceil(o.w / 5), rows = Math.ceil(o.d / 5), radius = Math.hypot(o.w / cols, o.d / rows) / 2;
    return Array.from({ length: cols * rows }, (_, i) => ({ ...toWorld(o.x - o.w / 2 + ((i % cols) + 0.5) * (o.w / cols), o.z - o.d / 2 + (Math.floor(i / cols) + 0.5) * (o.d / rows)), radius }));
  });
  return {
    guards,
    kind, site, x: cx, z: cz, y, turn, within, toWorld, inside,
    topAt(p) {
      const q = inside(p);
      let best = -Infinity;
      for (const o of firm) if ((o.floor ?? 0) <= (p.level ?? 0) && Math.abs(q.x - o.x) <= o.w / 2 && Math.abs(q.z - o.z) <= o.d / 2) best = Math.max(best, slabTop(o, q.x, q.z));
      return best > 0 ? y + best : null;
    },
    levelAt(p, footing) {
      const q = inside(p);
      let best = -Infinity, level = 0;
      for (const o of firm) if (Math.abs(q.x - o.x) <= o.w / 2 && Math.abs(q.z - o.z) <= o.d / 2) { const top = slabTop(o, q.x, q.z); if (top > best && y + top <= footing + STEP) { best = top; level = o.floor ?? 0; } }
      return level;
    },
    distance(p) { const q = inside(p); return firm.reduce((best, o) => Math.min(best, gap(o, q)), Infinity); },
    push(p, body, footing, stranger = false) {
      let q = inside(p);
      for (let round = 0; round < 3; round++) {
        let moved = false;
        for (const o of stranger ? all : firm) {
          // Pod tym, co wisi nad głową, się przechodzi.
          if (o.base > 0 && y + o.base >= footing + HEAD) continue;
          // Najbliższy punkt bryły. Liczy się wysokość właśnie tam, bo pochylnia u dołu nie jest ścianą.
          const near = { x: Math.min(o.x + o.w / 2, Math.max(o.x - o.w / 2, q.x)), z: Math.min(o.z + o.d / 2, Math.max(o.z - o.d / 2, q.z)) };
          if (y + slabTop(o, near.x, near.z) <= footing + STEP) continue;
          const dx = q.x - near.x, dz = q.z - near.z, d = Math.hypot(dx, dz);
          if (d >= body) continue;
          moved = true;
          if (d > 1e-6) q = { x: near.x + (dx / d) * body, z: near.z + (dz / d) * body };
          else {
            // Punkt jest już w środku, więc wychodzi najkrótszą drogą.
            const right = o.w / 2 - (q.x - o.x), left = o.w / 2 + (q.x - o.x), front = o.d / 2 - (q.z - o.z), back = o.d / 2 + (q.z - o.z), least = Math.min(right, left, front, back);
            q = least === right ? { x: q.x + right + body, z: q.z } : least === left ? { x: q.x - left - body, z: q.z } : least === front ? { x: q.x, z: q.z + front + body } : { x: q.x, z: q.z - back - body };
          }
        }
        if (!moved) break;
      }
      return toWorld(q.x, q.z);
    },
    covers(p) { const q = inside(p); return slabs.some((o) => (o.over || (o.floor ?? 0) > (p.level ?? 0)) && o.base > 1.5 && gap(o, q) === 0); },
    wall(x, height, z) { const q = inside({ x, z }), up = height - y; return slabs.some((o) => gap(o, q) <= 0 && up > o.base && up < slabTop(o, q.x, q.z)); },
    solid(x, height, z) {
      if (!within({ x, z }, 1)) return false;
      const q = inside({ x, z }), up = height - y;
      return slabs.some((o) => up > o.base - 0.2 && up < slabTop(o, q.x, q.z) + 0.25 && gap(o, q) < 0.35);
    },
  };
}
/** Miejsce sejsmografu w stacji badawczej. */
export const gaugeOf = ({ kind, toWorld }: Ruin): Point | null => { const { gauge } = shapes[kind]; return gauge ? toWorld(gauge.x, gauge.z) : null; };
/** Miejsce w układzie osady: `along` w stronę morza, `side` w bok. */
const inVillage = ({ x, z, turn }: Ruin, p: Point) => { const dx = p.x - x, dz = p.z - z; return { along: dx * Math.sin(turn) + dz * Math.cos(turn), side: dx * Math.cos(turn) - dz * Math.sin(turn) }; };
/** Ścieżka z bramy osady do morza. Nic na niej nie rośnie. */
export const onPath = (ruin: Ruin, p: Point) => { const { along, side } = inVillage(ruin, p); return ruin.kind === "village" && Math.abs(side) < 2.4 && along > 20 && along < 90; };
/** Jak bardzo udeptana jest ziemia: 1 na placu i ścieżce, 0 w lesie. */
export function troddenAt(ruin: Ruin, p: Point): number {
  const { along, side } = inVillage(ruin, p), fade = (away: number, soft: number) => Math.max(0, Math.min(1, 1 - away / soft));
  return Math.max(fade(Math.hypot(side * 0.95, along + 1) - 19, 7), along > 0 && along < 75 ? fade(Math.abs(side) - 1.6, 2) : 0) * 0.9;
}
/** Miejsce na ziemi tuż przed ruiną. */
export const inFrontOf = ({ kind, toWorld }: Ruin): Point => { const { x, z, d } = shapes[kind].bounds; return toWorld(x, z + d / 2 + 6); };

/** Czy z jednej wysokości można przejść na drugą: w górę na próg albo po schodach, w dół najwyżej ze stopnia. */
export const climbable = (from: number, to: number, distance: number) => to - from <= STEP + distance * 1.1 && from - to <= STEP + distance * 1.1;

/** Czy z tego miejsca na ruinie nie ma drogi na ziemię, na przykład z dachu wieży. Sam gracz tam nie wejdzie. */
export function stranded(ruin: Ruin, p: Point): boolean {
  const y = ruin.topAt(p);
  if (y === null) return false;
  // Rozchodzimy się od tego miejsca co pół metra, aż trafimy na ziemię.
  const cell = 0.5, seen = new Set(["0,0"]), queue: { i: number; j: number; y: number }[] = [{ i: 0, j: 0, y }];
  for (const at of queue) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const i = at.i + di, j = at.j + dj, key = `${i},${j}`;
    if (seen.has(key)) continue;
    const top = ruin.topAt({ x: p.x + i * cell, z: p.z + j * cell }), next = top ?? ruin.y;
    if (Math.abs(next - at.y) > STEP) continue;
    if (top === null) return false;
    seen.add(key);
    queue.push({ i, j, y: next });
  }
  return true;
}

/** Porozrzucane kamienie wokół murów, tylko do oglądania. */
export function debrisOf(kind: RuinKind | Outpost): { x: number; z: number; size: number; turn: number }[] {
  const { slabs, bounds } = shapes[kind], rng = createRng(kind.length * 97 + 3), found: { x: number; z: number; size: number; turn: number }[] = [];
  for (let attempt = 0; attempt < 400 && found.length < 34; attempt++) {
    const x = bounds.x + (rng() - 0.5) * bounds.w, z = bounds.z + (rng() - 0.5) * bounds.d, size = 0.25 + rng() * 0.35;
    const close = Math.min(...slabs.filter((o) => !o.over && o.top > 2 && !o.bare).map((o) => Math.hypot(Math.max(0, Math.abs(x - o.x) - o.w / 2), Math.max(0, Math.abs(z - o.z) - o.d / 2))));
    if (close > 0.3 && close < 3 && !(Math.abs(x) < 5 && z > 0)) found.push({ x, z, size, turn: rng() * 3 });
  }
  return found;
}
