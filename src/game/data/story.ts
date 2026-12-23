import type { NodeKind } from "./nodes";

// Fabuła „Serce Góry”. Pełny szkic: `FABULA.md`. Każda strona dziennika to jedno znalezisko w stałym miejscu.

export type PageId = "helenaBook" | "tablet1" | "tablet2" | "tablet3" | "tablet4" | "friarBook" | "letter1" | "letter2" | "report1" | "report2" | "report3" | "notes1" | "notes2" | "log1" | "log2";
/** Rozdziały, czyli grupy ludzi, którzy byli na wyspach przed graczem. */
export const chapters = {
  islanders: { name: "Lud wysp", icon: "🗿", about: "Zbudował świątynie i posągi." },
  spaniards: { name: "Hiszpanie, 1687", icon: "⚜️", about: "Kapitan Rafael de Luna i jego forty." },
  soldiers: { name: "Wojsko, 1943", icon: "🪖", about: "Załoga bunkrów." },
  helena: { name: "Helena Wrońska, 1978", icon: "🧭", about: "Geolożka z Polski." },
} as const;
export type ChapterId = keyof typeof chapters;

export interface Page {
  title: string;
  chapter: ChapterId;
  kind: NodeKind;
  /** Gdzie leży: numer podziemi albo heksu. */
  site?: number;
  zone?: number;
  /** W podziemiach: za którą bramą fortu albo na dolnym poziomie bunkra. */
  behind?: 0;
  low?: true;
  /** Tekst po polsku. */
  text: string;
  /** Ten sam tekst po hiszpańsku. Tablice trzeba najpierw przełożyć na hiszpański, a listy są po hiszpańsku. */
  spanish?: string;
  /** Napisane językiem wyspiarzy: bez słownika brata Tomása widać tylko znaki. */
  carved?: true;
}

/** Kolejność jak w opowieści. Z kilku stron tego samego rodzaju w jednym miejscu gracz dostaje zawsze pierwszą, której nie ma. */
export const pages: Record<PageId, Page> = {
  helenaBook: {
    title: "Słownik hiszpańsko-polski", chapter: "helena", kind: "helenaCase", zone: 5,
    text: "Wytarty słownik z walizki, którą wyrzuciło morze. Na pierwszej stronie podpis: „Helena Wrońska, Kraków”. Kto zabiera taki słownik na bezludną wyspę? Między kartkami jest dopisek: „Tomás tłumaczył na hiszpański. Mnie wystarczy przełożyć Tomása”.",
  },
  tablet1: {
    title: "Tablica o Sercu", chapter: "islanders", kind: "tablet", site: 1, carved: true,
    spanish: "La montaña tiene un corazón de piedra. Mientras el corazón está en su fuego, la montaña duerme y los muertos descansan.",
    text: "Góra ma serce z kamienia. Dopóki serce leży w jej ogniu, góra śpi, a zmarli odpoczywają.",
  },
  tablet2: {
    title: "Tablica o strażnikach", chapter: "islanders", kind: "tablet", site: 1, carved: true,
    spanish: "Tallamos guardianes en cada isla. Miran hacia la tierra y no hacia el mar, porque el ladrón vendrá de entre nosotros.",
    text: "Na każdej wyspie postawiliśmy strażników. Patrzą w głąb lądu, a nie na morze, bo złodziej wyjdzie spośród nas.",
  },
  tablet3: {
    title: "Tablica o złodzieju", chapter: "islanders", kind: "tablet", site: 9, carved: true,
    spanish: "Un rey llevó el corazón al templo del Jaguar para mandar sobre el fuego. La montaña despertó, y nuestros muertos con ella.",
    text: "Król zabrał serce do Świątyni Jaguara, żeby rozkazywać ogniowi. Wtedy obudziła się góra, a z nią nasi zmarli.",
  },
  tablet4: {
    title: "Tablica o powrocie", chapter: "islanders", kind: "tablet", site: 9, carved: true,
    spanish: "Quien devuelva el corazón debe subir al borde del cráter y dejarlo caer en el fuego. No hace falta sangre ni oro. Basta con devolverlo.",
    text: "Kto chce oddać serce, niech wejdzie na brzeg krateru i wrzuci je w ogień. Nie trzeba krwi ani złota. Wystarczy je oddać.",
  },
  letter1: {
    title: "List kapitana de Luny", chapter: "spaniards", kind: "letter", site: 4,
    spanish: "Año 1687. Del templo del Jaguar sacamos una piedra roja que late como un corazón. La guardo en las mazmorras de San Rafael. Desde esa noche tiembla la tierra.",
    text: "Rok 1687. Ze Świątyni Jaguara wynieśliśmy czerwony kamień, który bije jak serce. Trzymam go w lochach San Rafael. Od tamtej nocy drży ziemia.",
  },
  letter2: {
    title: "Ostatni list kapitana", chapter: "spaniards", kind: "letter", site: 4, behind: 0,
    spanish: "Los hombres que enterramos en mayo caminan por los pasillos. Fray Tomás pide que devuelva la piedra. He cerrado las rejas y he escondido las llaves. No la entregaré.",
    text: "Ludzie, których pochowaliśmy w maju, chodzą po korytarzach. Brat Tomás prosi, żebym oddał kamień. Zamknąłem kraty i ukryłem klucze. Nie oddam go.",
  },
  friarBook: {
    title: "Słownik brata Tomása", chapter: "spaniards", kind: "friarBook", site: 8, behind: 0,
    spanish: "Vocabulario de la lengua de las islas. Los signos no son dibujos: cada uno es una palabra. Que alguien lea lo que mi capitán no quiso escuchar.",
    text: "Słownik mowy wysp. Te znaki to nie rysunki, każdy jest słowem. Niech ktoś przeczyta to, czego mój kapitan nie chciał słuchać.",
  },
  report1: {
    title: "Meldunek nr 14", chapter: "soldiers", kind: "report", site: 3,
    text: "3 marca 1943. W lochach starego fortu znaleźliśmy czerwony kamień. Jest ciepły i nie stygnie. Profesor twierdzi, że zasili cały bunkier. Zabieramy go do laboratorium w lesie.",
  },
  report2: {
    title: "Rozkaz o sejfie", chapter: "soldiers", kind: "report", site: 3, low: true,
    text: "9 maja 1943. Kamień ma leżeć w sejfie na dolnym poziomie Leśnego Bunkra. Szyfr: 16-87. Profesor wybrał go sam, bo znalazł tę datę na murze fortu. Nikt nie otwiera sejfu bez rozkazu.",
  },
  report3: {
    title: "Ostatni meldunek", chapter: "soldiers", kind: "report", site: 6,
    text: "21 czerwca 1943. Generator zgasł, a światło w laboratorium pali się dalej. Kopral, którego pochowaliśmy we wtorek, stoi pod drzwiami i puka. Prosimy o statek. Prosimy o",
  },
  notes1: {
    title: "Notatki z gór", chapter: "helena", kind: "fieldNotes", zone: 18,
    text: "12 sierpnia 1978. Wstrząsy mają swoje daty: 1687, 1943 i teraz. Za każdym razem ktoś ruszał ten sam kamień. Wojskowi zamknęli go w sejfie w Leśnym Bunkrze. Próbowałam wyłamać drzwi łomem i godzinę później zatrzęsła się cała wyspa.",
  },
  notes2: {
    title: "Szkic krateru", chapter: "helena", kind: "fieldNotes", zone: 17,
    text: "30 sierpnia 1978. Wiem już, dokąd należy kamień. Na szkicu zaznaczam ścieżkę na brzeg krateru. Szyfr do sejfu musi być w papierach z bunkra nad zatoką, wracam tam jutro. Jeśli ktoś to czyta, a góra dalej dymi, to znaczy, że mi się nie udało. Proszę dokończyć.",
  },
  log1: {
    title: "Dziennik stacji", chapter: "helena", kind: "stationLog", zone: 17,
    text: "2 września 1978. Ludzie odpłynęli wczoraj, zostałam sama z sejsmografem. Zostawiam go włączonego. Najpierw drży ziemia, kilka godzin później leci w górę popiół, a na koniec kamienie, nawet na sąsiednie wyspy. Kto usłyszy drżenie, niech szuka dachu. Mój już się zawalił.",
  },
  log2: {
    title: "Ostatni wykres", chapter: "helena", kind: "stationLog", zone: 17,
    text: "Taśma z sejsmografu, na niej ołówkiem: „Policzyłam wszystkie wstrząsy od 1687 roku. Góra nie wybucha ze złości. Ona szuka tego, co jej zabrano. Kiedy serce wróci do krateru, linia będzie prosta. Biorę plecak i idę po szyfr”.",
  },
};
export const pageIds = Object.keys(pages) as PageId[];
export const pageHere = (kind: NodeKind, place: { site: number | null; zone: number }, known: readonly PageId[]): PageId | undefined =>
  pageIds.find((id) => { const page = pages[id]; return page.kind === kind && (page.site !== undefined ? page.site === place.site : place.site === null && page.zone === place.zone) && !known.includes(id); });

/** Sejf z Sercem Góry stoi na dolnym poziomie Leśnego Bunkra, a szyfr jest w tym rozkazie. */
export const HEART = { site: 6, zone: 17, code: "report2" } as const satisfies { site: number; zone: number; code: PageId };
