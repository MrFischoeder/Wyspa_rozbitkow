import { CanvasTexture, SRGBColorSpace } from "three";
import type { SiteKind } from "../game/data/sites";
import { createRng } from "../game/rng";
import { motifs, SHEET, type Motif } from "../world/murals";

// Malowidła, płaskorzeźby i napisy na ścianach podziemi. Rysuje je kod na jednej kartce dla każdego rodzaju podziemi.

type Pen = CanvasRenderingContext2D;
type Dice = () => number;
/** Pikseli na metr. Rysunki są w centymetrach. */
const SHARP = 128, TAU = Math.PI * 2;
const soot = "#241d1a", ochre = "#a8431f", rust = "#7c2c17", clay = "#d59a52", chalk = "#efe4cf", jade = "#2f7f78", gold = "#d9a93c";

const line = (pen: Pen, color: string, width: number, ...points: (readonly [number, number])[]) => {
  pen.strokeStyle = color; pen.lineWidth = width; pen.lineCap = pen.lineJoin = "round";
  pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke();
};
const shape = (pen: Pen, color: string, ...points: (readonly [number, number])[]) => { pen.fillStyle = color; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); pen.fill(); };
const blob = (pen: Pen, color: string, x: number, y: number, rx: number, ry = rx, turn = 0) => { pen.fillStyle = color; pen.beginPath(); pen.ellipse(x, y, rx, ry, turn, 0, TAU); pen.fill(); };
const ring = (pen: Pen, color: string, width: number, x: number, y: number, r: number, from = 0, to = TAU) => { pen.strokeStyle = color; pen.lineWidth = width; pen.lineCap = "round"; pen.beginPath(); pen.arc(x, y, r, from, to); pen.stroke(); };
/** Spirala jak zwinięty liść paproci, znak maoryskich rzeźbiarzy. */
const curl = (pen: Pen, color: string, width: number, x: number, y: number, r: number, start = 0, way = 1) => {
  pen.strokeStyle = color; pen.lineWidth = width; pen.lineCap = "round"; pen.beginPath();
  for (let t = 0; t <= 1; t += 0.02) { const a = start + way * t * TAU * 1.6, q = r * (1 - t * 0.82); pen[t ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  pen.stroke();
  blob(pen, color, x + Math.cos(start + way * TAU * 1.6) * r * 0.18, y + Math.sin(start + way * TAU * 1.6) * r * 0.18, width * 0.85);
};
/** Wykute w kamieniu: jasna krawędź, ciemny rowek i resztki farby. */
const carve = (pen: Pen, color: string, draw: (color: string) => void) => {
  for (const [shift, tint] of [[2.4, "rgba(255,244,214,.55)"], [-1.6, "rgba(20,14,8,.75)"]] as const) { pen.save(); pen.translate(shift, shift); draw(tint); pen.restore(); }
  draw(color);
};
const person = (pen: Pen, color: string, x: number, y: number, tall: number, arms: "spear" | "up" | "row") => {
  const k = tall / 60;
  blob(pen, color, x, y - 54 * k, 6 * k);
  line(pen, color, 6 * k, [x, y - 46 * k], [x + 1 * k, y - 22 * k]);
  if (arms !== "row") { line(pen, color, 4 * k, [x, y - 24 * k], [x - 11 * k, y]); line(pen, color, 4 * k, [x, y - 24 * k], [x + 13 * k, y - 2 * k]); }
  if (arms === "up") line(pen, color, 4 * k, [x - 18 * k, y - 60 * k], [x, y - 42 * k], [x + 18 * k, y - 60 * k]);
  else line(pen, color, 4 * k, [x - 12 * k, y - 32 * k], [x, y - 42 * k], [x + 17 * k, y - 40 * k]);
  if (arms === "spear") line(pen, soot, 2.4 * k, [x - 22 * k, y - 30 * k], [x + 48 * k, y - 48 * k]);
  if (arms === "row") line(pen, soot, 2.6 * k, [x + 8 * k, y - 46 * k], [x + 22 * k, y - 4 * k]);
};
const beast = (pen: Pen, color: string, x: number, y: number, k: number, spots = false) => {
  pen.save(); pen.translate(x, y); pen.scale(k, k);
  blob(pen, color, 0, -28, 32, 14, -0.05); blob(pen, color, 36, -36, 12, 9, 0.3); shape(pen, color, [30, -44], [33, -52], [38, -43]);
  for (const [a, b] of [[-24, -29], [-14, -11], [14, 11], [24, 30]] as const) line(pen, color, 5, [a, -24], [b, 0]);
  line(pen, color, 4, [-30, -32], [-46, -40], [-52, -54]);
  if (spots) for (let i = 0; i < 9; i++) blob(pen, soot, -22 + (i % 5) * 11, -33 + Math.floor(i / 5) * 9, 2.6);
  pen.restore();
};
const fish = (pen: Pen, color: string, x: number, y: number, k: number) => { blob(pen, color, x, y, 22 * k, 9 * k); shape(pen, color, [x - 18 * k, y], [x - 34 * k, y - 11 * k], [x - 34 * k, y + 11 * k]); blob(pen, chalk, x + 13 * k, y - 2 * k, 2 * k); };
const hand = (pen: Pen, color: string, x: number, y: number, k: number, turn: number) => {
  // Odcisk: farba rozdmuchana wokół dłoni, a sama dłoń zostaje kamieniem.
  const mist = pen.createRadialGradient(x, y, 8 * k, x, y, 36 * k); mist.addColorStop(0, color); mist.addColorStop(0.62, color); mist.addColorStop(1, "transparent");
  pen.fillStyle = mist; pen.beginPath(); pen.arc(x, y, 36 * k, 0, TAU); pen.fill();
  pen.save(); pen.globalCompositeOperation = "destination-out"; pen.translate(x, y); pen.rotate(turn); pen.scale(k, k);
  blob(pen, "#000", 0, 5, 9, 10);
  for (const [a, long] of [[-0.42, 21], [-0.14, 25], [0.12, 24], [0.38, 20], [-1.15, 17]] as const) line(pen, "#000", 5, [Math.sin(a) * 6, 2], [Math.sin(a) * long, 3 - Math.cos(a) * long]);
  pen.restore();
};
/** Wulkan z czerwonym sercem w środku, czyli cała fabuła na jednym rysunku. */
const mountain = (pen: Pen, dark: string, red: string) => {
  line(pen, dark, 6, [12, 176], [76, 70], [92, 82], [110, 80], [124, 70], [188, 176], [12, 176]);
  for (const [x, y, r] of [[96, 48, 13], [118, 32, 16], [92, 18, 12]] as const) ring(pen, dark, 4, x, y, r, 0.5, 5.6);
  shape(pen, red, [100, 156], [74, 124], [82, 108], [100, 116], [118, 108], [126, 124]);
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI; line(pen, red, 3, [100 + Math.cos(a) * 34, 128 + Math.sin(a) * 34], [100 + Math.cos(a) * 44, 128 + Math.sin(a) * 44]); }
};
const text = (pen: Pen, color: string, words: string, width: number, size: number, font: string, y: number, dice?: Dice) => {
  pen.fillStyle = color; pen.textBaseline = "middle"; pen.textAlign = "center"; pen.font = `${font.replace("SIZE", String(size))}`;
  const gap = size * 0.06, letters = [...words].map((letter) => ({ letter, wide: pen.measureText(letter).width + gap })), long = letters.reduce((sum, one) => sum + one.wide, 0), k = Math.min(1, (width - 16) / long);
  pen.save(); pen.translate(width / 2 - (long * k) / 2, y); pen.scale(k, 1);
  let x = 0;
  for (const { letter, wide: step } of letters) {
    pen.save(); pen.translate(x + step / 2, dice ? (dice() - 0.5) * size * 0.16 : 0); if (dice) pen.rotate((dice() - 0.5) * 0.16);
    pen.fillText(letter, 0, 0); pen.restore(); x += step;
  }
  pen.restore();
};
/** Farba przez szablon: litery z okrągłym środkiem mają przerwę na mostek. */
const stencil = (pen: Pen, color: string, words: string, width = 400, size = 58) => {
  text(pen, color, words, width, size, "900 SIZEpx 'Arial Black', Arial, Roboto, sans-serif", 52);
  pen.save(); pen.globalCompositeOperation = "destination-out"; pen.fillRect(0, 50, width, 2.6); pen.restore();
};
/** Nabazgrane w pośpiechu, z zaciekami. */
const scrawl = (pen: Pen, color: string, words: string, dice: Dice) => {
  text(pen, color, words, 400, 56, "italic 700 SIZEpx 'Comic Sans MS', 'Segoe Print', 'Patrick Hand', cursive, sans-serif", 44, dice);
  for (let i = 0; i < 7; i++) { const x = 40 + dice() * 320; line(pen, color, 1.6 + dice() * 1.4, [x, 56], [x + 1, 66 + dice() * 28]); }
};
const chisel = (pen: Pen, words: string, width = 400, size = 46) => carve(pen, "rgba(38,28,18,.8)", (color) => { text(pen, color, words, width, size, "700 SIZEpx Georgia, 'Noto Serif', serif", 52, createRng(words.length * 7 + 3)); });
const tallies = (pen: Pen, color: string, groups: number, dice: Dice) => { for (let g = 0; g < groups; g++) { const x = 14 + (g % 5) * 36, y = 14 + Math.floor(g / 5) * 42; for (let i = 0; i < 4; i++) line(pen, color, 2.4, [x + i * 6, y + dice() * 3], [x + i * 6 + dice() * 2, y + 27 + dice() * 3]); if (g < groups - 1) line(pen, color, 2.4, [x - 4, y + 23], [x + 23, y + 6]); } };

const art: Record<string, (pen: Pen, dice: Dice) => void> = {
  // Jaskinie: węgiel, ochra i kreda.
  hunt(pen) { beast(pen, ochre, 268, 150, 1.5); beast(pen, rust, 352, 90, 0.85); person(pen, soot, 60, 172, 84, "spear"); person(pen, soot, 128, 120, 70, "spear"); person(pen, soot, 26, 90, 58, "spear"); line(pen, soot, 2.5, [196, 82], [252, 104]); },
  canoes(pen) {
    for (const [x, y, k] of [[96, 88, 1], [262, 128, 1.25]] as const) { shape(pen, rust, [x - 80 * k, y - 16 * k], [x - 56 * k, y + 14 * k], [x + 56 * k, y + 14 * k], [x + 84 * k, y - 22 * k], [x + 50 * k, y], [x - 50 * k, y]); for (const dx of [-36, -6, 24]) person(pen, soot, x + dx * k, y + 4 * k, 48 * k, "row"); }
    for (const y of [168, 182]) line(pen, soot, 3, ...Array.from({ length: 26 }, (_, i) => [8 + i * 15, y + (i % 2 ? 5 : -5)] as const));
    ring(pen, ochre, 5, 352, 40, 17); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; line(pen, ochre, 3, [352 + Math.cos(a) * 24, 40 + Math.sin(a) * 24], [352 + Math.cos(a) * 32, 40 + Math.sin(a) * 32]); }
  },
  herd(pen) { beast(pen, clay, 80, 130, 1.25, true); beast(pen, ochre, 186, 92, 0.9); beast(pen, rust, 210, 178, 0.8); beast(pen, ochre, 318, 152, 1.35, true); person(pen, soot, 368, 74, 52, "up"); person(pen, soot, 334, 66, 46, "up"); },
  hands(pen, dice) { for (let i = 0; i < 10; i++) hand(pen, [ochre, rust, soot, clay][i % 4]!, 38 + (i % 5) * 80 + dice() * 14, 48 + Math.floor(i / 5) * 96 + dice() * 22, 0.95 + dice() * 0.3, (dice() - 0.5) * 0.8); },
  sun(pen) { blob(pen, ochre, 100, 82, 26); ring(pen, clay, 5, 100, 82, 38); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; line(pen, i % 2 ? ochre : soot, 5, [100 + Math.cos(a) * 48, 82 + Math.sin(a) * 48], [100 + Math.cos(a) * 70, 82 + Math.sin(a) * 70]); } for (const x of [40, 84, 128, 166]) person(pen, soot, x, 194, 40, "up"); },
  spiral(pen) { curl(pen, soot, 7, 100, 100, 82); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; blob(pen, ochre, 100 + Math.cos(a) * 93, 100 + Math.sin(a) * 93, 4); } },
  volcano(pen) { mountain(pen, soot, ochre); },
  fish(pen) { fish(pen, soot, 70, 50, 1.3); fish(pen, ochre, 134, 96, 1.6); fish(pen, rust, 62, 138, 1.1); fish(pen, soot, 142, 168, 1); },

  // Świątynie: schodkowe meandry i bogowie w stylu Azteków, a obok spirale jak u Maorysów.
  fret(pen) {
    pen.fillStyle = "rgba(120,34,20,.5)"; pen.fillRect(0, 8, 400, 84);
    carve(pen, gold, (color) => { for (const y of [6, 94]) line(pen, color, 5, [0, y], [400, y]); for (let x = 0; x < 400; x += 100) { line(pen, color, 8, [x + 8, 78], [x + 8, 24], [x + 58, 24], [x + 58, 60], [x + 34, 60], [x + 34, 44]); shape(pen, color, [x + 66, 82], [x + 66, 68], [x + 76, 68], [x + 76, 54], [x + 86, 54], [x + 86, 40], [x + 96, 40], [x + 96, 82]); } });
  },
  koru(pen) {
    pen.fillStyle = "rgba(24,74,70,.5)"; pen.fillRect(0, 8, 400, 84);
    carve(pen, chalk, (color) => { for (const y of [6, 94]) line(pen, color, 5, [0, y], [400, y]); for (let x = 0; x < 400; x += 100) { curl(pen, color, 7, x + 30, 44, 24, Math.PI / 2, 1); curl(pen, color, 7, x + 74, 58, 20, -Math.PI / 2, 1); line(pen, color, 6, [x + 30, 68], [x + 56, 78], [x + 98, 84]); } });
  },
  serpent(pen) {
    const body = Array.from({ length: 41 }, (_, i) => [92 + i * 6.6, 108 + Math.sin(i / 4.6) * 42] as const);
    carve(pen, jade, (color) => { line(pen, color, 30, ...body); shape(pen, color, [104, 66], [44, 58], [14, 84], [22, 98], [58, 98], [26, 114], [36, 130], [96, 132], [116, 104]); });
    body.forEach(([x, y], i) => { if (i % 3 === 1 && i < 39) ring(pen, "rgba(16,34,32,.8)", 2.6, x, y, 9, 0.6, 3.6); });
    carve(pen, rust, (color) => { for (let i = 0; i < 6; i++) { const a = -2.3 + i * 0.36; shape(pen, color, [106, 70], [106 + Math.cos(a) * 58 - 5, 74 + Math.sin(a) * 58], [106 + Math.cos(a) * 58 + 9, 74 + Math.sin(a) * 58 + 3], [116, 76]); } for (let i = 0; i < 3; i++) shape(pen, color, [356, 134 - i * 10], [396, 112 - i * 26], [388, 142 - i * 24]); });
    blob(pen, gold, 66, 78, 9); blob(pen, soot, 66, 78, 4); line(pen, rust, 4, [18, 104], [2, 112]); for (const x of [30, 42, 54]) shape(pen, chalk, [x, 98], [x + 8, 98], [x + 4, 108]);
  },
  spirals(pen) { carve(pen, "rgba(122,42,24,.85)", (color) => { curl(pen, color, 9, 94, 100, 74, 0, 1); curl(pen, color, 9, 306, 100, 74, Math.PI, 1); curl(pen, color, 7, 200, 52, 34, Math.PI / 2, -1); curl(pen, color, 7, 200, 148, 34, -Math.PI / 2, -1); for (const [x, y] of [[14, 14], [386, 14], [14, 186], [386, 186]] as const) curl(pen, color, 5, x < 200 ? 22 : 378, y < 100 ? 20 : 180, 15); }); },
  sunstone(pen) {
    blob(pen, "rgba(96,40,22,.45)", 100, 100, 94);
    carve(pen, gold, (color) => { for (const r of [92, 70, 44]) ring(pen, color, 4, 100, 100, r); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; line(pen, color, 4, [100 + Math.cos(a) * 75, 100 + Math.sin(a) * 75], [100 + Math.cos(a) * 87, 100 + Math.sin(a) * 87]); } });
    carve(pen, rust, (color) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, w = 0.2; shape(pen, color, [100 + Math.cos(a - w) * 48, 100 + Math.sin(a - w) * 48], [100 + Math.cos(a) * 68, 100 + Math.sin(a) * 68], [100 + Math.cos(a + w) * 48, 100 + Math.sin(a + w) * 48]); } });
    carve(pen, jade, (color) => { blob(pen, color, 86, 92, 8, 6); blob(pen, color, 114, 92, 8, 6); line(pen, color, 5, [100, 90], [96, 108], [104, 108]); pen.fillStyle = color; pen.fillRect(84, 115, 32, 9); }); shape(pen, ochre, [94, 124], [106, 124], [100, 140]);
  },
  jaguar(pen) { carve(pen, gold, (color) => { for (const s of [-1, 1]) blob(pen, color, 100 + s * 54, 46, 22); blob(pen, color, 100, 98, 74, 68); }); for (const s of [-1, 1]) { blob(pen, soot, 100 + s * 30, 80, 15, 10, s * 0.35); blob(pen, jade, 100 + s * 30, 80, 6); for (const [x, y] of [[56, 84], [60, 106], [44, 124], [20, 46], [48, 56]] as const) ring(pen, soot, 4, 100 + s * x, y, 5, 0.6, 5.4); line(pen, soot, 2, [100 + s * 18, 120], [100 + s * 62, 114]); shape(pen, chalk, [100 + s * 12, 130], [100 + s * 26, 130], [100 + s * 19, 152]); } shape(pen, rust, [84, 100], [116, 100], [100, 116]); line(pen, soot, 5, [66, 130], [100, 124], [134, 130]); },
  glyphs(pen) {
    for (let n = 0; n < 9; n++) { const x = 8 + (n % 3) * 64, y = 8 + Math.floor(n / 3) * 64; carve(pen, ["rgba(120,42,24,.8)", "rgba(36,96,90,.8)", "rgba(60,44,28,.8)"][(n * 2) % 3]!, (color) => {
      pen.strokeStyle = color; pen.lineWidth = 4; pen.beginPath(); pen.roundRect(x, y, 54, 54, 13); pen.stroke();
      if (n % 5 === 0) { ring(pen, color, 4, x + 27, y + 27, 13); blob(pen, color, x + 27, y + 27, 5); } else if (n % 5 === 1) curl(pen, color, 4, x + 27, y + 27, 18); else if (n % 5 === 2) for (const k of [0, 1, 2]) line(pen, color, 5, [x + 12, y + 15 + k * 12], [x + 42 - k * 8, y + 15 + k * 12]);
      else if (n % 5 === 3) shape(pen, color, [x + 27, y + 10], [x + 43, y + 42], [x + 11, y + 42]); else { for (const k of [0, 1, 2, 3]) blob(pen, color, x + 17 + (k % 2) * 20, y + 17 + Math.floor(k / 2) * 20, 5); }
    }); }
  },
  mask(pen) { carve(pen, "rgba(70,38,22,.85)", (color) => { pen.fillStyle = color; pen.beginPath(); pen.roundRect(30, 12, 140, 176, 46); pen.fill(); }); carve(pen, chalk, (color) => { for (const s of [-1, 1]) { ring(pen, color, 6, 100 + s * 32, 72, 19); curl(pen, color, 5, 100 + s * 44, 122, 18, s > 0 ? 0 : Math.PI, s); line(pen, color, 5, [100 + s * 8, 30], [100 + s * 54, 42]); line(pen, color, 5, [100 + s * 6, 42], [100 + s * 50, 54]); } line(pen, color, 6, [100, 58], [90, 104], [110, 104], [100, 58]); }); shape(pen, rust, [64, 142], [136, 142], [124, 170], [100, 176], [76, 170]); shape(pen, ochre, [90, 156], [110, 156], [100, 186]); for (const s of [-1, 1]) blob(pen, jade, 100 + s * 32, 72, 9); },
  heart(pen) { carve(pen, "rgba(46,32,22,.85)", (color) => mountain(pen, color, color === "rgba(46,32,22,.85)" ? ochre : color)); },
  king(pen) {
    carve(pen, "rgba(122,62,30,.9)", (color) => { blob(pen, color, 92, 62, 17, 20); shape(pen, color, [72, 84], [116, 84], [128, 146], [62, 146]); line(pen, color, 13, [80, 146], [70, 188], [58, 190]); line(pen, color, 13, [110, 146], [120, 188], [134, 190]); line(pen, color, 11, [112, 92], [146, 104], [158, 78]); });
    carve(pen, jade, (color) => { for (let i = 0; i < 8; i++) { const a = -2.75 + i * 0.27; line(pen, color, 7, [92, 48], [92 + Math.cos(a) * 58, 58 + Math.sin(a) * 52]); } }); line(pen, gold, 6, [70, 108], [120, 108]); shape(pen, ochre, [160, 78], [144, 58], [150, 48], [160, 53], [170, 48], [176, 58]);
  },

  // Forty: wydrapane w murze przez żołnierzy i więźniów.
  galleon(pen) { const ink = "rgba(40,28,20,.85)"; carve(pen, ink, (color) => { line(pen, color, 4, [70, 128], [96, 172], [286, 172], [330, 108], [280, 122], [120, 128], [70, 128]); for (const [x, y] of [[130, 24], [200, 10], [264, 34]] as const) { line(pen, color, 4, [x, 126], [x, y]); line(pen, color, 3, [x - 30, y + 18], [x + 32, y + 18], [x + 38, y + 56], [x - 26, y + 56], [x - 30, y + 18]); } line(pen, color, 2, ...Array.from({ length: 24 }, (_, i) => [30 + i * 15, 182 + (i % 2) * 7] as const)); for (let i = 0; i < 6; i++) ring(pen, color, 3, 122 + i * 28, 148, 4); }); line(pen, "rgba(130,30,24,.8)", 4, [200, 34], [200, 60]); line(pen, "rgba(130,30,24,.8)", 4, [188, 44], [212, 44]); },
  cross(pen) { carve(pen, "rgba(132,32,26,.8)", (color) => { for (let i = 0; i < 4; i++) { pen.save(); pen.translate(100, 100); pen.rotate((i * TAU) / 4); shape(pen, color, [-9, 0], [-24, -84], [24, -84], [9, 0]); pen.restore(); } }); },
  shield(pen) { carve(pen, "rgba(48,34,22,.85)", (color) => { line(pen, color, 6, [30, 24], [170, 24], [170, 112], [100, 184], [30, 112], [30, 24]); line(pen, color, 4, [100, 24], [100, 180]); line(pen, color, 4, [30, 98], [170, 98]); line(pen, color, 5, [46, 82], [46, 52], [54, 60], [65, 48], [76, 60], [84, 52], [84, 82], [46, 82]); ring(pen, color, 5, 134, 62, 16); line(pen, color, 5, [134, 40], [134, 84]); line(pen, color, 5, [58, 112], [74, 138]); line(pen, color, 5, [74, 112], [58, 138]); }); blob(pen, "rgba(150,34,24,.8)", 128, 126, 9); },
  walk(pen) { chisel(pen, "CAMINAN DE NOCHE"); },
  forgive(pen) { chisel(pen, "DIOS NOS PERDONE"); },
  stone(pen) { chisel(pen, "DEVOLVED LA PIEDRA"); },
  door(pen) { chisel(pen, "NO ABRÁIS LA REJA"); },
  maria(pen) { chisel(pen, "AVE MARÍA PURÍSIMA"); },
  year(pen) { chisel(pen, "1687", 200, 72); },
  days(pen, dice) { tallies(pen, "rgba(32,24,18,.85)", 9, dice); },

  // Bunkry: farba z szablonu i to, co dopisali ostatni żołnierze.
  lift(pen) { stencil(pen, "#e8e2cf", "WINDA", 400, 74); },
  ladder(pen) { stencil(pen, "#e8e2cf", "DRABINA", 400, 70); },
  generator(pen) { stencil(pen, "#e6b93a", "GENERATOR", 400, 66); },
  sector(pen) { stencil(pen, "#2a3330", "SEKTOR B-14"); },
  entry(pen) { stencil(pen, "#a32a1e", "WSTĘP WZBRONIONY"); },
  store(pen) { stencil(pen, "#2a3330", "MAGAZYN NR 3"); },
  order(pen) { stencil(pen, "#a32a1e", "NIE OTWIERAĆ SEJFU"); },
  shift(pen) { stencil(pen, "#2a3330", "WARTA NOCNA 22-6"); },
  light(pen, dice) { scrawl(pen, "#201b18", "nie gaście światła", dice); },
  knock(pen, dice) { scrawl(pen, "#7f1c14", "on znowu puka", dice); },
  rise(pen, dice) { scrawl(pen, "#7f1c14", "zmarli nie leżą", dice); },
  ship(pen, dice) { scrawl(pen, "#201b18", "prosimy o statek", dice); },
  listen(pen, dice) { scrawl(pen, "#201b18", "kamień bije jak serce", dice); },
  danger(pen) { shape(pen, "#dfae2e", [100, 14], [190, 176], [10, 176]); line(pen, "#1d1d1b", 9, [100, 22], [182, 170], [18, 170], [100, 22]); shape(pen, "#1d1d1b", [104, 66], [78, 118], [98, 118], [88, 156], [124, 104], [104, 104], [116, 66]); },
  tally(pen, dice) { tallies(pen, "#27211d", 10, dice); },
  stamp(pen) { stencil(pen, "#2a3330", "12.VI.1943", 200, 40); },
};

/** Czas robi swoje: odpryski, zacieki i całe wytarte miejsca. */
function wear(pen: Pen, { width, height }: Motif, dice: Dice, much: number) {
  const w = width * 100, h = height * 100;
  pen.save(); pen.globalCompositeOperation = "destination-out";
  for (let i = 0; i < w * h * 0.004 * much; i++) { pen.globalAlpha = 0.5 + dice() * 0.5; blob(pen, "#000", dice() * w, dice() * h, 0.6 + dice() ** 4 * 5, 0.6 + dice() ** 4 * 4, dice() * 3); }
  for (let i = 0; i < (width * height * much) / 1.6; i++) {
    const x = dice() * w, y = dice() * h, r = 12 + dice() * 20, fade = pen.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, "rgba(0,0,0,.95)"); fade.addColorStop(0.55, "rgba(0,0,0,.8)"); fade.addColorStop(1, "transparent");
    pen.globalAlpha = 1; pen.fillStyle = fade; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
  }
  pen.restore();
}
const worn: Record<SiteKind, number> = { cave: 1, temple: 0.8, fort: 1.7, bunker: 3.6 };

export function paintMurals(kind: SiteKind): CanvasTexture {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = canvas.height = SHEET * SHARP;
  motifs[kind].forEach((motif, index) => {
    const dice = createRng(4001 + index * 97), k = SHARP / 100;
    pen.save(); pen.setTransform(k, 0, 0, k, motif.u * SHARP, motif.v * SHARP);
    // Margines, żeby sąsiednie rysunki nie wchodziły na siebie.
    pen.beginPath(); pen.rect(motif.band ? 0 : 2, 2, motif.width * 100 - (motif.band ? 0 : 4), motif.height * 100 - 4); pen.clip();
    art[motif.id]!(pen, dice);
    // Napisy przy urządzeniach mają pomagać, więc zostają czytelniejsze.
    wear(pen, motif, dice, motif.at ? 0.7 : worn[kind]);
    pen.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}
export const muralArt = Object.keys(art);
