// Drewno i pergamin interfejsu: rysunki SVG składane z kodu i podawane do CSS jako zmienne.

/** Powtarzalna nierówność od -1 do 1, żeby nic nie było równe jak z maszyny. */
const uneven = (seed: number, at: number) => (Math.sin(at * 3 + seed) + Math.sin(at * 5 + seed * 2.3) * 0.6 + Math.sin(at * 9 + seed * 4.1) * 0.35) / 1.95;
const round = (value: number) => Math.round(value * 10) / 10;

/** Nierówny okrąg wokół (100, 100). */
function loop(radius: number, wobble: number, seed: number): string {
  const points = Array.from({ length: 48 }, (_, i) => { const angle = (i / 48) * Math.PI * 2, r = radius + uneven(seed, angle) * wobble; return `${round(100 + Math.cos(angle) * r)} ${round(100 + Math.sin(angle) * r)}`; });
  return `M${points.join("L")}Z`;
}
const svg = (width: number, height: number, body: string, stretch = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"${stretch ? ' preserveAspectRatio="none"' : ""}>${body}</svg>`;

/** Plaster pnia z korą, słojami i pęknięciami. */
export function logSlice([light, wood, ring]: readonly [string, string, string], seed: number): string {
  const rings = [80, 70, 61, 51, 42, 32, 23, 13].map((radius, i) => `<path d="${loop(radius, 1.5 + radius * 0.035, seed + i * 0.13)}" fill="none" stroke="${ring}" stroke-width="${i % 3 === 0 ? 2.6 : 1.5}" opacity="${i % 2 ? 0.45 : 0.65}"/>`).join("");
  const cracks = [0.5, 2.3, 3.9, 5.4].map((angle, i) => { const from = 84, to = 50 + i * 9, bend = angle + 0.07; return `<path d="M${round(100 + Math.cos(angle - 0.03) * from)} ${round(100 + Math.sin(angle - 0.03) * from)}L${round(100 + Math.cos(bend) * to)} ${round(100 + Math.sin(bend) * to)}L${round(100 + Math.cos(angle + 0.03) * from)} ${round(100 + Math.sin(angle + 0.03) * from)}Z" fill="#3a2212" opacity="0.7"/>`; }).join("");
  return svg(200, 200, `<defs><radialGradient id="g" cx="42%" cy="36%"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${wood}"/></radialGradient></defs>
<path d="${loop(96, 3, seed)}" fill="#2a170c"/><path d="${loop(92, 3, seed)}" fill="#6d4425"/><path d="${loop(85, 2.4, seed + 1)}" fill="url(#g)" stroke="#3a2212" stroke-width="2.5"/>${rings}${cracks}`);
}

/** Podstawa joysticka: wygięta gałąź związana sznurem, w środku prześwit. */
export function hoop(): string {
  const grain = [90, 85, 80, 76].map((radius, i) => `<path d="${loop(radius, 1.8, 2 + i * 0.4)}" fill="none" stroke="#5d3a1f" stroke-width="1.6" stroke-dasharray="${26 + i * 9} ${7 + i * 5}" opacity="0.75"/>`).join("");
  const ropes = [45, 135, 225, 315].map((turn) => `<g transform="rotate(${turn} 100 100)">${[-9, -3, 3, 9].map((x) => `<rect x="${97 + x}" y="2" width="6" height="28" rx="3" fill="#dfc08a" stroke="#4a2d16" stroke-width="1.6" transform="rotate(7 ${100 + x} 16)"/>`).join("")}</g>`).join("");
  const marks = [0, 90, 180, 270].map((turn) => `<path transform="rotate(${turn} 100 100)" d="M100 33L109 46L100 42.5L91 46Z" fill="#fff0cf" stroke="#2a170c" stroke-width="2" opacity="0.85"/>`).join("");
  return svg(200, 200, `<circle cx="100" cy="100" r="72" fill="#1c0f07" opacity="0.26"/><path fill-rule="evenodd" d="${loop(98, 2, 2)}${loop(69, 2, 3)}" fill="#2a170c"/><path fill-rule="evenodd" d="${loop(95, 2, 2)}${loop(72, 2, 3)}" fill="#a26b39"/><path d="${loop(88, 2, 2.4)}" fill="none" stroke="#c78f55" stroke-width="7" opacity="0.7"/>${grain}${ropes}${marks}`);
}

/** Deska z wystrzępionymi końcami, słojami i gwoździami. Rozciąga się do wielkości przycisku. */
export function plank([light, wood, grain]: readonly [string, string, string], seed: number): string {
  const edge = (y: number, from: number, to: number) => Array.from({ length: 9 }, (_, i) => { const x = from + ((to - from) * i) / 8; return `${round(x)} ${round(y + uneven(seed + y, x / 23) * 2)}`; });
  const end = (x: number, from: number, to: number) => Array.from({ length: 5 }, (_, i) => `${round(x + (i % 2 ? 4 : 0) * (x < 100 ? 1 : -1))} ${round(from + ((to - from) * (i + 0.5)) / 5)}`);
  const shape = `M${[...edge(4, 6, 194), ...end(197, 5, 55), ...edge(56, 194, 6), ...end(3, 55, 5)].join("L")}Z`;
  const lines = [14, 22, 31, 40, 48].map((y, i) => `<path d="M8 ${y}C60 ${round(y + uneven(seed, i) * 5)} 130 ${round(y - uneven(seed, i + 3) * 6)} 192 ${round(y + uneven(seed, i + 5) * 3)}" fill="none" stroke="${grain}" stroke-width="${i % 2 ? 1 : 1.7}" opacity="0.5"/>`).join("");
  return svg(200, 60, `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${wood}"/></linearGradient></defs><path d="${shape}" fill="url(#g)" stroke="#2a170c" stroke-width="3.5" stroke-linejoin="round"/>${lines}<path d="M12 8H188" stroke="#fff" stroke-width="1.5" opacity="0.25"/>`, true);
}

/** Stary papier: plamy i zagniecenia, które układają się obok siebie bez szwu. */
export function parchment(): string {
  const spots = Array.from({ length: 16 }, (_, i) => { const x = (i * 97 + 31) % 300, y = (i * 61 + 47) % 300, r = 22 + ((i * 37) % 46); return [0, -300, 300].flatMap((dx) => [0, -300, 300].map((dy) => `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="url(#s)"/>`)).join(""); }).join("");
  const specks = Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 83 + 11) % 298}" cy="${(i * 139 + 23) % 298}" r="${0.6 + (i % 3) * 0.4}" fill="#8a6236" opacity="0.35"/>`).join("");
  return svg(300, 300, `<defs><radialGradient id="s"><stop offset="0" stop-color="#b98a4e" stop-opacity="0.16"/><stop offset="1" stop-color="#b98a4e" stop-opacity="0"/></radialGradient></defs><rect width="300" height="300" fill="#f0dfb8"/>${spots}${specks}`);
}

const url = (picture: string) => `url("data:image/svg+xml,${encodeURIComponent(picture)}")`;
/** Wstawia rysunki do CSS. Wystarczy raz, na starcie. */
export function carve(root: HTMLElement): void {
  const pictures = {
    knob: logSlice(["#edc68b", "#c08a4e", "#7d5128"], 1), hoop: hoop(), slice: logSlice(["#f6cf86", "#d99a45", "#8a5522"], 4), hot: logSlice(["#ffc46b", "#e0662c", "#8a2f12"], 4),
    plank: plank(["#c99259", "#9a6334", "#5b3819"], 1), dark: plank(["#83542d", "#5a3719", "#2f1b0b"], 2), bright: plank(["#f3cb7c", "#d1953f", "#8a5522"], 3), pale: plank(["#e6cfa0", "#cfae78", "#9c7845"], 5), blood: plank(["#c9583a", "#8f2f1b", "#5a190c"], 6), parchment: parchment(),
  };
  for (const [name, picture] of Object.entries(pictures)) root.style.setProperty(`--${name}`, url(picture));
}
