// Ruchy rozbitka: gdzie są dłonie, w którą stronę patrzy broń i jak skręca się tułów. Same liczby, bez Three.js.
// Układ to stojąca postać: x w jej lewą stronę, y w górę, z do przodu. Bark jest na wysokości 1,55, a ręka od barku do chwytu ma 0,6.
// Kości ustawia według tego `skin.ts` (zginanie łokci i kolan liczy samo).

export type V3 = readonly [number, number, number];

/** Jedna klatka ruchu. */
export interface Pose {
  /** Chwyt trzymanej rzeczy. */
  grip?: V3;
  /** Kierunek trzonka i ostrza. */
  shaft?: V3;
  face?: V3;
  /** Jak daleko od końca trzonka trzyma dłoń. */
  choke?: number;
  /** Druga ręka na tym samym trzonku: tyle dalej wzdłuż trzonka i w stronę ostrza. */
  second?: readonly [number, number];
  /** Druga ręka osobno. */
  free?: V3;
  /** W którą stronę wystaje łokieć ręki `free`. */
  elbow?: V3;
  /** Skręt tułowia w lewo, pochylenie do przodu i przechył na lewy bok. */
  twist?: number;
  lean?: number;
  side?: number;
  /** Kostki: prawa i lewa. Bez nich nogi idą za animacją. */
  feet?: readonly [V3, V3];
  /** Puste dłonie: zaciśnięte w pięść albo wyprostowane. Zwykle są luźno zgięte. */
  fist?: true;
  open?: true;
  /** O ile niżej są biodra. */
  drop?: number;
  /** W wodzie: prawa i lewa noga, czyli kąt uda (ujemny do przodu), zgięcie kolana i odwiedzenie na bok, oraz głowa: zadarta i odwrócona w lewo. */
  legs?: readonly [V3, V3];
  head?: readonly [number, number];
}
export interface Move extends Pose {
  /** Ręka, która trzyma: 0 to prawa, 1 to lewa. */
  hand: 0 | 1;
  /** Miejsca liczone od ziemi, a nie od klatki piersiowej, która kołysze się w biegu. */
  firm: boolean;
  /** Ile z naturalnego machania ręką zostaje przy chodzeniu. */
  sway: number;
  /** Światło w tej samej dłoni co łuk. */
  beside?: { shaft: V3; face: V3 };
  /** Światło albo tarcza w lewej ręce. Miejsca liczone od klatki piersiowej. */
  left?: { grip: V3; shaft: V3; face: V3; sway: number };
}

const mixed = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const eased = (t: number) => t * t * (3 - 2 * t);
/** Klatka między dwiema klatkami. Czego nie ma w jednej, to bierze się z drugiej. */
export function between(a: Pose, b: Pose, t: number): Pose {
  const place = <T,>(x: T | undefined, y: T | undefined, mix: (x: T, y: T) => T) => (x === undefined || y === undefined ? {} : { value: mix(x, y) }).value ?? (t < 0.5 ? x ?? y : y ?? x);
  const spot = (x?: V3, y?: V3) => place(x, y, (p, q) => mixed(p, q, t)), number = (x = 0, y = 0) => x + (y - x) * t;
  const next: Pose = { twist: number(a.twist, b.twist), lean: number(a.lean, b.lean), side: number(a.side, b.side), drop: number(a.drop, b.drop), choke: number(a.choke, b.choke) };
  for (const key of ["grip", "shaft", "face", "free", "elbow"] as const) { const value = spot(a[key], b[key]); if (value) next[key] = value; }
  const second = place(a.second, b.second, (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as const);
  if (second && !(a.free && t < 0.5) && !(b.free && t >= 0.5)) next.second = second;
  if (next.second) delete next.free;
  const feet = place(a.feet, b.feet, (p, q) => [mixed(p[0], q[0], t), mixed(p[1], q[1], t)] as const);
  if (feet) next.feet = feet;
  return next;
}
/** Klatki z czasem od 0 do 1. `fast` to odcinek, który przyspiesza, tak jak uderzenie. */
export type Track = readonly (readonly [number, Pose, "fast"?])[];
export function along(track: Track, time: number): Pose {
  const next = track.findIndex(([at]) => at >= time);
  if (next < 0) return track.at(-1)![1];
  if (next === 0) return track[0]![1];
  const [from, a] = track[next - 1]!, [to, b, fast] = track[next]!, t = (time - from) / (to - from);
  return between(a, b, fast ? t * t : eased(t));
}

type Kind = "rod" | "net" | "small" | "axe" | "club" | "sledge" | "spear" | "bow" | "gun" | "torch" | "flashlight" | "shield";
const kinds: Record<string, Kind> = {
  axe: "axe", knife: "small", stone: "small", stick: "small", sharpStick: "small", fishOnStick: "small", lobsterOnStick: "small", meatOnStick: "small", potatoOnStick: "small", cornOnStick: "small", rawSkewer: "small", shellBlade: "small", shell: "small", hammer: "small", crowbar: "club", saw: "small", pickaxe: "axe", shovel: "axe", obsidianClub: "club", sledge: "sledge", spear: "spear", stickSpear: "spear", bambooSpear: "spear", harpoon: "spear",
  fishingRod: "rod", castNet: "net",
  bow: "bow", crossbow: "gun", speargun: "gun", torch: "torch", flashlight: "flashlight", woodShield: "shield",
};
/** Łuk trzyma się w lewej ręce, bo prawa ciągnie cięciwę. Światło też, żeby prawa była wolna. */
const LEFT = new Set<Kind>(["bow", "torch", "flashlight", "shield"]);

/** Jak nosi się rzecz: stojąc, idąc i biegnąc. `sway` to machanie w chodzie i w biegu. */
const carries: Record<Kind, { stand: Pose; walk: Pose; run: Pose; sway: readonly [number, number] }> = {
  small: {
    stand: { grip: [-0.34, 1, 0.1], shaft: [0.1, 0.1, 1], face: [0, -1, 0.1] },
    walk: { grip: [-0.34, 1.02, 0.12], shaft: [0.1, 0.2, 1], face: [0, -1, 0.2] },
    run: { grip: [-0.31, 1.22, 0.2], shaft: [0.15, 0.55, 0.85], face: [0, -0.85, 0.55], lean: 0.05 },
    sway: [0.8, 0.75],
  },
  // Siekiera wisi przy nodze, a w biegu idzie przed klatkę piersiową, żeby nie obijała kolan.
  axe: {
    stand: { grip: [-0.34, 0.97, 0.03], shaft: [0.02, -0.75, 0.66], face: [0, -0.66, -0.75], choke: 0.14 },
    walk: { grip: [-0.34, 0.99, 0.06], shaft: [0.04, -0.4, 0.92], face: [0, -0.92, -0.4], choke: 0.14 },
    run: { grip: [-0.29, 1.2, 0.22], shaft: [0.25, 0.75, 0.6], face: [0, -0.6, 0.75], choke: 0.12, lean: 0.06 },
    sway: [0.75, 0.7],
  },
  club: {
    stand: { grip: [-0.36, 0.98, 0.06], shaft: [-0.05, -0.3, 1], face: [0, -1, -0.3] },
    walk: { grip: [-0.3, 1.2, 0.24], shaft: [-0.1, 0.72, -0.7], face: [0, 0.7, 0.72] },
    run: { grip: [-0.28, 1.22, 0.26], shaft: [-0.12, 0.78, -0.6], face: [0, 0.6, 0.78], lean: 0.05 },
    sway: [0.25, 0.3],
  },
  // Ciężki młot leży na ramieniu.
  sledge: {
    stand: { grip: [-0.24, 1.22, 0.3], shaft: [-0.08, 0.62, -0.78], face: [0, 0.78, 0.62], choke: 0.1, side: -0.04 },
    walk: { grip: [-0.24, 1.22, 0.3], shaft: [-0.08, 0.6, -0.8], face: [0, 0.8, 0.6], choke: 0.1, side: -0.04, lean: 0.05 },
    run: { grip: [-0.2, 1.24, 0.3], shaft: [-0.1, 0.62, -0.78], face: [0, 0.78, 0.62], choke: 0.1, second: [-0.16, 0], lean: 0.1 },
    sway: [0.1, 0.1],
  },
  // Włócznia stoi przy boku jak laska, a w biegu leży poziomo przy biodrze.
  spear: {
    stand: { grip: [-0.45, 1.2, 0.16], shaft: [0, 1, 0.03], face: [0, 0, 1], choke: 0.2 },
    walk: { grip: [-0.4, 1.12, 0.22], shaft: [0.04, 0.9, 0.42], face: [0, -0.4, 0.9] },
    run: { grip: [-0.36, 1.04, 0.08], shaft: [0.1, 0.4, 0.92], face: [0, -0.92, 0.4], lean: 0.08 },
    sway: [0.2, 0.55],
  },
  // Wędka leży na ramieniu, a w biegu patrzy szczytówką do przodu.
  rod: {
    stand: { grip: [-0.32, 1.16, 0.24], shaft: [-0.2, 0.86, -0.5], face: [0, 0.5, 0.86] },
    walk: { grip: [-0.32, 1.18, 0.26], shaft: [-0.2, 0.74, -0.66], face: [0, 0.66, 0.74] },
    run: { grip: [-0.36, 1.02, 0.1], shaft: [0.08, 0.35, 0.94], face: [0, -0.94, 0.35], lean: 0.06 },
    sway: [0.15, 0.4],
  },
  // Zwinięta sieć zwisa z dłoni.
  net: {
    stand: { grip: [-0.36, 1.06, 0.12], shaft: [0, -1, 0.04], face: [0, 0.04, 1] },
    walk: { grip: [-0.36, 1.08, 0.14], shaft: [0, -1, 0.02], face: [0, 0.02, 1] },
    run: { grip: [-0.34, 1.2, 0.22], shaft: [0, -1, -0.2], face: [0, -0.2, 1], lean: 0.05 },
    sway: [0.5, 0.5],
  },
  bow: {
    stand: { grip: [0.36, 1, 0.12], shaft: [0.1, 0.55, 0.85], face: [0.2, -0.85, 0.55] },
    walk: { grip: [0.36, 1.02, 0.14], shaft: [0.1, 0.5, 0.88], face: [0.2, -0.88, 0.5] },
    run: { grip: [0.32, 1.14, 0.2], shaft: [0.12, 0.35, 1], face: [0.2, -1, 0.35], lean: 0.07 },
    sway: [0.7, 0.65],
  },
  // Kusza oburącz w poprzek ciała.
  gun: {
    stand: { grip: [-0.16, 1.14, 0.26], shaft: [-0.1, 0.9, 0.4], face: [0.62, -0.34, 0.7], second: [0, 0.34] },
    walk: { grip: [-0.16, 1.16, 0.26], shaft: [-0.1, 0.9, 0.35], face: [0.7, -0.22, 0.68], second: [0, 0.34] },
    run: { grip: [-0.18, 1.16, 0.28], shaft: [-0.6, 0.6, 0.2], face: [0.72, 0.55, 0.42], second: [0, 0.34], lean: 0.07 },
    sway: [0.12, 0.22],
  },
  torch: {
    stand: { grip: [0.34, 1.3, 0.34], shaft: [0.1, 1, 0.16], face: [0, -0.16, 1] },
    walk: { grip: [0.34, 1.32, 0.36], shaft: [0.1, 1, 0.22], face: [0, -0.22, 1] },
    run: { grip: [0.34, 1.36, 0.36], shaft: [0.16, 1, 0.05], face: [0, -0.05, 1], lean: 0.05 },
    sway: [0.12, 0.25],
  },
  flashlight: {
    stand: { grip: [0.28, 1.2, 0.34], shaft: [0, 1, 0.12], face: [-0.1, -0.12, 1] },
    walk: { grip: [0.28, 1.2, 0.34], shaft: [0, 1, 0.12], face: [-0.1, -0.12, 1] },
    run: { grip: [0.3, 1.24, 0.34], shaft: [0, 1, 0.12], face: [-0.1, -0.12, 1], lean: 0.05 },
    sway: [0.15, 0.3],
  },
  // Tarcza osłania lewy bok i pierś.
  shield: {
    stand: { grip: [0.3, 1.2, 0.3], shaft: [0.05, 1, 0], face: [0.3, 0, 1] },
    walk: { grip: [0.31, 1.18, 0.28], shaft: [0.05, 1, 0], face: [0.45, 0, 1] },
    run: { grip: [0.33, 1.16, 0.24], shaft: [0.05, 1, 0], face: [0.7, 0, 0.8] },
    sway: [0.2, 0.35],
  },
};
/** Trzymana rzecz przy staniu i chodzeniu. `going` i `hurry` idą od 0 do 1: krok i to, ile w nim biegu. */
export function carrying(id: string, going: number, hurry: number): Move | null {
  // Owoc, lina i każdy inny drobiazg leżą w dłoni tak jak kamień.
  const kind = kinds[id] ?? "small";
  const { stand, walk, run, sway } = carries[kind];
  return { ...between(between(stand, walk, going), run, hurry), hand: LEFT.has(kind) ? 1 : 0, firm: false, sway: (sway[0] + (sway[1] - sway[0]) * hurry) * going };
}

type Feet = readonly [V3, V3];
const READY: Feet = [[-0.21, 0.16, -0.3], [0.2, 0.16, 0.24]], LUNGE: Feet = [[-0.21, 0.16, -0.42], [0.18, 0.16, 0.42]], WIDE: Feet = [[-0.3, 0.16, -0.12], [0.3, 0.16, 0.12]];
const strikes: Record<"slash" | "stab" | "thrust" | "smash" | "punch", Track> = {
  // Cięcie z góry na skos, z całym tułowiem.
  slash: [
    [0, { grip: [-0.32, 1.4, 0.15], shaft: [-0.1, 0.9, 0.3], face: [0, -0.3, 0.9], choke: 0.1, free: [0.3, 1.25, 0.3], feet: READY, drop: 0.04 }],
    [0.36, { grip: [-0.4, 1.78, -0.12], shaft: [-0.35, 0.5, -0.8], face: [0, 0.8, 0.5], choke: 0.06, free: [0.34, 1.4, 0.42], twist: -0.6, lean: -0.12, side: 0.08, feet: READY, drop: 0.03 }],
    [0.5, { grip: [-0.26, 1.66, 0.32], shaft: [-0.1, 0.8, 0.6], face: [0.2, -0.6, 0.8], choke: 0.04, free: [0.4, 1.2, 0.1], twist: -0.1, lean: 0.08, feet: LUNGE, drop: 0.08 }, "fast"],
    [0.62, { grip: [0.04, 1.12, 0.52], shaft: [0.35, -0.2, 0.9], face: [0.35, -0.9, -0.3], choke: 0.04, free: [0.46, 1.1, -0.1], twist: 0.45, lean: 0.3, feet: LUNGE, drop: 0.13 }],
    [1, { grip: [-0.2, 1.12, 0.36], shaft: [0.1, 0.4, 0.9], face: [0, -0.9, 0.4], choke: 0.1, free: [0.34, 1.12, 0.2], twist: 0.1, lean: 0.1, feet: READY, drop: 0.05 }],
  ],
  stab: [
    [0, { grip: [-0.3, 1.2, 0.2], shaft: [0.1, 0.1, 1], face: [0, -1, 0.1], free: [0.28, 1.35, 0.36], feet: READY, drop: 0.06 }],
    [0.34, { grip: [-0.38, 1.22, -0.12], shaft: [0.15, 0.1, 1], face: [0, -1, 0.1], free: [0.2, 1.42, 0.46], twist: -0.55, feet: READY, drop: 0.08 }],
    [0.55, { grip: [-0.02, 1.34, 0.6], shaft: [0.05, 0, 1], face: [0, -1, 0], free: [0.4, 1.2, 0], twist: 0.5, lean: 0.2, feet: LUNGE, drop: 0.14 }, "fast"],
    [1, { grip: [-0.28, 1.2, 0.3], shaft: [0.1, 0.1, 1], face: [0, -1, 0.1], free: [0.28, 1.3, 0.3], feet: READY, drop: 0.06 }],
  ],
  // Pchnięcie włócznią oburącz.
  thrust: [
    [0, { grip: [-0.3, 1.16, 0], shaft: [0.18, 0.05, 1], face: [0, -1, 0.05], second: [0.42, 0], twist: -0.35, feet: READY, drop: 0.06 }],
    [0.36, { grip: [-0.34, 1.24, -0.24], shaft: [0.22, 0, 1], face: [0, -1, 0], second: [0.46, 0], twist: -0.7, lean: -0.05, feet: READY, drop: 0.09 }],
    [0.56, { grip: [-0.12, 1.26, 0.38], shaft: [0.06, -0.04, 1], face: [0, -1, -0.04], second: [0.24, 0], twist: -0.1, lean: 0.28, feet: LUNGE, drop: 0.16 }, "fast"],
    [1, { grip: [-0.3, 1.16, 0], shaft: [0.18, 0.05, 1], face: [0, -1, 0.05], second: [0.42, 0], twist: -0.35, feet: READY, drop: 0.06 }],
  ],
  // Ciężki młot oburącz znad głowy.
  smash: [
    [0, { grip: [-0.12, 1.25, 0.36], shaft: [-0.2, 0.9, 0.2], face: [0, -0.2, 0.9], choke: 0.34, second: [-0.24, 0], feet: WIDE, drop: 0.05 }],
    [0.4, { grip: [-0.14, 1.92, -0.02], shaft: [-0.1, 0.35, -0.95], face: [0, 0.95, 0.35], choke: 0.3, second: [-0.2, 0], lean: -0.2, twist: -0.2, feet: WIDE, drop: 0.02 }],
    [0.53, { grip: [-0.08, 1.74, 0.36], shaft: [0, 0.8, 0.6], face: [0, -0.6, 0.8], choke: 0.2, second: [-0.16, 0], lean: 0.12, feet: WIDE, drop: 0.08 }, "fast"],
    [0.64, { grip: [0, 0.98, 0.5], shaft: [0, -0.25, 0.95], face: [0, -0.95, -0.25], choke: 0.14, second: [-0.14, 0], lean: 0.5, twist: 0.1, feet: WIDE, drop: 0.2 }],
    [1, { grip: [-0.12, 1.15, 0.38], shaft: [-0.1, 0.7, 0.6], face: [0, -0.6, 0.7], choke: 0.3, second: [-0.24, 0], lean: 0.12, feet: WIDE, drop: 0.06 }],
  ],
  punch: [
    [0, { grip: [-0.22, 1.36, 0.28], free: [0.16, 1.42, 0.36], feet: READY, drop: 0.06 }],
    [0.34, { grip: [-0.36, 1.32, 0.04], free: [0.1, 1.48, 0.42], twist: -0.6, feet: READY, drop: 0.09 }],
    [0.52, { grip: [0.04, 1.5, 0.62], free: [0.24, 1.36, 0.16], twist: 0.6, lean: 0.12, feet: LUNGE, drop: 0.1 }, "fast"],
    [1, { grip: [-0.22, 1.36, 0.28], free: [0.16, 1.42, 0.36], feet: READY, drop: 0.06 }],
  ],
};
/** Dokłada do ruchu rzecz z lewej ręki. Broń oburęczna i praca obiema rękami zostają bez zmian. */
export function withLeft(move: Move | null, id: string, going: number, hurry: number): Move | null {
  const flip = !LEFT.has(kinds[id] ?? "small"), left = carrying(id, going, hurry), mirror = (at: V3): V3 => (flip ? [-at[0], at[1], at[2]] : at);
  // Łuk i światło są w jednej dłoni: pochodnia odstaje na zewnątrz, dalej od cięciwy.
  if (move?.hand === 1 && kinds[id] !== "shield" && move.shaft) return { ...move, ...(move.firm ? {} : { grip: [0.34, 1.14 + going * 0.02, 0.3] as V3, shaft: [-0.12, 0.42, 0.9] as V3, face: [0.1, -0.9, 0.42] as V3, sway: move.sway * 0.4 }), beside: move.firm ? { shaft: [0.3, 0.92, 0.22], face: [0, -0.22, 0.92] } : { shaft: [0.42, 0.9, 0.12], face: [0, -0.12, 0.9] } };
  if (!left || (move && (move.hand === 1 || move.open || move.legs))) return move;
  const { second: _second, free: _free, ...rest } = move ?? ({ hand: 0, firm: false, sway: 0, lean: left.lean ?? 0 } as Move);
  return { ...rest, left: { grip: mirror(left.grip!), shaft: mirror(left.shaft!), face: mirror(left.face!), sway: left.sway } };
}
/** Cios tym, co jest w prawej ręce, albo pięścią. */
export function striking(id: string | null, progress: number): Move {
  const kind = id === null ? undefined : kinds[id], blow = kind === "axe" || kind === "club" ? "slash" : kind === "spear" ? "thrust" : kind === "sledge" ? "smash" : id === "stick" ? "slash" : id === "knife" ? "stab" : "punch";
  return { ...along(strikes[blow], progress), hand: 0, firm: true, sway: 0, ...(blow === "punch" && { fist: true as const }) };
}

/** Obraca klatkę w górę albo w dół wokół barków, żeby broń patrzyła tam, gdzie gracz. */
function pitched(pose: Pose, up: number): Pose {
  const co = Math.cos(up), si = Math.sin(up), about = (y: number, z: number): [number, number] => [y * co + z * si, z * co - y * si];
  const spot = ([x, y, z]: V3): V3 => { const [b, c] = about(y - 1.5, z); return [x, b + 1.5, c]; }, way = ([x, y, z]: V3): V3 => [x, ...about(y, z)];
  return { ...pose, ...(pose.grip && { grip: spot(pose.grip) }), ...(pose.free && { free: spot(pose.free) }), ...(pose.shaft && { shaft: way(pose.shaft) }), ...(pose.face && { face: way(pose.face) }) };
}
/** Strzelec stoi bokiem do celu, z lewą stopą z przodu. */
const ARCHER: Feet = [[-0.24, 0.16, -0.3], [0.1, 0.16, 0.26]];
/** Sekundy od strzału do nowej strzały na cięciwie. Pierwsza strzała po wyjęciu łuku wchodzi od `BOW.reach`. */
export const BOW = { cycle: 0.6, reach: 0.2, nocked: 0.62, pull: 0.4 };
/** Prawa dłoń łucznika między strzałami: odskakuje od policzka, sięga za plecy po strzałę i zakłada ją na cięciwę. */
const reload: Track = [
  [0, { free: [-0.13, 1.56, 0.08], elbow: [-1, 0.25, -0.5], twist: -0.95, lean: -0.03 }],
  [0.16, { free: [-0.3, 1.55, -0.1], elbow: [-1, 0.1, -0.5], twist: -1, lean: -0.05 }, "fast"],
  [0.44, { free: [-0.26, 1.74, -0.14], elbow: [-0.9, 0.8, 0.1], twist: -0.72, lean: 0.03 }],
  [0.7, { free: [-0.22, 1.62, 0.3], elbow: [-0.9, 0, -0.2], twist: -0.7 }],
  [1, { free: [-0.07, 1.53, 0.46], elbow: [-0.8, -0.35, -0.3], twist: -0.78 }],
];
/** Celowanie. `draw` to naciąg od 0 do 1, `up` to kąt w górę, a `ready` mówi, jak daleko jest zakładanie strzały na cięciwę. */
export function aimingWith(id: string, draw: number, up: number, still: boolean, ready = 1): Move {
  const kind = kinds[id], feet = still ? { feet: READY, drop: 0.05 } : {};
  if (kind === "bow") {
    // Lewa ręka odpycha łuk, prawa ciągnie cięciwę do policzka, a postać stoi bokiem. Naciąg zwalnia pod koniec, bo łuk coraz mocniej się opiera.
    const pulled = 1 - (1 - draw) ** 1.6, tight: Pose = { free: [-0.07 - pulled * 0.05, 1.53 + pulled * 0.03, 0.46 - pulled * BOW.pull], elbow: [-1, -0.35 + pulled * 0.65, -0.3 - pulled * 0.2], twist: -0.78 - pulled * 0.17, lean: -0.02 - pulled * 0.02 };
    const { free, elbow, twist, lean } = ready < 1 ? between(along(reload, ready), tight, eased(Math.max(0, (ready - 0.7) / 0.3))) : tight;
    // Po strzale łuk szarpie do przodu i przechyla się, a przy zakładaniu strzały opada niżej.
    const kick = ready < 1 ? Math.max(0, 1 - ready / 0.3) : 0, low = ready < 1 ? Math.sin(Math.min(1, ready / 0.95) * Math.PI) : 0;
    const pose: Pose = { grip: [-0.05, 1.53 - low * 0.12, 0.66 + kick * 0.03 - low * 0.06], shaft: [-0.24, 0.97, kick * 0.22 - low * 0.12], face: [0, -kick * 0.22 + low * 0.12, 1], free: free!, elbow: elbow!, twist: twist!, lean: lean! };
    return { ...pitched(pose, up), ...(still && { feet: ARCHER, drop: 0.05 }), hand: 1, firm: true, sway: 0, fist: true };
  }
  if (kind === "gun") return { ...pitched({ grip: [-0.12, 1.47, 0.3], shaft: [0, 1, 0], face: [0.04, 0, 1], second: [-0.03, 0.32], twist: -0.35, lean: 0.06 }, up), ...feet, hand: 0, firm: true, sway: 0 };
  // Rzut: ręka cofa się nad ramieniem, a druga wskazuje cel.
  const spear = kind === "spear" || kind === "torch", pose: Pose = {
    grip: [-0.36, 1.66 + draw * 0.06, 0.16 - draw * 0.36], shaft: spear ? [0.05, 0.02, 1] : [0, 0.8, 0.5], face: spear ? [0, -1, 0.02] : [0, -0.5, 0.8], choke: spear ? 0.1 : 0,
    free: [0.16, 1.55, 0.54], twist: -0.25 - draw * 0.45, lean: -0.05 - draw * 0.12,
  };
  return { ...pitched(pose, up), ...feet, hand: 0, firm: true, sway: 0 };
}

/** Pchana rzecz: jak wysoko i jak daleko przed postacią są miejsca na prawą i lewą dłoń. */
export interface Haft { height: number; reach: readonly [number, number] }
/** Tyle od środka postaci do ściany pchanej rzeczy. Ręce są wtedy lekko ugięte. */
export const PUSH_GAP = 0.66;
/** Długość kroku przy pchaniu w metrach i jak wysoko idzie stopa. */
const TREAD = { cycle: 1.05, lift: 0.1 };
/** Pchanie i ciągnięcie: niska rzecz to ugięte kolana i pochylone plecy. `walked` to przebyta droga, `way` jej kierunek z przodu (z) i w bok (x), a `going` mówi, czy postać idzie. */
export function hauling({ height, reach }: Haft, walked: number, way: readonly [number, number], going: number): Move {
  const pull = Math.max(0, -way[1]) * going, high = Math.min(1.25, height), drop = Math.min(0.44, Math.max(0.06, (1.2 - high) * 0.52)) + pull * 0.05;
  // Biodra cofają się przy ciągnięciu, a tułów pochyla się tylko tyle, żeby dłonie sięgnęły.
  const lean = Math.min(1.25, Math.max(0.2, 0.3 + (1.2 - high) * 1.15)) - pull * 0.16, brace = -0.2 + pull * 0.32;
  const foot = (side: -1 | 1): V3 => {
    const t = (((walked / TREAD.cycle + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1, half = TREAD.cycle / 4;
    // Przez pół kroku stopa stoi na ziemi, a przez drugie pół wraca w powietrzu.
    const along = t < 0.5 ? half - t * 4 * half : -half + eased((t - 0.5) * 2) * 2 * half, up = t < 0.5 ? 0 : Math.sin((t - 0.5) * 2 * Math.PI) * TREAD.lift;
    const rest = side < 0 ? -0.2 : 0.16;
    const z = brace + along * way[1] * going + rest * (1 - going);
    // Odsunięta w tył stopa stoi na palcach, więc kostka jest wyżej.
    return [side * 0.19 + along * way[0] * going, 0.16 + up * going + Math.sin(Math.min(1.2, Math.max(0, -z - 0.32) * 4)) * 0.17, z];
  };
  return {
    grip: [-0.25, high, reach[0]], free: [0.25, high, reach[1]], lean, twist: Math.sin((walked / TREAD.cycle) * Math.PI * 2) * 0.05 * going,
    feet: [foot(-1), foot(1)], drop, open: true, hand: 0, firm: true, sway: 0,
  };
}
/** Ranny bez niczego w rękach przyciska dłoń do boku i trochę się pochyla. */
export const SORE: Move = { grip: [-0.3, 0.84, 0.08], free: [0.1, 1.04, 0.17], lean: 0.16, twist: 0.06, hand: 0, firm: false, sway: 0 };
/** Pień niesiony w objęciach. */
export const LUGGING: Move = { grip: [-0.3, 1.02, 0.4], free: [0.3, 1.02, 0.4], lean: -0.1, hand: 0, firm: false, sway: 0 };
/** Praca rękami przy ziemi: przyklęk i dłonie na zmianę. */
export function tinkering(time: number): Move {
  const a = Math.sin(time * 6.5), b = Math.cos(time * 6.5);
  return {
    grip: [-0.13 + a * 0.05, 0.62 + Math.max(0, b) * 0.08, 0.52 + a * 0.07], free: [0.12 - b * 0.04, 0.6 + Math.max(0, -b) * 0.07, 0.5 - a * 0.06], twist: a * 0.06, lean: 0.42,
    feet: [[-0.2, 0.2, -0.48], [0.22, 0.16, 0.3]], drop: 0.5, hand: 0, firm: true, sway: 0,
  };
}
const felling: Track = [
  // Siekiera siedzi w pniu, postać ją wyrywa, bierze zamach z boku i uderza.
  [0, { grip: [-0.06, 1.16, 0.5], shaft: [0.25, -0.08, 0.95], face: [0.95, -0.2, -0.25], choke: 0.34, second: [-0.26, 0], twist: 0.35, lean: 0.24, feet: WIDE, drop: 0.12 }],
  [0.14, { grip: [-0.08, 1.18, 0.46], shaft: [0.2, 0, 0.95], face: [0.95, -0.2, -0.2], choke: 0.32, second: [-0.24, 0], twist: 0.28, lean: 0.2, feet: WIDE, drop: 0.1 }],
  [0.4, { grip: [-0.34, 1.3, 0.28], shaft: [-0.75, 0.45, 0.4], face: [0.35, 0, 0.9], choke: 0.34, second: [-0.22, 0], twist: -0.35, lean: 0.05, feet: WIDE, drop: 0.05 }],
  [0.68, { grip: [-0.44, 1.52, -0.02], shaft: [-0.55, 0.6, -0.6], face: [-0.7, 0, 0.7], choke: 0.36, second: [-0.2, 0], twist: -0.85, lean: -0.08, side: -0.1, feet: WIDE, drop: 0.03 }],
  [0.88, { grip: [-0.32, 1.32, 0.36], shaft: [-0.85, 0.15, 0.5], face: [0.5, -0.1, 0.85], choke: 0.3, second: [-0.2, 0], twist: -0.25, lean: 0.1, feet: WIDE, drop: 0.08 }, "fast"],
  [1, { grip: [-0.06, 1.16, 0.5], shaft: [0.25, -0.08, 0.95], face: [0.95, -0.2, -0.25], choke: 0.34, second: [-0.26, 0], twist: 0.35, lean: 0.24, feet: WIDE, drop: 0.12 }],
];
const hammering: Track = [
  [0, { grip: [-0.12, 1, 0.5], shaft: [0.1, 0.1, 1], face: [0, -1, 0.1], free: [0.18, 0.9, 0.5], lean: 0.34, feet: READY, drop: 0.12 }],
  [0.55, { grip: [-0.28, 1.6, 0.2], shaft: [-0.05, 0.9, -0.2], face: [0, 0.2, 0.9], free: [0.18, 0.9, 0.5], twist: -0.2, lean: 0.2, feet: READY, drop: 0.1 }],
  [0.7, { grip: [-0.28, 1.62, 0.18], shaft: [-0.05, 0.85, -0.3], face: [0, 0.3, 0.85], free: [0.18, 0.9, 0.5], twist: -0.22, lean: 0.2, feet: READY, drop: 0.1 }],
  [1, { grip: [-0.12, 1, 0.5], shaft: [0.1, 0.1, 1], face: [0, -1, 0.1], free: [0.18, 0.9, 0.5], lean: 0.34, feet: READY, drop: 0.12 }, "fast"],
];
// Zamach znad głowy w coś, co stoi albo leży z przodu: `low` to wysokość dłoni przy uderzeniu, a `down` pochylenie trzonka.
const overhead = (low: number, down: number, drop: number, choke: number): Track => {
  const hit: Pose = { grip: [-0.02, low, 0.36], shaft: [0, -down, 1], face: [0, -1, -down], choke, second: [-0.2, 0], lean: 0.42, feet: WIDE, drop };
  return [
    [0, hit], [0.16, { ...hit, grip: [-0.02, low + 0.04, 0.32], lean: 0.36 }],
    [0.45, { grip: [-0.12, 1.42, 0.4], shaft: [-0.1, 0.95, 0.15], face: [0, -0.15, 0.95], choke: choke + 0.12, second: [-0.28, 0], lean: 0.05, feet: WIDE, drop: 0.05 }],
    [0.7, { grip: [-0.1, 1.86, -0.02], shaft: [-0.08, 0.3, -0.95], face: [0, 0.95, 0.3], choke: choke + 0.1, second: [-0.22, 0], lean: -0.18, feet: WIDE, drop: 0.02 }],
    [0.87, { grip: [-0.05, 1.66, 0.42], shaft: [0, 0.75, 0.65], face: [0, -0.65, 0.75], choke: choke + 0.04, second: [-0.2, 0], lean: 0.12, feet: WIDE, drop: 0.08 }, "fast"],
    [1, hit],
  ];
};
/** Piłowanie: lewa ręka trzyma kłodę, a prawa ciągnie piłę w tył i pcha w przód całym tułowiem. */
const sawing: Track = [0, 0.5, 1].map((at) => {
  const push = at === 0.5 ? 0 : 1;
  return [at, { grip: [-0.13, 1.03 - push * 0.05, 0.02 + push * 0.32], shaft: [0.02, -0.3, 1], face: [0, -1, -0.3], free: [0.3, 0.98, 0.54], twist: -0.35 + push * 0.4, lean: 0.4 + push * 0.12, feet: [[-0.24, 0.16, -0.34], [0.22, 0.16, 0.22]], drop: 0.13 }] as const;
});
const digging: Track = [
  // Wbicie, podważenie i odrzucenie ziemi na bok.
  [0, { grip: [-0.12, 1.32, 0.18], shaft: [0.05, -0.9, 0.45], face: [0, 0.45, 0.9], choke: -0.16, second: [0.42, 0], lean: 0.22, feet: READY, drop: 0.08 }],
  [0.22, { grip: [-0.1, 1.02, 0.28], shaft: [0.05, -0.9, 0.4], face: [0, 0.4, 0.9], choke: -0.16, second: [0.4, 0], lean: 0.46, feet: LUNGE, drop: 0.2 }, "fast"],
  [0.45, { grip: [-0.14, 0.92, 0.14], shaft: [0.05, -0.45, 0.9], face: [0, 0.9, 0.45], choke: -0.16, second: [0.4, 0], lean: 0.48, feet: LUNGE, drop: 0.22 }],
  [0.68, { grip: [-0.2, 1.12, 0.2], shaft: [0.75, 0, 0.7], face: [0, 1, 0], choke: -0.16, second: [0.4, 0], twist: 0.7, lean: 0.18, feet: READY, drop: 0.08 }],
  [0.78, { grip: [-0.12, 1.2, 0.26], shaft: [0.95, 0.1, 0.35], face: [0.3, 0.5, 0.8], choke: -0.16, second: [0.4, 0], twist: 0.9, lean: 0.14, feet: READY, drop: 0.06 }],
  [1, { grip: [-0.12, 1.32, 0.18], shaft: [0.05, -0.9, 0.45], face: [0, 0.45, 0.9], choke: -0.16, second: [0.42, 0], lean: 0.22, feet: READY, drop: 0.08 }],
];
/** Wciąganie liny ręka za ręką: jedna dłoń ciągnie do biodra, a druga sięga po dalszy kawałek. */
const roping: Track = [
  [0, { grip: [-0.08, 1.12, 0.64], free: [0.24, 1.02, 0.12], twist: 0.3, lean: 0.24, feet: READY, drop: 0.12, fist: true }],
  [0.22, { grip: [-0.12, 1.08, 0.46], free: [0.16, 1.24, 0.34], twist: 0.05, lean: 0.12, feet: READY, drop: 0.13, fist: true }],
  [0.5, { grip: [-0.24, 1.02, 0.12], free: [0.08, 1.12, 0.64], twist: -0.3, lean: 0.24, feet: READY, drop: 0.12, fist: true }],
  [0.72, { grip: [-0.16, 1.24, 0.34], free: [0.12, 1.08, 0.46], twist: -0.05, lean: 0.12, feet: READY, drop: 0.13, fist: true }],
  [1, { grip: [-0.08, 1.12, 0.64], free: [0.24, 1.02, 0.12], twist: 0.3, lean: 0.24, feet: READY, drop: 0.12, fist: true }],
];
/** Kręcenie korbą: prawa dłoń zatacza koło, a lewa przytrzymuje liść. */
const cranking: Track = Array.from({ length: 9 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2, up = Math.cos(angle), out = Math.sin(angle);
  return [i / 8, { grip: [-0.24, 1.02 + up * 0.17, 0.42 + out * 0.17], free: [0.2, 1.02, 0.42], twist: out * 0.12, lean: 0.16 + out * 0.07, feet: READY, drop: 0.08 - up * 0.03, fist: true }] as const;
});
/** Rozpalanie ognia: kucnięta postać trze stojący patyk między dłońmi. */
const drilling: Track = Array.from({ length: 5 }, (_, i) => {
  const rub = Math.cos((i / 4) * Math.PI * 2) * 0.07;
  return [i / 4, { grip: [-0.05, 0.66, 0.44 + rub], free: [0.06, 0.66, 0.44 - rub], shaft: [0, -1, 0.05], face: [0, 0, 1], lean: 0.5, feet: READY, drop: 0.3 }] as const;
});
/** Praca narzędziem i to, ile sekund trwa jeden ruch: rąbanie drzewa, łupanie na pieńku, przybijanie, piłowanie, kilof, młot i łopata. */
const jobs = {
  axe: { track: felling, seconds: 0.95 }, split: { track: overhead(1.02, 0.12, 0.14, 0.16), seconds: 1.25 }, hammer: { track: hammering, seconds: 0.62 }, crowbar: { track: overhead(0.7, 0.3, 0.16, 0.06), seconds: 0.95 }, saw: { track: sawing, seconds: 0.85 },
  pickaxe: { track: overhead(0.92, 0.5, 0.2, 0.06), seconds: 1.1 }, sledge: { track: overhead(0.95, 0.4, 0.2, 0.14), seconds: 1.25 }, shovel: { track: digging, seconds: 1.7 }, haul: { track: roping, seconds: 1.3 }, crank: { track: cranking, seconds: 1.1 }, drill: { track: drilling, seconds: 0.4 },
};
export type Job = keyof typeof jobs;
export const isJob = (id: string): id is Job => Object.hasOwn(jobs, id);
export const jobTime = (job: Job): number => jobs[job].seconds;
export const working = (job: Job, progress: number): Move => ({ ...along(jobs[job].track, progress), hand: 0, firm: true, sway: 0, ...((job === "haul" || job === "crank") && { fist: true as const }) });

/** Wędka czeka w obu rękach. */
const WATCH: Pose = { grip: [-0.13, 1.12, 0.36], shaft: [0.02, 0.5, 0.88], face: [0, -0.88, 0.5], second: [-0.24, 0], lean: 0.05, feet: READY, drop: 0.05 };
/** Zarzucenie wędki: zamach za ramię, wymach znad głowy i opuszczenie szczytówki. */
const casting: Track = [
  [0, WATCH],
  [0.38, { grip: [-0.26, 1.66, 0.04], shaft: [-0.12, 0.5, -0.86], face: [0, 0.86, 0.5], second: [-0.24, 0], twist: -0.4, lean: -0.14, feet: READY, drop: 0.04 }],
  [0.54, { grip: [-0.12, 1.56, 0.44], shaft: [0, 0.8, 0.6], face: [0, -0.6, 0.8], second: [-0.24, 0], twist: 0.05, lean: 0.12, feet: LUNGE, drop: 0.08 }, "fast"],
  [0.68, { grip: [-0.1, 1.28, 0.52], shaft: [0, 0.18, 1], face: [0, -1, 0.18], second: [-0.24, 0], twist: 0.15, lean: 0.22, feet: LUNGE, drop: 0.1 }],
  [1, WATCH],
];
const NET: Pose = { grip: [-0.28, 1.2, 0.24], shaft: [0, -1, 0.05], face: [0, 0.05, 1], free: [0.06, 0.98, 0.34], twist: -0.15, lean: 0.12, feet: READY, drop: 0.1 };
/** Rzut siecią: cały tułów skręca się do tyłu, a potem ręce otwierają się i sieć leci, obracając się. */
const tossing: Track = [
  [0, NET],
  [0.42, { grip: [-0.5, 1.12, -0.06], shaft: [-0.3, -1, -0.2], face: [0, -0.2, 1], free: [-0.12, 1.06, 0.36], twist: -0.95, lean: 0.12, feet: READY, drop: 0.16 }],
  [0.58, { grip: [-0.06, 1.5, 0.6], shaft: [0.1, -0.3, 0.9], face: [0, 0.9, 0.3], free: [0.42, 1.46, 0.42], twist: 0.45, lean: 0.14, feet: LUNGE, drop: 0.08, open: true }, "fast"],
  [0.78, { grip: [-0.14, 1.46, 0.62], free: [0.5, 1.4, 0.3], twist: 0.6, lean: 0.16, feet: LUNGE, drop: 0.08, open: true }],
  [1, { grip: [-0.08, 1.12, 0.62], free: [0.2, 1.05, 0.3], twist: 0.2, lean: 0.2, feet: READY, drop: 0.1, fist: true }],
];
/** Od której części rzutu spławik i sieć lecą same. */
export const RELEASE = 0.56;
/** Łowienie. `time` to sekundy od początku etapu, `progress` jego część od 0 do 1, a `pull` i `tug` mówią, czy ciągnie gracz i czy ciągnie ryba. */
export function fishingWith(tool: "fishingRod" | "castNet", phase: string, time: number, progress: number, pull: number, tug: number): Move {
  const base = { hand: 0, firm: true, sway: 0 } as const;
  if (tool === "castNet") {
    if (phase === "cast") return { ...base, ...along(tossing, progress) };
    if (phase === "haul") return { ...base, ...along(roping, (time / jobs.haul.seconds) % 1), fist: true };
    const swing = Math.sin(time * 2.2);
    return { ...base, ...NET, grip: [-0.28 - swing * 0.03, 1.2, 0.24 + swing * 0.05], twist: -0.15 + swing * 0.1 };
  }
  if (phase === "cast") return { ...base, ...along(casting, progress) };
  if (phase === "land") return { ...base, ...between(WATCH, { grip: [-0.2, 1.24, 0.3], shaft: [-0.04, 1, 0.18], face: [0, -0.18, 1], free: [0.16, 1.36, 0.56], lean: -0.06, feet: READY, drop: 0.04 }, eased(Math.min(1, progress * 1.6))) };
  if (phase !== "reel") {
    const calm = Math.sin(time * 1.4) * 0.03, nibble = phase === "bite" ? 0.1 + Math.sin(time * 13) * 0.03 : phase === "nibble" ? Math.max(0, Math.sin(time * 15)) * 0.04 : 0;
    return { ...base, ...WATCH, shaft: [0.02, 0.5 + calm - nibble, 0.88] };
  }
  // Holowanie: szczytówka idzie powoli w górę razem z tułowiem, a potem opada po żyłkę. Gdy ryba szarpie, wędka ugina się do wody.
  const pump = (0.5 - Math.cos(time * 3.4) * 0.5) * pull * (1 - tug), shake = tug * Math.sin(time * 19) * 0.05;
  const up: Pose = { grip: [-0.12, 1.3, 0.26], shaft: [0.02, 0.92, 0.36], face: [0, -0.36, 0.92], second: [-0.24, 0], lean: -0.2, feet: LUNGE, drop: 0.12 };
  const down: Pose = { grip: [-0.1 + shake, 1.16, 0.48], shaft: [shake * 2, 0.24, 0.97], face: [0, -0.97, 0.24], second: [-0.24, 0], lean: 0.2, twist: shake, feet: LUNGE, drop: 0.14 };
  return { ...base, ...between(between(WATCH, up, pump), down, tug) };
}

/** Pieczenie: kuca przy ogniu i trzyma patyk nad płomieniem, a lewą rękę opiera na kolanie. Przy kuchni stoi. */
export function roasting(time: number, high: boolean): Move {
  const calm = Math.sin(time * 1.1) * 0.02, sway = Math.sin(time * 0.7) * 0.03, base = { hand: 0, firm: true, sway: 0, face: [0, -1, 0] } as const;
  if (high) return { ...base, grip: [-0.16, 1.22, 0.36], shaft: [0.1 + sway, -0.12 + calm, 1], free: [0.3, 1, 0.12], lean: 0.12, feet: READY, drop: 0.05 };
  return { ...base, grip: [-0.2, 0.74, 0.44], shaft: [0.14 + sway, -0.1 + calm, 1], free: [0.24, 0.62, 0.36], lean: 0.3 + calm * 0.5, feet: [[-0.22, 0.16, 0.06], [0.22, 0.16, -0.2]], drop: 0.5 };
}

/** Wiosłowanie na siedząco: pióro wchodzi do wody z przodu, idzie wzdłuż prawej burty i wraca nad wodą. Bez ruchu wiosło leży na kolanach. */
export function oaring(time: number, rowing: boolean): Move {
  const seat = { hand: 0, firm: true, sway: 0, face: [0, 0, -1], feet: [[-0.13, 0.1, 0.62], [0.13, 0.1, 0.62]], drop: 0.62 } as const;
  if (!rowing) return { ...seat, grip: [-0.3, 0.74, 0.36], shaft: [-0.92, -0.1, 0.3], free: [0.1, 0.78, 0.3], lean: 0.08 };
  // Pół pętli w wodzie i pół w powietrzu. `reach` idzie od przodu do tyłu, a `lift` podnosi pióro przy powrocie.
  const turn = time * 3.6, reach = Math.cos(turn), lift = Math.max(0, -Math.sin(turn));
  return { ...seat, grip: [-0.4 - lift * 0.06, 0.72 + lift * 0.16, 0.34 + reach * 0.22], shaft: [-0.3 - lift * 0.5, -0.9 + lift * 0.45, reach * 0.42], second: [-0.42, 0], lean: 0.14 + reach * 0.12, twist: reach * 0.22 };
}

// Pływanie. Postać leży w wodzie, więc w jej układzie przód to -z do nieba i +z do dna, a y w górę to kierunek płynięcia.
/** Płynna pętla przez kolejne miejsca, bez zatrzymywania się w żadnym z nich. */
function loop(points: readonly (readonly [number, V3])[], at: number): V3 {
  const t = ((at % 1) + 1) % 1, n = points.length;
  let i = points.findIndex(([when]) => when > t) - 1;
  if (i < 0) i = n - 1;
  const [from, b] = points[i]!, [next, c] = points[(i + 1) % n]!, a = points[(i + n - 1) % n]![1], d = points[(i + 2) % n]![1], u = (t - from) / ((next <= from ? next + 1 : next) - from);
  return [0, 1, 2].map((k) => 0.5 * (2 * b[k]! + (c[k]! - a[k]!) * u + (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * u * u + (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!) * u ** 3)) as unknown as V3;
}
const mirrored = ([x, y, z]: V3): V3 => [-x, y, z];
/** Prawa ręka w kraulu: wejście przed głową, pociągnięcie pod brzuchem, wyjście przy biodrze i powrót nad wodą z wysokim łokciem. */
const CRAWL = [[0, [-0.2, 2.2, 0.02]], [0.14, [-0.21, 2.18, 0.16]], [0.3, [-0.14, 1.8, 0.52]], [0.44, [-0.1, 1.24, 0.44]], [0.56, [-0.27, 0.98, 0.14]], [0.64, [-0.36, 1, -0.12]], [0.77, [-0.46, 1.42, -0.36]], [0.89, [-0.32, 1.98, -0.24]]] as const satisfies readonly (readonly [number, V3])[];
/** Prawa ręka w żabce: ślizg, rozgarnięcie wody na boki, dłonie pod klatkę i wyprost. */
const FROG = [[0, [-0.08, 2.2, 0.04]], [0.12, [-0.13, 2.18, 0.05]], [0.28, [-0.58, 1.95, 0.12]], [0.42, [-0.46, 1.45, 0.4]], [0.54, [-0.12, 1.34, 0.4]], [0.7, [-0.07, 1.8, 0.28]], [0.84, [-0.07, 2.14, 0.09]]] as const satisfies readonly (readonly [number, V3])[];
/** Nogi w żabce: wyprost, podciągnięcie pięt, kopnięcie na boki i złączenie. */
const KICK = [[0, [0.05, 0.05, 0.03]], [0.3, [0.05, 0.08, 0.03]], [0.5, [-0.75, 1.75, 0.35]], [0.62, [-0.8, 1.9, 0.6]], [0.74, [-0.15, 0.4, 0.55]], [0.86, [0.05, 0.05, 0.1]]] as const satisfies readonly (readonly [number, V3])[];
/** Nożyce: `turn` to faza jednej nogi. */
const flutter = (turn: number, size: number): V3 => [Math.sin(turn) * size, 0.12 + Math.max(0, Math.sin(turn + 1.1)) * size * 1.5, 0.03];

export type Stroke = "crawl" | "frog" | "fins" | "tread" | "hover";
/** Ile faz `swim` mija w jednym pełnym ruchu. */
export const STROKE = 9;
/** Kraul na powierzchni, żabka pod wodą, nożyce w płetwach i utrzymywanie się w miejscu. */
export function swimming(stroke: Stroke, phase: number): Move {
  const p = phase / STROKE, turn = p * Math.PI * 2, base = { hand: 0, firm: true, sway: 0, open: true } as const;
  if (stroke === "crawl") {
    // Bark ręki, która wraca nad wodą, unosi się, a co drugi obrót głowa odwraca się po wdech.
    const roll = Math.sin(turn - 0.53 * Math.PI * 2), breath = Math.max(0, Math.sin(turn - 0.55 * Math.PI * 2)) * (Math.floor(p) % 2 === 0 ? 1 : 0);
    return { ...base, grip: loop(CRAWL, p), free: mirrored(loop(CRAWL, p + 0.5)), twist: -roll * 0.42, legs: [flutter(turn * 3, 0.24), flutter(turn * 3 + Math.PI, 0.24)], head: [0.5 - breath * 0.25, roll * 0.42 - breath * 1.05] };
  }
  if (stroke === "frog") {
    const right = loop(FROG, p), [thigh, knee, out] = loop(KICK, p), pull = Math.max(0, Math.sin(turn - 0.18 * Math.PI * 2)), leg: V3 = [thigh, Math.max(0, knee), out];
    return { ...base, grip: right, free: mirrored(right), lean: -pull * 0.22, legs: [leg, leg], head: [0.55 + pull * 0.15, 0] };
  }
  if (stroke === "fins") {
    // Ręce prowadzą, a pracują długie nożyce z bioder.
    const drift = Math.sin(turn) * 0.03;
    return { ...base, grip: [-0.08, 2.18, 0.06 + drift], free: [0.08, 2.18, 0.06 - drift], twist: Math.sin(turn * 2) * 0.12, legs: [flutter(turn * 2, 0.38), flutter(turn * 2 + Math.PI, 0.38)], head: [0.55, 0] };
  }
  // Pionowo w wodzie: dłonie zataczają ósemki, a nogi kręcą na zmianę.
  const calm = stroke === "hover" ? 0.7 : 1, sweep = Math.sin(turn * 2), side = Math.cos(turn * 2), leg = (at: number): V3 => [-0.55 + Math.sin(at) * 0.35 * calm, 0.85 + Math.cos(at) * 0.5 * calm, 0.22 + Math.cos(at) * 0.12];
  return { ...base, grip: [-0.5 - sweep * 0.14, 1.32 + side * 0.05, 0.3 - sweep * 0.04], free: [0.5 + sweep * 0.14, 1.32 + side * 0.05, 0.3 - sweep * 0.04], legs: [leg(turn * 2), leg(turn * 2 + Math.PI)], head: [0.12, 0] };
}

/** Sen na prawym boku, skulony: kolana podciągnięte, plecy zgięte, prawa dłoń pod policzkiem, a lewa przy piersi. Liczone na stojąco, kładzie dopiero widok. */
export function sleeping(time: number): Move {
  const breath = Math.sin(time * 1.7);
  return { hand: 0, firm: true, sway: 0, lean: 0.62 + breath * 0.025, grip: [-0.1, 1.42, 0.42], free: [-0.04, 1.14 + breath * 0.012, 0.46], legs: [[-1.2, 1.65, 0], [-1.5, 1.9, 0]], head: [-0.22, 0] };
}
