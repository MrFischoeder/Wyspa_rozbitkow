import type { ItemId } from "./items";

/** Liczby do balansu, które nie należą do konkretnego przedmiotu, strefy ani pogody. */
export const MAX_STAT = 100;
/** Ile miejsc na rzeczy ma gracz: w kieszeniach i dodatkowo w plecaku. */
/** `belt`: tyle miejsc przy pasie zostaje, gdy na plecach zamiast plecaka są butle. */
export const SLOTS = { pockets: 24, belt: 4 };
/** Na czas testów gry każda rzecz układa się co najmniej po tyle sztuk (życzenie właściciela), a `SLOTS.pockets` to 24 zamiast 12. Zero przywraca `stack` z `items.ts`, które później trzeba zbalansować według wielkości rzeczy. */
export const TRIAL = { stack: 20 };

export const START = {
  zone: 0,
  items: [
    { id: "coconut", quantity: 2 },
    { id: "stick", quantity: 3 },
    // Kompas ma w kieszeni każdy rozbitek, także następny po śmierci poprzednika.
    { id: "compass", quantity: 1 },
    // Największy plecak dostaje każdy rozbitek, nowy i kolejny (życzenie właściciela).
    { id: "hidePack", quantity: 1 },
  ] satisfies { id: ItemId; quantity: number }[],
};

/** Zegar w minutach od północy. Płynie sam przez całą dobę, także gdy postać stoi albo pracuje. Szybciej idzie tylko podczas snu. */
export const CLOCK = {
  dawn: 6 * 60,
  dusk: 20 * 60,
  /** Tyle minut gry mija w sekundę, więc doba bez żadnej pracy trwa 20 minut. */
  perSecond: 1.2,
};

/** Drewno w ognisku, liczone w minutach gry w ognisku bez kamieni. */
export const HEARTH = {
  /** Tyle się mieści, tyle jest od razu po ułożeniu i od kiedy ogień dogasa. */
  holds: 600, start: 240, low: 60,
  /** Jak szybko się wypala. Kamienie trzymają żar, więc drewna idzie mniej. */
  spends: { campfire: 1, fireRing: 0.6, spit: 0.6, tripod: 0.6, kitchen: 0.5 },
  /** Na ile starcza jeden kawałek. */
  logs: { stick: 60, branch: 150, wood: 400, charcoal: 100 },
  /** O tych godzinach dokłada pomocnik, także w nocy. */
  keeps: [4, 8, 12, 16, 20, 24],
} as const;

/** Pieczenie na patyku: po ilu prawdziwych sekundach wychodzi najlepiej nad każdym ogniem i jak blisko trzeba kucnąć. */
export const ROAST = { seconds: { campfire: 30, fireRing: 21, spit: 14, tripod: 14, kitchen: 10 }, near: 2.6 } as const;

/** Pasek pieczenia: podmuchy zmieniają tempo, a dalej jest to, od kiedy jedzenie jest gotowe, kiedy wychodzi najlepiej i kiedy się przypala. */
export const COOKING = {
  gust: [0.55, 1.75], change: [0.5, 1.2],
  ready: 0.6, best: [0.74, 0.85], burnt: 0.97,
  /** Szansa na drugą sztukę, gdy pieczeń wyszła najlepiej. */
  luck: 30,
  /** Koniec paska: wtedy spalone jedzenie samo schodzi z ognia. */
  end: 1.15,
} as const;
/** Garnek na ogniu: ile rzeczy mieści, ile minut gry gotuje się nieznana mieszanka i ile razy szybciej idzie w kuchni. */
export const KETTLE = { holds: 8, mush: 25, kitchen: 1.5 } as const;

/** Księżyc: co ile dni wraca ta sama faza i jaki jest wiek księżyca pierwszego dnia (0 to nów, 0,5 pełnia). */
export const MOON = { days: 16, first: 0.3 } as const;

/** Ile sytości i napojenia zabiera godzina. Stanie męczy najmniej, ciężka praca najbardziej. */
export const PER_HOUR = {
  idle: { hunger: 3, thirst: 2.6 },
  busy: { hunger: 3, thirst: 2.6 },
  walk: { hunger: 3.5, thirst: 3 },
  run: { hunger: 6, thirst: 6 },
  swim: { hunger: 4, thirst: 3 },
  /** Pływanie wpław. */
  paddle: { hunger: 6, thirst: 4 },
  light: { hunger: 4, thirst: 3 },
  hard: { hunger: 10, thirst: 7 },
  sleep: { hunger: 1.5, thirst: 2 },
  sleepInShelter: { hunger: 1, thirst: 1.5 },
};
export type Effort = keyof typeof PER_HOUR;
/** Stamina wraca sama. Zabierają ją tylko ciężka praca, walka, pływanie, bieg i skoki. */
export const STAMINA = {
  /** Tyle przybywa (albo ubywa) przez minutę na zegarze. Stojąc odpoczywa się najszybciej: od zera do pełna w 24 sekundy. Pływając, starcza jej na około 500 metrów. */
  perMinute: { idle: 3.5, busy: 0, walk: 2, run: -3.3, light: 2, hard: 0, swim: -0.13, paddle: -0.4, sleep: 3.5, sleepInShelter: 3.5 } satisfies Record<Effort, number>,
  /** Koszt minuty ciężkiej pracy i najdroższej czynności. */
  work: 0.6,
  most: 45,
  /** Po ciepłym posiłku siły wracają tyle razy szybciej. */
  hearty: 1.35,
  /** Głodny albo spragniony odzyskuje siły tyle razy wolniej. */
  starved: 0.4,
};
/** Tyle zdrowia zabiera godzina z pustym żołądkiem albo bez wody. */
export const STARVING = { hunger: 2, thirst: 3 };
/** Krwawienie i jad: od jak mocnego ciosu i ukąszenia, ile minut trwają, ile zdrowia zabierają na godzinę i poniżej ilu już nie schodzą. */
export const AILMENTS = { deep: 14, bite: 4, lasts: { bleeding: 180, venom: 300, poison: 240 }, perHour: { bleeding: 3, venom: 3, poison: 5 }, floor: 10 };
/** Bez sił postać ledwo płynie. */
export const TIRED_SPEED = 0.5;
/** Bieg: ile razy szybszy od chodu, od ilu staminy da się go zacząć i ile razy dalej go słychać. Pełna stamina starcza na około 25 sekund. */
export const RUN = { pace: 1.65, from: 12, noise: 1.6 };
/** Skok: prędkość w górę i ciążenie (metry i sekundy, więc wznosi na nieco ponad metr) oraz koszt. */
export const JUMP = { speed: 5, gravity: 11, stamina: 4 };

/**
 * Praca nie przesuwa zegara. Zabiera siły jak dawniej tyle minut wysiłku, ile ma w opisie, a na ekranie trwa kilka sekund:
 * ścięcie drzewa (45) 10 sekund, a najdłuższa robota 15.
 */
export const JOB = { perSecond: 4.5, longest: 15 };
export const WORK = { listen: 20, call: 45, drink: 5, packFood: 2, repair: 15, embark: 5, land: 5, dive: 5, climbAboard: 5, stakeOut: 10, demolish: 30, takeApart: 10, garden: 8, fillTanks: 30 };

/** Prąd w procentach akumulatora. */
export const POWER = {
  holds: 100,
  /** Tyle ładuje panel przez godzinę dnia. */
  perHour: { sunny: 10, cloudy: 5, rain: 2.5, storm: 1 },
  /** Zużycie: lampa na godzinę nocy, jedno podlewanie, jeden nasłuch, wezwanie pomocy i pełna latarka. */
  lamp: 4,
  pump: 12,
  /** Napełnienie jednej pustej butli. */
  compressor: 15,
  radio: 15,
  call: 60,
  flashlight: 25,
  /** Tyle minut światła latarki przybywa na minutę przy panelu. */
  charging: 10,
  /** Długość przewodów w metrach. */
  reach: 25,
};
/** Światło w jaskiniach i ruinach. */
export const LIGHT = {
  /** Tyle minut pali się jedna pochodnia, czyli trochę ponad dwie minuty marszu. W dzień na zewnątrz jest zgaszona. */
  torch: 150,
  /** Bateria w latarce starcza na cztery pochodnie. */
  battery: 600,
  /** Od tylu minut gra ostrzega, że światło się kończy. */
  low: 30,
};
/** Marsz po ciemku: szansa w procentach na każdą minutę i obrażenia. */
export const DARK = { chance: 6, minDamage: 3, maxDamage: 8 };

/** Zbieracz deszczówki: ile porcji mieści i ile przybywa o świcie w deszczowy i w suchy dzień (z rosy). */
export const COLLECTOR = { holds: 6, rain: 4, dew: 1 };
export const DRINK_THIRST = 40;

/** Z tylu metrów działa schronienie i ognisko oraz da się budować tratwę. */
export const CAMP_RANGE = 12;

/** Tyle razy szybciej wraca zdrowie we śnie w murowanym domu. */
export const BRICK_SLEEP = 1.25;
/** Łóżko: z ilu metrów działa i ile razy szybciej wraca zdrowie. */
export const BUNK = { reach: 3, sleep: 1.25, cot: 1.1 };
/** Kładzenie się: z ilu metrów od brzegu łóżka i od środka schronienia, i ile minut trwa drzemka. */
export const BERTH = { bed: 2, shelter: 2.6, nap: 120 };
export const SLEEP = {
  /** Tyle minut gry mija w sekundę snu, więc cała noc trwa około minuty. */
  perSecond: 10,
  /** Co tyle minut sprawdzamy, co się stało ze śpiącym. */
  step: 5,
  /** Od tej godziny można się położyć spać do rana. Wcześniej śpi się tylko po to, żeby wyleczyć rany. */
  evening: 18 * 60,
  /** Dobry sen wymaga sytości i napojenia powyżej tego progu. */
  goodAbove: 30,
  outside: { health: 2 },
  inShelter: { health: 4 },
  hungry: { health: 0.5 },
};

/** Zapas na powrót do domu, liczony w sytości. To 6 gotowanych ryb albo 15 kokosów, a z kompasem 4 ryby albo 10 kokosów. */
export const VOYAGE = { food: 360, foodWithCompass: 240 };

/** Burze: najwcześniejszy dzień pierwszej i co ile dni przychodzą następne. */
export const STORM = { first: 3, every: [4, 6] as const, /** O ile wolniej tratwa płynie i skręca podczas burzy i jak szybko znosi ją wiatr, w metrach na sekundę. */ speed: 0.65, turning: 0.5, drift: 1.9 };

/** Dłubanka: szybka i tania, ale w burzę wywraca się średnio co 80 sekund (`tips` to procent na minutę zegara). Do rekinów wpada się `spill` metrów od niej. */
export const CANOE = { traits: { hull: 40, speed: 9.5, turning: 1.3, radius: 2 }, tips: 1, spill: 2.4 };
export const SEA = {
  /** Uszkodzenia kadłuba: uderzenie w skałę od lekkiego do bardzo mocnego. */
  minHit: 4,
  maxHit: 28,
  /** Uderzenie przy tej prędkości jest najmocniejsze. */
  hitSpeed: 13,
  /** Burza na morzu niszczy kadłub: tyle na minutę żeglugi i tyle w nocy. */
  stormPerMinute: 0.5,
  stormNight: 20,
  /** Obrażenia rozbitka, któremu zatonęła łódź. */
  wreckDamage: 25,
  /** Bak i jeden kanister, w minutach zegara z włączonym silnikiem. Kanister to około trzech minut rejsu. */
  tank: 480,
  can: 240,
  /** Tyle kadłuba naprawia jedna kłoda. */
  repairPerWood: 15,
};

/** Pływanie wpław: obrażenia na minutę, gdy zabraknie sił, i ile razy bardziej męczy burza. */
export const PADDLE = { drowning: 3, storm: 2, /** O tyle szybciej męczy pływanie w blasze. */ armour: 0.6 };

/** Nurkowanie. Oddech i butle liczymy w sekundach gry na ekranie, a głębokość w metrach. */
export const DIVE = {
  /** Na tyle wystarcza jeden wdech. */
  lungs: 40,
  /** Tyle sekund oddechu wraca w sekundę przy powierzchni. */
  refill: 14,
  /** Tak płytko głowa jest nad wodą. */
  surface: 0.9,
  /** Z rurką da się oddychać aż do tej głębokości. */
  snorkel: 3,
  /** Z tej głębokości można jeszcze sięgnąć do burty. */
  boarding: 1.8,
  /** Jedna butla tlenowa. Otwiera się sama, gdy skończy się wdech. */
  tank: 120,
  /** Znaleziona butla: szansa na pełną i zakres procentów powietrza w pozostałych. */
  found: { full: 25, left: [20, 85] as [number, number] },
  /** Od tej głębokości ciśnienie sprawia, że powietrze ucieka dwa razy szybciej. */
  deep: 24,
  /** Od tylu sekund gra ostrzega, że kończy się powietrze. */
  low: 12,
  /** Obrażenia za każdą sekundę bez powietrza. */
  drowning: 8,
  /** O tyle szybciej pływa się w płetwach. */
  fins: 1.4,
};

/** Pchanie: ciężar pojemnika, jednego zajętego miejsca, tratwy i jednej jej części. Stamina jest za metr. */
export const HAUL = { store: 2.4, girder: 3.6, slot: 0.12, raft: 1, piece: 0.12, slows: 0.35, stamina: 1.1, most: 9 };
/** Ustawianie budowli cieniem: ile metrów przed graczem stoi jej brzeg i jak daleko serwer wspólnej wyspy pozwala ją postawić. */
export const PLACING = { gap: 1.4, reach: 3.5 };
/** Pojemnik niesiony w rękach: najszybszy i najwolniejszy chód, część siły w porównaniu z pchaniem co ile metrów męczy i jak daleko od gracza stanie. */
export const ARMS = { quick: 0.78, slow: 0.42, stamina: 0.35, every: 3, gap: 1 };
/** Holowanie: `reach` od tratwy do segmentu, `bigDeck` to pola pokładu, od których tratwa ciągnie dwa segmenty, a `speed` i `turning` to strata na każdym. */
export const TOW = { reach: 9, bigDeck: 8, speed: 0.78, turning: 0.8, work: 30 };
/** Szansa, że sztuka świeżego jedzenia zepsuje się w piwniczce przez noc, w procentach. */
export const CELLAR = 25;
/** To samo w spichlerzu: chłodniej niż w skrzyni, ale to nie piwniczka. */
export const GRANARY = 50;
/** Łączenie tratw: tyle metrów może je dzielić, tyle lin to kosztuje, i od ilu pól po pokładzie da się chodzić na morzu. */
export const COUPLE = { reach: 6, rope: 2, work: 60, walk: 9 };

/**
 * Erupcje wulkanu. Dni to przedział losowania, a minuty liczy zegar gry (1,2 na sekundę), więc deszcz kamieni trwa niewiele ponad minutę.
 * `house` to szansa trafienia w dom, a `rocks` przerwa w sekundach między kamieniami wokół gracza, zależnie od odległości od krateru.
 */
export const ERUPTION = {
  first: [5, 7], pause: [6, 9], migrated: 4,
  /** Ziemia drży tyle minut wcześniej i drugi raz tuż przed wybuchem. */
  warning: 180, last: 45,
  lasts: 90, strikeAt: 30,
  house: [{ within: 900, chance: 70 }, { within: 2400, chance: 50 }, { within: Infinity, chance: 35 }],
  /** Najwyżej tyle części dachu ginie za jednym razem. */
  roof: 3,
  rocks: [{ within: 700, pause: 2.4 }, { within: 2400, pause: 5 }, { within: Infinity, pause: 8 }],
  hit: { direct: { within: 1.7, damage: 12 }, near: { within: 3.2, damage: 5 } },
  /** Szansa, że po kamieniu coś zostanie, i że będzie to obsydian. */
  leaves: 40, obsidian: 35,
  /** Obsydianowe skały po erupcji: ile na heks w takiej odległości od krateru. Po `sinks` dniach zapadają się w ziemię, a po `gone` już ich nie ma. */
  boulders: [{ within: 700, count: 5 }, { within: 2400, count: 2 }, { within: Infinity, count: 1 }], sinks: 12, gone: 24,
} as const;

/** Noszenie pnia w obu rękach: z tylu metrów się go podnosi i obrabia, i jaka część zwykłego chodu zostaje. */
export const HANDS = { reach: 2.6, pace: 0.68 };

/** Kauczukowiec: co tyle minut kapie porcja soku, tyle mieści kubek i tak nacinanie zużywa nóż. */
export const TAP = { minutes: 5 * 60, holds: 4, wear: 2 } as const;

/** Stół projektowy: jak daleko od niego może stać dom albo tratwa, których plan się zmienia (w metrach). */
export const DESIGN = { reach: 120 };
