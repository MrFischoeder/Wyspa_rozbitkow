import type { ItemId } from "./items";
import type { CreatureId } from "./creatures";
import { zoneAt } from "./zones";

// Osada tubylców na Wyspie Ognia: kto w niej mieszka, co mówi i jak zdobywa się jej zaufanie.

/** Świecący Las. Na całej tej wyspie nie wolno budować. */
export const VILLAGE_ZONE = 19;
export const TRIBE_ISLAND = 6;

/** Na wyspie tubylców nie wolno niczego budować. */
export const isTribal = (zone: number) => zoneAt(zone).island === TRIBE_ISLAND;

export type FolkKind = Extract<CreatureId, "villager" | "villagerWoman" | "villageChild" | "warrior" | "chief">;
export type Role = "chief" | "warrior" | "cook" | "fisher" | "weaver" | "gardener" | "woodcutter" | "sexton" | "child";
export interface Person { name: string; kind: FolkKind; role: Role; /** Numer chaty. */ hut: number }

/** Mieszkańcy. Numery są w zapisie (kto jest ranny), więc nowych dopisuj na końcu. */
export const people: readonly Person[] = [
  { name: "Wódz Bonawentura", kind: "chief", role: "chief", hut: 0 },
  { name: "Kacper", kind: "warrior", role: "warrior", hut: 1 },
  { name: "Melchior", kind: "warrior", role: "warrior", hut: 1 },
  { name: "Baltazar", kind: "warrior", role: "warrior", hut: 2 },
  { name: "Gerwazy", kind: "warrior", role: "warrior", hut: 2 },
  { name: "Jadwiga", kind: "villagerWoman", role: "cook", hut: 3 },
  { name: "Kunegunda", kind: "villagerWoman", role: "cook", hut: 4 },
  { name: "Szymon", kind: "villager", role: "fisher", hut: 3 },
  { name: "Andrzej", kind: "villager", role: "fisher", hut: 5 },
  { name: "Weronika", kind: "villagerWoman", role: "weaver", hut: 5 },
  { name: "Izydor", kind: "villager", role: "gardener", hut: 6 },
  { name: "Józef", kind: "villager", role: "woodcutter", hut: 7 },
  { name: "Scholastyka", kind: "villagerWoman", role: "sexton", hut: 7 },
  { name: "Jasiek", kind: "villageChild", role: "child", hut: 6 },
  { name: "Hania", kind: "villageChild", role: "child", hut: 4 },
];
export const roles: Record<Role, string> = { chief: "wódz", warrior: "strażnik osady", cook: "gotuje dla wszystkich", fisher: "łowi ryby", weaver: "plecie i tka", gardener: "uprawia ogród", woodcutter: "rąbie drewno", sexton: "dogląda ruin kościoła", child: "dziecko z osady" };

export const TRIBE = {
  /** Zaufanie od 0 do `most`. Od `friend` gracz jest przyjacielem osady. */
  most: 100, friend: 40,
  /** Za pierwsze przywitanie. */
  greeting: 10,
  /** Ile minut trwa rozmowa albo wręczenie daru, jako wysiłek. */
  work: 2,
} as const;
/** Dary i ile zaufania dają. Osada przyjmuje jeden dziennie. */
export const gifts: Partial<Record<ItemId, number>> = { pearl: 25, gold: 6, medkit: 20, cookedLobster: 14, roast: 14, smokedMeat: 12, smokedFish: 12, jam: 12, cookedFish: 10, roastMeat: 10, hide: 10, canvas: 12, rope: 6, salt: 6, metal: 10, mango: 5, banana: 5, pineapple: 6 };
/** Czym można przeprosić po napaści: jeden z tych zestawów na kamieniu darów. */
export const amends: readonly Partial<Record<ItemId, number>>[] = [{ pearl: 4 }, { gold: 20 }];

/** Pierwsze słowa, gdy gracz się wita. */
export const welcome = "Szczęść Boże, przybyszu! Nie dziw się naszej mowie. Dawno temu przypłynęli tu misjonarze z Polski i nas nauczyli.";
/** Co mówią, każdy po kolei. Wspólne wątki i osobne dla zajęcia. */
export const lines: Record<Role | "all" | "friend", readonly string[]> = {
  all: [
    "Na naszej wyspie nie stawiaj domów. Góra nie lubi, gdy ktoś wbija w nią pale.",
    "Kościół zbudował ojciec Wawrzyniec. Runął, kiedy Góra pierwszy raz się rozgniewała.",
    "Gdy ziemia drży, chowamy się w chatach. Ty też szukaj dachu.",
    "Strzeż się ludzi w długich łodziach. To nie my. Oni nie rozmawiają.",
    "Nieś broń na plecach, a nie w ręce, to każdy ci tu poda dłoń.",
  ],
  friend: ["Dobrze cię widzieć, przyjacielu. Usiądź z nami przy ogniu.", "Dla przyjaciół zawsze znajdzie się miska gulaszu."],
  chief: ["Jestem wodzem, bo najdłużej pamiętam. Pamiętam nawet organy w kościele.", "Kto przynosi dary, ten przynosi pokój. Perły cieszą nas najbardziej."],
  warrior: ["Mam cię na oku. Bez urazy, taka robota.", "W tym lesie są wielkie pająki. Czują drgania ziemi, więc stąpaj cicho."],
  cook: ["Garnek wisi od świtu. Kto pracuje, ten je.", "Homara wystarczy upiec. Rybę lepiej uwędzić, dłużej postoi."],
  fisher: ["Rano biorą najlepiej. Na klatkę załóż przynętę, inaczej homar nawet nie spojrzy.", "Sieć po sztormie zawsze jest do naprawy."],
  weaver: ["Z trzciny plecie się szybciej, ale płótno trzyma dłużej.", "Tę chustę mam jeszcze po babce. Uczyła ją siostra Klara."],
  gardener: ["Ziemia pod wulkanem jest najlepsza na świecie. Byle nie za gorąca.", "Bataty podlewaj co dzień, a podziękują."],
  woodcutter: ["Wielkie grzyby rąbie się lekko, ale palą się marnie.", "Dobra siekiera to ostra siekiera. Kamień masz?"],
  child: ["Berek! Goń mnie dookoła ognia!", "Wódz mówi, że w kraterze mieszka olbrzym i chrapie. Dlatego trzęsie się ziemia.", "Wczoraj w trawie był wąż. Zwinięty! Uciekaliśmy aż do bramy."],
  sexton: ["Zamiatam tu co rano. Dachu nie ma, ale podłoga ma być czysta.", "Dzwon spadł, a wciąż czasem dzwoni. Przed drżeniem ziemi."],
};
