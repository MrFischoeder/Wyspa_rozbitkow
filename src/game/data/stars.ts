// Prawdziwe gwiazdy: rektascensja w godzinach, deklinacja w stopniach i jasność (im mniejsza, tym jaśniej), epoka 2000.

export interface Star { ra: number; dec: number; mag: number; /** Barwa: b niebieska, w biała, y żółta, r czerwona. */ tint: "b" | "w" | "y" | "r"; name?: string }
export interface Constellation { name: string; /** Do czego przydaje się w żegludze. */ hint: string; stars: readonly Star[]; /** Pary numerów gwiazd połączonych kreską. */ lines: readonly (readonly [number, number])[] }

const s = (ra: number, dec: number, mag: number, tint: Star["tint"] = "w", name?: string): Star => ({ ra, dec, mag, tint, ...(name && { name }) });
/** Kreska przez kolejne gwiazdy. */
const path = (...ids: number[]): [number, number][] => ids.slice(1).map((id, i) => [ids[i]!, id]);

export const constellations = {
  ursaMinor: { name: "Mała Niedźwiedzica", hint: "Na końcu ogona świeci Gwiazda Polarna. Nie rusza się z miejsca i wskazuje północ.", lines: path(0, 1, 2, 3, 4, 5, 6, 3),
    stars: [s(2.53, 89.26, 1.98, "y", "Gwiazda Polarna"), s(17.54, 86.59, 4.35), s(16.77, 82.04, 4.21, "y"), s(15.73, 77.79, 4.29), s(16.29, 75.76, 4.95), s(15.35, 71.83, 3.0), s(14.85, 74.16, 2.08, "r", "Kochab")] },
  ursaMajor: { name: "Wielki Wóz", hint: "Przedłuż tylną ścianę wozu pięć razy, a trafisz na Gwiazdę Polarną: tam jest północ.", lines: [...path(0, 1, 2, 3, 0), ...path(3, 4, 5, 6)],
    stars: [s(11.06, 61.75, 1.79, "y", "Dubhe"), s(11.03, 56.38, 2.37, "w", "Merak"), s(11.9, 53.69, 2.44), s(12.26, 57.03, 3.31), s(12.9, 55.96, 1.77, "w", "Alioth"), s(13.4, 54.93, 2.27, "w", "Mizar"), s(13.79, 49.31, 1.86, "b", "Alkaid")] },
  cassiopeia: { name: "Kasjopeja", hint: "Litera W po drugiej stronie Gwiazdy Polarnej niż Wielki Wóz. Gdy ją widzisz, patrzysz na północ.", lines: path(0, 1, 2, 3, 4),
    stars: [s(0.15, 59.15, 2.27, "y"), s(0.68, 56.54, 2.23, "y"), s(0.95, 60.72, 2.47, "b"), s(1.43, 60.24, 2.68), s(1.91, 63.67, 3.38, "b")] },
  orion: { name: "Orion", hint: "Trzy gwiazdy pasa wschodzą dokładnie na wschodzie i zachodzą dokładnie na zachodzie.", lines: [...path(0, 1, 2, 6, 5, 0), ...path(2, 3, 4, 5), ...path(1, 7, 0)],
    stars: [s(5.92, 7.41, 0.5, "r", "Betelgeza"), s(5.42, 6.35, 1.64, "b", "Bellatrix"), s(5.53, -0.3, 2.23, "b"), s(5.24, -8.2, 0.13, "b", "Rigel"), s(5.8, -9.67, 2.09, "b"), s(5.68, -1.94, 1.77, "b"), s(5.6, -1.2, 1.69, "b"), s(5.59, 9.93, 3.33, "b")] },
  crux: { name: "Krzyż Południa", hint: "Dłuższe ramię krzyża wskazuje południe.", lines: [...path(0, 1), ...path(2, 3)],
    stars: [s(12.52, -57.11, 1.63, "r", "Gacrux"), s(12.44, -63.1, 0.76, "b", "Acrux"), s(12.8, -59.69, 1.25, "b", "Mimosa"), s(12.25, -58.75, 2.8, "b")] },
  centaurus: { name: "Centaur", hint: "Dwie jasne gwiazdy pokazują drogę do Krzyża Południa, a on południe.", lines: path(0, 1, 2, 3, 4),
    stars: [s(14.66, -60.83, -0.27, "y", "Alfa Centauri"), s(14.06, -60.37, 0.61, "b", "Hadar"), s(13.66, -53.47, 2.3, "b"), s(12.69, -48.96, 2.17), s(12.14, -50.72, 2.6, "b"), s(14.11, -36.37, 2.06, "y"), s(13.93, -47.29, 2.55, "b")] },
  scorpius: { name: "Skorpion", hint: "Wschodzi na południowym wschodzie. W jego sercu świeci czerwony Antares.", lines: [...path(0, 1, 3), ...path(2, 1), ...path(3, 4, 5, 6, 7, 8, 9, 10)],
    stars: [s(16.09, -19.81, 2.62, "b"), s(16.01, -22.62, 2.32, "b"), s(15.98, -26.11, 2.89, "b"), s(16.49, -26.43, 1.06, "r", "Antares"), s(16.6, -28.22, 2.82, "b"), s(16.84, -34.29, 2.29, "y"), s(16.86, -38.05, 3.0, "b"), s(16.91, -42.36, 3.62, "y"), s(17.62, -43.0, 1.86, "y", "Sargas"), s(17.71, -39.03, 2.41, "b"), s(17.56, -37.1, 1.62, "b", "Shaula")] },
  sagittarius: { name: "Strzelec", hint: "Wygląda jak czajnik. Najwyżej stoi na południu.", lines: [...path(0, 1, 2, 3, 0), ...path(2, 4, 5, 6, 7, 4), ...path(3, 7)],
    stars: [s(18.1, -30.42, 2.98, "y"), s(18.35, -29.83, 2.7, "y"), s(18.47, -25.42, 2.81, "y"), s(18.4, -34.38, 1.85, "b", "Kaus Australis"), s(18.76, -26.99, 3.17, "b"), s(18.92, -26.3, 2.02, "b", "Nunki"), s(19.12, -27.67, 3.32, "y"), s(19.04, -29.88, 2.6)] },
  leo: { name: "Lew", hint: "Wschodzi trochę na północ od wschodu, a najwyżej stoi prawie nad głową.", lines: [...path(0, 1, 2, 3, 4), ...path(2, 5, 6, 0)],
    stars: [s(10.14, 11.97, 1.35, "b", "Regulus"), s(10.12, 16.76, 3.52), s(10.33, 19.84, 2.08, "y"), s(10.28, 23.42, 3.44), s(9.76, 23.77, 2.98, "y"), s(11.24, 20.52, 2.56), s(11.82, 14.57, 2.13, "w", "Denebola")] },
  bootes: { name: "Wolarz", hint: "Łuk dyszla Wielkiego Wozu prowadzi do jasnego Arktura.", lines: path(0, 1, 2, 3, 4, 5, 0),
    stars: [s(14.26, 19.18, -0.05, "y", "Arktur"), s(14.53, 30.37, 3.58, "y"), s(14.53, 38.31, 3.03), s(15.03, 40.39, 3.5, "y"), s(15.26, 33.31, 3.47, "y"), s(14.75, 27.07, 2.37, "y")] },
  virgo: { name: "Panna", hint: "Jasna Kłos wschodzi trochę na południe od wschodu.", lines: [...path(0, 1, 2, 3), ...path(1, 4)],
    stars: [s(13.42, -11.16, 0.98, "b", "Kłos"), s(12.69, -1.45, 2.74), s(12.93, 3.4, 3.38, "r"), s(13.04, 10.96, 2.83, "y"), s(11.84, 1.76, 3.6)] },
  gemini: { name: "Bliźnięta", hint: "Kastor i Polluks: dwie jasne gwiazdy obok siebie, na północny wschód od Oriona.", lines: [...path(0, 1), ...path(0, 2, 3), ...path(1, 4, 5)],
    stars: [s(7.58, 31.89, 1.58, "w", "Kastor"), s(7.76, 28.03, 1.14, "y", "Polluks"), s(6.73, 25.13, 3.06, "y"), s(6.38, 22.51, 2.87, "r"), s(7.34, 21.98, 3.53), s(6.63, 16.4, 1.93)] },
  taurus: { name: "Byk", hint: "Czerwony Aldebaran leży na przedłużeniu pasa Oriona.", lines: [...path(0, 1, 2), ...path(0, 3), ...path(1, 4)],
    stars: [s(4.6, 16.51, 0.87, "r", "Aldebaran"), s(4.33, 15.63, 3.65, "y"), s(4.01, 12.49, 3.41, "b"), s(5.63, 21.14, 2.97, "b"), s(4.48, 19.18, 3.53, "y"), s(5.44, 28.61, 1.65, "b"), s(3.79, 24.11, 2.87, "b", "Plejady"), s(3.77, 24.37, 3.7, "b"), s(3.82, 24.05, 3.62, "b"), s(3.75, 24.11, 3.7, "b")] },
  canisMajor: { name: "Wielki Pies", hint: "Syriusz, najjaśniejsza gwiazda nieba. Pas Oriona wskazuje prosto na niego.", lines: [...path(0, 1), ...path(0, 2, 3), ...path(2, 4)],
    stars: [s(6.75, -16.72, -1.46, "b", "Syriusz"), s(6.38, -17.96, 1.98, "b"), s(7.14, -26.39, 1.83, "y"), s(6.98, -28.97, 1.5, "b", "Adhara"), s(7.4, -29.3, 2.45, "b")] },
  lyra: { name: "Lutnia", hint: "Błękitna Wega wschodzi na północnym wschodzie.", lines: path(0, 1, 2, 3, 4, 1),
    stars: [s(18.62, 38.78, 0.03, "b", "Wega"), s(18.75, 37.6, 4.3), s(18.91, 36.9, 4.3, "r"), s(18.98, 32.69, 3.25, "b"), s(18.83, 33.36, 3.52, "b")] },
  cygnus: { name: "Łabędź", hint: "Wielki krzyż na północy. Leci wzdłuż Drogi Mlecznej.", lines: [...path(0, 1, 2), ...path(3, 1, 4)],
    stars: [s(20.69, 45.28, 1.25, "w", "Deneb"), s(20.37, 40.26, 2.23, "y"), s(19.51, 27.96, 3.05, "y", "Albireo"), s(20.77, 33.97, 2.48, "y"), s(19.75, 45.13, 2.87, "b")] },
  aquila: { name: "Orzeł", hint: "Jasny Altair wschodzi blisko wschodu i zachodzi blisko zachodu.", lines: [...path(1, 0, 2), ...path(0, 3, 4), ...path(3, 5)],
    stars: [s(19.85, 8.87, 0.77, "w", "Altair"), s(19.77, 10.61, 2.72, "y"), s(19.92, 6.41, 3.71, "y"), s(19.42, 3.11, 3.36), s(19.1, -4.88, 3.43, "b"), s(19.09, 13.86, 2.99)] },
  pegasus: { name: "Pegaz", hint: "Wielki kwadrat. Jego zachodni bok prowadzi na południe, ku Fomalhautowi.", lines: [...path(0, 1, 2, 3, 0), ...path(0, 4, 5)],
    stars: [s(23.08, 15.21, 2.49, "b"), s(23.06, 28.08, 2.42, "r"), s(0.14, 29.09, 2.06, "b"), s(0.22, 15.18, 2.83, "b"), s(22.69, 10.83, 3.4, "b"), s(21.74, 9.88, 2.39, "r")] },
} as const satisfies Record<string, Constellation>;
export type ConstellationId = keyof typeof constellations;
export const constellationIds = Object.keys(constellations) as ConstellationId[];

/** Jasne gwiazdy spoza tych gwiazdozbiorów. */
export const loneStars: readonly Star[] = [
  s(6.4, -52.7, -0.74, "w", "Kanopus"), s(1.63, -57.24, 0.46, "b", "Achernar"), s(5.28, 46.0, 0.08, "y", "Kapella"), s(7.66, 5.22, 0.34, "w", "Procjon"), s(22.96, -29.62, 1.16, "w", "Fomalhaut"),
  s(9.22, -69.72, 1.69), s(8.38, -59.51, 1.86, "y"), s(8.16, -47.34, 1.83, "b"), s(8.75, -54.71, 1.96), s(9.13, -43.43, 2.21, "r"), s(3.41, 49.86, 1.79), s(3.14, 40.96, 2.12, "b"), s(5.99, 44.95, 1.9), s(2.12, 23.46, 2.0, "y"), s(2.07, 42.33, 2.26, "y"), s(1.16, 35.62, 2.05, "r"),
  s(9.46, -8.66, 1.98, "y"), s(15.58, 26.71, 2.23), s(17.58, 12.56, 2.07), s(17.94, 51.49, 2.23, "y"), s(20.43, -56.74, 1.94, "b"), s(22.14, -46.96, 1.74, "b"), s(22.71, -46.88, 2.1, "r"), s(16.81, -69.03, 1.92, "y"), s(0.73, -17.99, 2.02, "y"), s(3.04, 4.09, 2.53, "r"), s(15.28, -9.38, 2.61, "b"), s(14.85, -16.04, 2.75), s(12.26, -17.54, 2.59, "b"), s(12.57, -23.4, 2.65, "y"),
];
