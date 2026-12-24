// Postacie do wyboru na początku gry. Różnią się tylko wyglądem.

export const looks = {
  bearded: { name: "Kapitan", about: "Broda i lniana koszula" },
  sailor: { name: "Żeglarz", about: "Krótkie włosy i granatowa koszulka" },
  curly: { name: "Podróżniczka", about: "Blond loki i niebieska koszula" },
  doctor: { name: "Lekarka", about: "Czarny warkocz i czerwona koszula" },
} as const;
export type LookId = keyof typeof looks;
export const lookIds = Object.keys(looks) as LookId[];
export const isLook = (id: unknown): id is LookId => typeof id === "string" && Object.hasOwn(looks, id);
