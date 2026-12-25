import type { NodeKind } from "./nodes";

/** Wrak na lądzie: rozbity samolot, kuter albo frachtowiec wyrzucony na plażę albo kontener. */
export type HulkKind = "plane" | "ship" | "freighter" | "container";

export interface Hulk {
  name: string;
  kind: HulkKind;
  /** Heks, na którym leży. Dokładne miejsce wynika z seeda. */
  zone: number;
  /** Co leży obok niego. */
  loot: readonly NodeKind[];
  /** Ile stalowych segmentów na maszt da się z niego odkręcić. Tylko poza pierwszą wyspą. */
  girders?: number;
  /** Rzadkie części dołożone później. `scatterField` rozstawia je na samym końcu, więc numery innych rzeczy się nie zmieniają. */
  spare?: readonly NodeKind[];
}
/** Ile segmentów masztu leży przy wraku. */
export const steelAt = ({ girders = 0, spare = [] }: Hulk) => girders + spare.filter((one) => one === "mastPart").length;

/** Płótno i silniki zostają na swoich wyspach (Fortów i Bunkrów), więc tu ich nie ma. Kolejność i łupy ustalają numery rzeczy zapisane w grze, więc na danym heksie nowe dopisuj na końcu. */
export const hulks: readonly Hulk[] = [
  { name: "Rozbity samolot", kind: "plane", zone: 3, loot: ["shipBox", "suitcase", "suitcase", "suitcase", "crate", "batteryBox"], spare: ["wreckRadio", "batteryBox"] },
  { name: "Kontener", kind: "container", zone: 2, loot: ["shipBox", "suitcase"] },
  { name: "Kontener", kind: "container", zone: 4, loot: ["shipBox", "shipBox"] },
  { name: "Wrak kutra", kind: "ship", zone: 5, loot: ["shipBox", "shipBox", "barrel", "barrel", "crate"], spare: ["batteryBox"] },
  { name: "Wrak frachtowca", kind: "freighter", zone: 8, loot: ["shipBox", "shipBox", "barrel", "crate", "barrel"], girders: 2, spare: ["mastPart", "wreckEngine"] },
  { name: "Rozbity samolot", kind: "plane", zone: 9, loot: ["suitcase", "suitcase", "crate", "crate", "shipBox", "batteryBox"], spare: ["wreckRadio", "wreckEngine"] },
  { name: "Kontener", kind: "container", zone: 13, loot: ["shipBox", "barrel"], girders: 1, spare: ["mastPart"] },
  { name: "Kontener", kind: "container", zone: 14, loot: ["crate", "shipBox"], girders: 1, spare: ["mastPart"] },
  { name: "Wrak kutra", kind: "ship", zone: 16, loot: ["shipBox", "barrel", "barrel", "crate"], girders: 1, spare: ["mastPart", "batteryBox"] },
  { name: "Kontener", kind: "container", zone: 16, loot: ["shipBox", "suitcase"], spare: ["mastPart"] },
  { name: "Kontener", kind: "container", zone: 20, loot: ["shipBox", "barrel"], girders: 1 },
  { name: "Rozbity samolot", kind: "plane", zone: 22, loot: ["suitcase", "suitcase", "crate", "shipBox"], spare: ["wreckRadio", "batteryBox"] },
  // Na terenach, które mają tylko większe wyspy.
  { name: "Kontener", kind: "container", zone: 27, loot: ["shipBox", "suitcase"] },
  { name: "Wrak kutra", kind: "ship", zone: 31, loot: ["shipBox", "barrel", "crate"] },
  { name: "Wrak kutra", kind: "ship", zone: 36, loot: ["shipBox", "barrel", "suitcase"] },
  { name: "Rozbity samolot", kind: "plane", zone: 37, loot: ["suitcase", "crate", "shipBox"], spare: ["batteryBox"] },
  { name: "Rozbity samolot", kind: "plane", zone: 40, loot: ["suitcase", "suitcase", "shipBox"] },
  { name: "Kontener", kind: "container", zone: 48, loot: ["shipBox", "barrel"] },
];

/**
 * Dodatkowe statki do zwiedzania, tylko w nowych światach (`isSplit`). `scatterField` stawia je na samym końcu, więc numery innych rzeczy się nie zmieniają.
 * Nie ma w nich ani masztu, ani silnika: po nie dalej trzeba płynąć tam, gdzie zawsze.
 */
export const strandings: readonly Hulk[] = [
  { name: "Wrak kutra", kind: "ship", zone: 24, loot: ["shipBox", "barrel", "suitcase"] },
  { name: "Wrak frachtowca", kind: "freighter", zone: 39, loot: ["shipBox", "shipBox", "barrel", "crate"] },
  { name: "Wrak kutra", kind: "ship", zone: 42, loot: ["shipBox", "shipBox", "crate"] },
  { name: "Wrak kutra", kind: "ship", zone: 45, loot: ["shipBox", "barrel", "suitcase"] },
  { name: "Wrak frachtowca", kind: "freighter", zone: 48, loot: ["shipBox", "shipBox", "barrel", "suitcase"] },
];

/** Tereny, na których przy statku leży sprężarka nurków. `scatterField` kładzie ją na samym końcu. */
export const DIVERS: readonly number[] = [5, 8, 16, 39, 45];

/** Wraki, które naprawdę leżą na wyspach. Kontenery przynosi teraz sztorm (`crates.ts`), a z dawnych zostały tylko segmenty masztu. */
export const standing = hulks.filter(({ kind }) => kind !== "container");
export const isHulk = (kind: string): kind is HulkKind => kind === "plane" || kind === "ship" || kind === "freighter" || kind === "container";
/** Statki leżą przy samej wodzie i widać je z daleka. */
export const isStranded = (kind: string) => kind === "ship" || kind === "freighter";
export const hulkName = (zone: number, kind: string) => [...hulks, ...strandings].find((hulk) => hulk.zone === zone && hulk.kind === kind)?.name ?? "Wrak";
