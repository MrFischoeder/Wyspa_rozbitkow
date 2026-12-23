import type { ItemId } from "./items";

/** Liczby do balansu, które nie należą do konkretnego przedmiotu, strefy ani pogody. */
export const MAX_STAT = 100;
/** Ile miejsc na rzeczy ma gracz: w kieszeniach i dodatkowo w plecaku. */
export const SLOTS = { pockets: 12, backpack: 8 };

export const START = {
  zone: 0,
  items: [
    { id: "coconut", quantity: 2 },
    { id: "stick", quantity: 3 },
  ] satisfies { id: ItemId; quantity: number }[],
};

/** Zegar w minutach od północy. Płynie sam przez całą dobę, także gdy postać stoi albo pracuje. Szybciej idzie tylko podczas snu. */
export const CLOCK = {
  dawn: 6 * 60,
  dusk: 20 * 60,
  /** Tyle minut gry mija w sekundę, więc doba bez żadnej pracy trwa 20 minut. */
  perSecond: 1.2,
};

/** Ile sytości, napojenia i energii zabiera godzina. Stanie męczy najmniej, ciężka praca najbardziej. */
export const PER_HOUR = {
  idle: { hunger: 3, thirst: 2.6, energy: 2 },
  walk: { hunger: 3.5, thirst: 3, energy: 4 },
  swim: { hunger: 4, thirst: 3, energy: 8 },
  /** Pływanie wpław. Sił starcza na około 500 metrów. */
  paddle: { hunger: 6, thirst: 4, energy: 24 },
  light: { hunger: 4, thirst: 3, energy: 5 },
  hard: { hunger: 10, thirst: 7, energy: 14 },
  sleep: { hunger: 1.5, thirst: 2, energy: 0 },
  sleepInShelter: { hunger: 1, thirst: 1.5, energy: 0 },
};
export type Effort = keyof typeof PER_HOUR;
/** Na czynność tańszą niż tyle energii zawsze starczy sił, żeby wyczerpany gracz mógł coś podnieść i się napić. */
export const SMALL_JOB = 2;
/** Tyle zdrowia zabiera godzina z pustym żołądkiem albo bez wody. */
export const STARVING = { hunger: 2, thirst: 3 };
/** Bez energii postać ledwo idzie. */
export const TIRED_SPEED = 0.5;

/**
 * Praca nie przesuwa zegara. Zabiera siły jak dawniej tyle minut wysiłku, ile ma w opisie, a na ekranie trwa kilka sekund:
 * ścięcie drzewa (45) 10 sekund, a najdłuższa robota 15.
 */
export const JOB = { perSecond: 4.5, longest: 15 };
export const WORK = { listen: 20, drink: 5, packFood: 2, site: 5, repair: 15, embark: 5, land: 5, dive: 5, climbAboard: 5, stakeOut: 10, demolish: 30, takeApart: 10, garden: 8 };

/** Prąd w procentach akumulatora. */
export const POWER = {
  holds: 100,
  /** Tyle ładuje panel przez godzinę dnia. */
  perHour: { sunny: 10, cloudy: 5, rain: 2.5, storm: 1 },
  /** Zużycie: lampa na godzinę nocy, jedno podlewanie, jeden nasłuch i pełna latarka. */
  lamp: 4,
  pump: 12,
  radio: 15,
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
/** Tyle porcji wody mieści jedno naczynie. */
export const POT_WATER = 2;
export const DRINK_THIRST = 40;

/** Z tylu metrów działa schronienie i ognisko oraz da się budować tratwę. */
export const CAMP_RANGE = 12;

/** Sen: ile energii i zdrowia przywraca godzina. */
/** Tyle razy szybciej wracają siły w murowanym domu. */
export const BRICK_SLEEP = 1.25;
/** Łóżko: z ilu metrów działa i ile razy szybciej wracają siły. */
export const BUNK = { reach: 3, sleep: 1.25 };
export const SLEEP = {
  /** Tyle minut gry mija w sekundę snu, więc cała noc trwa około minuty. */
  perSecond: 10,
  /** Co tyle minut sprawdzamy, co się stało ze śpiącym. */
  step: 5,
  /** Dobry sen wymaga sytości i napojenia powyżej tego progu. */
  goodAbove: 30,
  outside: { energy: 8, health: 1 },
  inShelter: { energy: 11, health: 1.5 },
  hungry: { energy: 5, health: 0.5 },
};

/** Zapas na powrót do domu, liczony w sytości. To 6 gotowanych ryb albo 15 kokosów, a z kompasem 4 ryby albo 10 kokosów. */
export const VOYAGE = { food: 360, foodWithCompass: 240 };

export const SEA = {
  /** Uszkodzenia kadłuba: uderzenie w skałę od lekkiego do bardzo mocnego. */
  minHit: 4,
  maxHit: 28,
  /** Uderzenie przy tej prędkości jest najmocniejsze. */
  hitSpeed: 13,
  /** Burza na morzu niszczy kadłub: tyle na minutę żeglugi i tyle w nocy. */
  stormPerMinute: 0.25,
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
export const PADDLE = { drowning: 3, storm: 2 };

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
  tank: 75,
  /** Od tylu sekund gra ostrzega, że kończy się powietrze. */
  low: 12,
  /** Obrażenia za każdą sekundę bez powietrza. */
  drowning: 8,
  /** O tyle szybciej pływa się w płetwach. */
  fins: 1.4,
};
