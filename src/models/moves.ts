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
}
export interface Move extends Pose {
  /** Ręka, która trzyma: 0 to prawa, 1 to lewa. */
  hand: 0 | 1;
  /** Miejsca liczone od ziemi, a nie od klatki piersiowej, która kołysze się w biegu. */
  firm: boolean;
  /** Ile z naturalnego machania ręką zostaje przy chodzeniu. */
  sway: number;
}

const mixed = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const eased = (t: number) => t * t * (3 - 2 * t);
/** Klatka między dwiema klatkami. Czego nie ma w jednej, to bierze się z drugiej. */
export function between(a: Pose, b: Pose, t: number): Pose {
  const place = <T,>(x: T | undefined, y: T | undefined, mix: (x: T, y: T) => T) => (x === undefined || y === undefined ? {} : { value: mix(x, y) }).value ?? (t < 0.5 ? x ?? y : y ?? x);
  const spot = (x?: V3, y?: V3) => place(x, y, (p, q) => mixed(p, q, t)), number = (x = 0, y = 0) => x + (y - x) * t;
  const next: Pose = { twist: number(a.twist, b.twist), lean: number(a.lean, b.lean), side: number(a.side, b.side), drop: number(a.drop, b.drop), choke: number(a.choke, b.choke) };
  for (const key of ["grip", "shaft", "face", "free"] as const) { const value = spot(a[key], b[key]); if (value) next[key] = value; }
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

type Kind = "small" | "axe" | "club" | "sledge" | "spear" | "bow" | "gun" | "torch" | "flashlight";
const kinds: Record<string, Kind> = {
  axe: "axe", knife: "small", stone: "small", stick: "small", obsidianClub: "club", sledge: "sledge", spear: "spear", harpoon: "spear",
  bow: "bow", crossbow: "gun", speargun: "gun", torch: "torch", flashlight: "flashlight",
};
/** Łuk trzyma się w lewej ręce, bo prawa ciągnie cięciwę. Światło też, żeby prawa była wolna. */
const LEFT = new Set<Kind>(["bow", "torch", "flashlight"]);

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
};
/** Trzymana rzecz przy staniu i chodzeniu. `going` i `hurry` idą od 0 do 1: krok i to, ile w nim biegu. */
export function carrying(id: string, going: number, hurry: number): Move | null {
  const kind = kinds[id];
  if (!kind) return null;
  const { stand, walk, run, sway } = carries[kind];
  return { ...between(between(stand, walk, going), run, hurry), hand: LEFT.has(kind) ? 1 : 0, firm: false, sway: (sway[0] + (sway[1] - sway[0]) * hurry) * going };
}

const READY = [[-0.21, 0.16, -0.3], [0.2, 0.16, 0.24]] as const, LUNGE = [[-0.21, 0.16, -0.42], [0.18, 0.16, 0.42]] as const, WIDE = [[-0.3, 0.16, -0.12], [0.3, 0.16, 0.12]] as const;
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
/** Celowanie. `draw` to naciąg od 0 do 1, a `up` to kąt w górę. */
export function aimingWith(id: string, draw: number, up: number, still: boolean): Move {
  const kind = kinds[id], feet = still ? { feet: READY, drop: 0.05 } : {};
  if (kind === "bow") {
    // Lewa ręka odpycha łuk, prawa ciągnie cięciwę do policzka, a postać stoi bokiem.
    const pose = { grip: [0.08, 1.53, 0.66] as V3, shaft: [-0.28, 0.96, 0] as V3, face: [0, 0, 1] as V3, free: [0.05, 1.53, 0.45 - draw * 0.3] as V3, twist: -0.75 - draw * 0.15, lean: -0.02 };
    return { ...pitched(pose, up), ...feet, hand: 1, firm: true, sway: 0 };
  }
  if (kind === "gun") return { ...pitched({ grip: [-0.12, 1.47, 0.3], shaft: [0, 1, 0], face: [0.04, 0, 1], second: [-0.03, 0.32], twist: -0.35, lean: 0.06 }, up), ...feet, hand: 0, firm: true, sway: 0 };
  // Rzut: ręka cofa się nad ramieniem, a druga wskazuje cel.
  const spear = kind === "spear" || kind === "torch", pose: Pose = {
    grip: [-0.36, 1.66 + draw * 0.06, 0.16 - draw * 0.36], shaft: spear ? [0.05, 0.02, 1] : [0, 0.8, 0.5], face: spear ? [0, -1, 0.02] : [0, -0.5, 0.8], choke: spear ? 0.1 : 0,
    free: [0.16, 1.55, 0.54], twist: -0.25 - draw * 0.45, lean: -0.05 - draw * 0.12,
  };
  return { ...pitched(pose, up), ...feet, hand: 0, firm: true, sway: 0 };
}

/** Obie ręce na rzeczy, którą postać pcha. */
export const PUSHING: Move = { grip: [-0.24, 1.3, 0.56], free: [0.24, 1.3, 0.56], lean: 0.38, open: true, hand: 0, firm: false, sway: 0 };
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
/** Rąbanie drzewa i przybijanie. */
export const working = (job: "axe" | "hammer", progress: number): Move => ({ ...along(job === "axe" ? felling : hammering, progress), hand: 0, firm: true, sway: 0 });
