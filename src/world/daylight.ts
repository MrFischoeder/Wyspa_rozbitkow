import { Color } from "three";
import { CLOCK } from "../game/data/balance";
import { moonAge, moonLit } from "../game/moon";
import { skyTurn } from "./heavens";
import { lerp, smoothstep } from "./noise";

/** Wygląd światła o podanej godzinie: kolor nieba (mnożnik), słońca oraz siła obu świateł. `dark` to 0 w dzień i 1 w środku nocy. */
interface Light { minute: number; sky: number; sun: number; sunPower: number; ambient: number; dark: number }

/** Słońce wschodzi trochę przed świtem i zachodzi chwilę po zmroku, a resztę doby świeci księżyc. */
const SUNRISE = CLOCK.dawn - 25, SUNSET = CLOCK.dusk + 10, DAY = 24 * 60;

const lights: readonly Light[] = [
  { minute: 0, sky: 0x17224a, sun: 0x9db8ff, sunPower: 0.55, ambient: 0.3, dark: 1 },
  { minute: CLOCK.dawn - 90, sky: 0x17224a, sun: 0x9db8ff, sunPower: 0.55, ambient: 0.3, dark: 1 },
  { minute: SUNRISE, sky: 0x6a6690, sun: 0xffa070, sunPower: 0, ambient: 0.5, dark: 0.35 },
  { minute: CLOCK.dawn, sky: 0xffc9a8, sun: 0xffb27a, sunPower: 1.5, ambient: 0.75, dark: 0 },
  { minute: CLOCK.dawn + 90, sky: 0xffffff, sun: 0xfff0d0, sunPower: 2.5, ambient: 1, dark: 0 },
  { minute: CLOCK.dusk - 180, sky: 0xffffff, sun: 0xfff0d0, sunPower: 2.5, ambient: 1, dark: 0 },
  { minute: CLOCK.dusk - 60, sky: 0xffa878, sun: 0xff9450, sunPower: 1.7, ambient: 0.7, dark: 0 },
  { minute: SUNSET, sky: 0x4d4674, sun: 0xff9450, sunPower: 0, ambient: 0.45, dark: 0.4 },
  { minute: CLOCK.dusk + 80, sky: 0x17224a, sun: 0x9db8ff, sunPower: 0.55, ambient: 0.3, dark: 1 },
  { minute: DAY, sky: 0x17224a, sun: 0x9db8ff, sunPower: 0.55, ambient: 0.3, dark: 1 },
];

export interface Daylight {
  sky: Color;
  sun: Color;
  sunPower: number;
  ambient: number;
  dark: number;
  /** Kierunek do słońca albo księżyca: wschodzą na wschodzie, zachodzą na zachodzie. */
  direction: Way;
  /** Gdzie na niebie widać słońce i księżyc. Pod horyzontem `y` jest ujemne. */
  sunAt: Way;
  moonAt: Way;
  /** Wiek księżyca od nowiu do nowiu, od 0 do 1. */
  moonAge: number;
  /** O ile obróciło się niebo z gwiazdami, w radianach. */
  turn: number;
}
export interface Way { x: number; y: number; z: number }

const NIGHT = DAY - SUNSET + SUNRISE, HIGH = 1.06;
/** Miejsce na niebie słońca o tej godzinie. Księżyc idzie tą samą drogą, tylko spóźniony o swój wiek. */
export function pathAt(minute: number): Way {
  const m = ((minute % DAY) + DAY) % DAY, up = m >= SUNRISE && m < SUNSET;
  const way = up ? (m - SUNRISE) / (SUNSET - SUNRISE) : 1 + ((m - SUNSET + DAY) % DAY) / NIGHT, height = Math.sin(way * Math.PI) * HIGH;
  const x = Math.cos(way * Math.PI) * Math.cos(height), z = 0.55 * Math.cos(height), y = Math.sin(height), length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}
/** Jak mocno świeci księżyc w pełni i o ile jaśniej jest bez niego, żeby w nów dało się chodzić. */
const MOONLIGHT = 0.95, STARLIGHT = 0.1;
/** Niżej światło nie schodzi, bo cienie byłyby dłuższe niż cała plaża. */
const LOW = 0.25;

const from = new Color(), to = new Color();

export function daylightAt(minute: number, day: number, into: Daylight): void {
  const m = ((minute % DAY) + DAY) % DAY;
  let i = 1;
  while (i < lights.length - 1 && lights[i]!.minute < m) i++;
  const a = lights[i - 1]!, b = lights[i]!, t = (m - a.minute) / (b.minute - a.minute);
  into.sky.copy(from.set(a.sky)).lerp(to.set(b.sky), t);
  into.sun.copy(from.set(a.sun)).lerp(to.set(b.sun), t);
  into.sunPower = lerp(a.sunPower, b.sunPower, t);
  into.ambient = lerp(a.ambient, b.ambient, t);
  into.dark = lerp(a.dark, b.dark, t);
  into.moonAge = moonAge(day, m);
  into.turn = skyTurn(day, m);
  into.sunAt = pathAt(m);
  into.moonAt = pathAt(m - into.moonAge * DAY);
  let lamp = into.sunAt;
  if (m < SUNRISE || m >= SUNSET) {
    // Nocą świeci sam księżyc: im pełniejszy i wyższy, tym jaśniej.
    lamp = into.moonAt;
    const glow = moonLit(into.moonAge) * smoothstep(0, 0.3, lamp.y);
    into.sunPower *= (glow * MOONLIGHT) / 0.55;
    into.ambient += into.dark * STARLIGHT * (1 - glow * 0.5);
  }
  into.direction = { x: lamp.x, y: Math.max(LOW, lamp.y), z: lamp.z };
}
