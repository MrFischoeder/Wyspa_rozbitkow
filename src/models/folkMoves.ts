// Ruchy mieszkańców osady, pracowników, kanibali i umarłych: kąty barków, łokci, kolan i tułowia. Same liczby, bez Three.js.
// Kości nie ma: każdy róg modelu wie, do której kończyny należy (`people.ts`), a kąty składa shader w `creatureView.ts`.

export type FolkJob = "chop" | "split" | "saw" | "hammer" | "hoe" | "stir" | "weave" | "fish" | "haul" | "carry";
/** Numery narzędzi wbudowanych w model. Widać tylko to, które jest teraz w użyciu, a broń (`ARMS`) zawsze. */
export const KIT = { none: 0, axe: 1, hammer: 2, saw: 3, shovel: 4, log: 5, stick: 6, rod: 7 } as const;
export const ARMS = 9;
/** O tyle obrócona w dłoni jest wbudowana broń, żeby przy zwykłym trzymaniu stała pionowo. */
export const HELD = { shoulder: -0.5, elbow: -0.75 } as const;

export interface FolkPose {
  /** Bark i łokieć: ujemne unoszą rękę do przodu. */
  right: readonly [number, number];
  left: readonly [number, number];
  /** Ręce schodzą się do środka. */
  inward: readonly [number, number];
  /** Pochylenie, skręt w lewo i ugięcie nóg od 0 do 1. */
  pitch: number;
  twist: number;
  crouch: number;
  /** Jak wysoko celuje trzonek: 0 to poziomo do przodu, a pół pi pionowo w górę. */
  aim: number;
  kit: number;
  /** Krok: faza i siła. */
  stride: number;
  pace: number;
}
export interface FolkState {
  armed: boolean;
  /** Broń to włócznia, więc kłuje, a nie rąbie. */
  stabs?: boolean;
  /** Ręce wyciągnięte jak u zombi. */
  reach: boolean;
  speed: number;
  stride: number;
  job?: FolkJob | undefined;
  /** Cios od 0 do 1 i gotowość do walki. */
  lunge: number;
  fierce: boolean;
  /** Sekundy, do oddychania. */
  now: number;
  still: boolean;
}

const smooth = (t: number) => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };
/** Zamach: chwila po uderzeniu, uniesienie, zawieszenie i szybki cios w dół. */
const heave = (p: number) => (p < 0.15 ? 0 : p < 0.62 ? smooth((p - 0.15) / 0.47) : p < 0.74 ? 1 : 1 - ((p - 0.74) / 0.26) ** 2);
/** Praca trwa `stride / WORK_BEAT` sekund. */
export const WORK_BEAT = 4.2;
export const jobSpan = { chop: 1.2, split: 1.4, saw: 0.95, hammer: 0.7, hoe: 1.3, stir: 1.7, weave: 1.2, fish: 6, haul: 1.6, carry: 1 } satisfies Record<FolkJob, number>;
/** Chwila ruchu od 0 do 1. */
export const jobPhase = (job: FolkJob, stride: number): number => (((stride / WORK_BEAT / jobSpan[job]) % 1) + 1) % 1;

const REST: FolkPose = { right: [0, -0.2], left: [0, -0.2], inward: [0, 0], pitch: 0, twist: 0, crouch: 0, aim: 0, kit: KIT.none, stride: 0, pace: 0 };

function jobPose(job: FolkJob, stride: number): Partial<FolkPose> {
  const p = jobPhase(job, stride), up = heave(p), wave = Math.sin(p * Math.PI * 2), cosine = Math.cos(p * Math.PI * 2);
  switch (job) {
    case "chop": return { right: [-1.1 - up * 1.35, -0.3 - up * 0.95], left: [-1 - up * 1.3, -0.4 - up * 0.95], inward: [0.42, 0.5], pitch: 0.3 - up * 0.42, twist: 0.25 - up * 0.75, crouch: 0.22 * (1 - up), aim: -0.05 + up * 2, kit: KIT.axe };
    case "split": return { right: [-0.85 - up * 1.55, -0.25 - up * 1.1], left: [-0.8 - up * 1.45, -0.3 - up * 1.1], inward: [0.42, 0.42], pitch: 0.5 - up * 0.65, crouch: 0.4 * (1 - up), aim: -0.15 + up * 2.3, kit: KIT.axe };
    case "saw": return { right: [-0.55 - wave * 0.4, -1.05 + wave * 0.45], left: [-0.95, -0.45], inward: [0.12, 0.05], pitch: 0.42 + wave * 0.07, twist: wave * 0.2, crouch: 0.35, aim: -0.22, kit: KIT.saw };
    case "hammer": return { right: [-0.75 - up * 1, -0.5 - up * 0.9], left: [-0.75, -0.6], inward: [0.2, 0.25], pitch: 0.34 - up * 0.08, twist: -up * 0.15, crouch: 0.2, aim: -0.1 + up * 1.7, kit: KIT.hammer };
    case "hoe": return { right: [-0.65 - up * 1.1, -0.35 - up * 0.65], left: [-0.85 - up * 1.05, -0.2 - up * 0.6], inward: [0.35, 0.4], pitch: 0.5 - up * 0.4, crouch: 0.25 * (1 - up), aim: -0.75 + up * 1.7, kit: KIT.shovel };
    case "stir": return { right: [-0.85 + wave * 0.12, -0.6 - wave * 0.1], left: [-0.3, -0.9], inward: [0.25 + cosine * 0.22, 0.1], pitch: 0.28, twist: cosine * 0.08, crouch: 0.12, aim: -1.1, kit: KIT.stick };
    case "weave": return { right: [-0.75 + wave * 0.16, -0.8 - cosine * 0.2], left: [-0.75 - wave * 0.16, -0.8 + cosine * 0.2], inward: [0.25 + cosine * 0.12, 0.25 - cosine * 0.12], pitch: 0.24, twist: wave * 0.06, crouch: 0.15 };
    // Przez większość czasu czeka, a potem podcina.
    case "fish": { const tug = p > 0.86 ? Math.sin(((p - 0.86) / 0.14) * Math.PI) : 0; return { right: [-0.7 - tug * 0.5, -0.65 - tug * 0.4], left: [-0.75 - tug * 0.5, -0.45 - tug * 0.5], inward: [0.35, 0.4], pitch: 0.06 - tug * 0.25, crouch: 0.08, aim: 0.5 + wave * 0.04 + tug * 0.6, kit: KIT.rod }; }
    // Ciągnie linę ręka za ręką.
    case "haul": return { right: [-0.95 + wave * 0.35, -0.55 - wave * 0.45], left: [-0.95 - wave * 0.35, -0.55 + wave * 0.45], inward: [0.35, 0.35], pitch: 0.38, twist: wave * 0.16, crouch: 0.35 };
    case "carry": return { right: [-0.55, -1.05], left: [-0.55, -1.05], inward: [0.1, 0.1], pitch: -0.08, kit: KIT.log };
  }
}

export function folkPose({ armed, stabs, reach, speed, stride, job, lunge, fierce, now, still }: FolkState): FolkPose {
  const pace = Math.min(1, speed / 0.8), run = smooth((speed - 1.9) / 1.6), wave = Math.sin(stride) * pace, breath = still ? 0 : Math.sin(now * 1.8) * 0.02;
  if (job && job !== "carry") return { ...REST, ...jobPose(job, stride) };
  const swing = 0.5 + run * 0.25, bend = -0.22 - pace * 0.15 - run * 0.85, pitch = breath + run * 0.16;
  let pose: FolkPose = { ...REST, right: [wave * swing + breath, bend], left: [-wave * swing + breath, bend], pitch, twist: wave * 0.14, stride, pace, aim: Math.PI / 2 };
  if (armed) pose = { ...pose, right: [HELD.shoulder + wave * 0.12, HELD.elbow + breath], aim: Math.PI / 2 - run * 0.9 - pace * 0.12 };
  if (reach) pose = { ...pose, right: [-1.32 + wave * 0.1 + breath, -0.12], left: [-1.18 - wave * 0.1 - breath, -0.2], inward: [0.08, 0.02], pitch: 0.1 + breath, twist: wave * 0.2 };
  if (job === "carry") pose = { ...pose, ...jobPose(job, stride), twist: wave * 0.05 };
  if (fierce && armed) pose = { ...pose, right: [-0.75 + wave * 0.12, -0.95], left: [-0.7, -0.8], inward: [0, 0.35], pitch: pitch + 0.12, crouch: 0.15 * (1 - pace), aim: 0.55 };
  if (lunge > 0) {
    // Cofnięcie broni, a potem cios z całego tułowia.
    const back = lunge < 0.55 ? smooth(lunge / 0.55) : 1 - smooth((lunge - 0.55) / 0.2);
    if (stabs) return { ...pose, right: [0.25 * back - 1.05 * (1 - back), -1.5 * back - 0.25 * (1 - back)], left: [-0.95, -0.35 - back * 0.3], inward: [0.15, 0.45], pitch: 0.4 - back * 0.35, twist: 0.35 - back * 0.85, crouch: 0.25, aim: -0.05 };
    pose = armed
      ? { ...pose, right: [-1.15 - back * 1.15, -0.15 - back * 1.1], left: [-0.8, -0.7], inward: [0.2, 0.3], pitch: 0.4 - back * 0.5, twist: 0.4 - back * 0.9, crouch: 0.2, aim: -0.1 + back * 1.5 }
      : { ...pose, right: [-1.3 - back * 0.9, -0.1 - back * 0.7], left: [-1.3 - back * 0.7, -0.1 - back * 0.7], inward: [0.25, 0.25], pitch: 0.35 - back * 0.45 };
  }
  return pose;
}
/** O ile obrócić rzecz w dłoni, żeby trzonek celował tam, gdzie ma. */
export const gripTilt = ({ right, pitch, aim, kit }: FolkPose, weapon: boolean): number => (weapon && kit === KIT.none ? Math.PI / 2 + HELD.shoulder + HELD.elbow : 0) - aim - right[0] - right[1] - pitch;
