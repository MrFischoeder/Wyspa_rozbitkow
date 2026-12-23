import type { CreatureId } from "./creatures";

/** Zajęcia, które potrafią wolni ludzie. */
export type Trade = "garden" | "traps" | "wood" | "cook" | "craft";
/** Na czym się zna: „najlepiej zna się na …”. */
export const trades: Record<Trade, string> = { garden: "ogrodzie", traps: "pułapkach i sieciach", wood: "rąbaniu drewna", cook: "gotowaniu", craft: "pracy w warsztacie" };
export interface Captive {
  name: string;
  kind: Extract<CreatureId, "villager" | "villagerWoman">;
  /** W tym jest najlepszy. */
  skill: Trade;
  /** Okup w złotych monetach. */
  price: number;
  /** Co mówi w zagrodzie i zaraz po uwolnieniu. */
  plea: string;
  thanks: string;
}

/**
 * Jeńcy, których osada odbiła ludziom z długich łodzi albo złapała na swojej ziemi. Numery są w zapisie, więc nowych dopisuj na końcu.
 * Na początku w zagrodzie jest dwoje, a następni trafiają do niej z czasem.
 */
export const captives: readonly Captive[] = [
  { name: "Tomasz", kind: "villager", skill: "wood", price: 30, plea: "Ścinałem drzewa po złej stronie strumienia. Dla nich to był święty gaj, a ja nie wiedziałem.", thanks: "Jestem wolny? Nie zapomnę ci tego. Daj mi siekierę, dach i miskę, a drewna ci nie zabraknie." },
  { name: "Marianna", kind: "villagerWoman", skill: "garden", price: 35, plea: "Moja wioska spłonęła, kiedy przypłynęły długie łodzie. Tu przynajmniej karmią, ale nie wypuszczą mnie bez okupu.", thanks: "Bogu dzięki! Mam rękę do roślin. Jeśli masz grządki, chętnie przy nich zostanę." },
  { name: "Florian", kind: "villager", skill: "traps", price: 40, plea: "Podkradałem homary z ich klatek. Wstyd mi, ale głód był większy.", thanks: "Od dziś łowię uczciwie. Pokaż mi swoje pułapki, a żadna nie będzie stała pusta." },
  { name: "Urszula", kind: "villagerWoman", skill: "cook", price: 45, plea: "Gotowałam na długiej łodzi, bo mnie zmusili. Osada zatopiła łódź, a mnie wzięła za jedną z nich.", thanks: "Wreszcie ktoś mnie wysłuchał. Daj mi garnek i ogień, a zobaczysz, co potrafię." },
  { name: "Walenty", kind: "villager", skill: "craft", price: 55, plea: "Naprawiałem im łodzie. Teraz nie wiedzą, czy mnie trzymać, czy wypuścić.", thanks: "Dobra robota za dobrą strawę, to uczciwa umowa. Przy warsztacie nie będę się nudzić." },
];
export const CAPTIVES = {
  /** Tyle osób jest w zagrodzie na początku, a następna pojawia się co tyle dni. */
  first: 2, every: 8,
};
