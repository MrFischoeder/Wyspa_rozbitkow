import type { Words } from "./texts";

// Teksty w plikach HTML. W repozytorium są po polsku, a po zbudowaniu strona jest angielska i sama wraca do polskiego, gdy gracz go wybrał.
const pieces = /<script\b[\s\S]*?<\/script>|<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^>"'])*>|[^<]+/g;
const attributes = /\b(title|aria-label|placeholder|alt|content)="([^"]*\p{L}{2}[^"]*)"/gu;
/** Atrybut `content` to tekst tylko w opisie strony. */
const isText = (tag: string, name: string) => name !== "content" || tag.includes('name="description"');
const letters = /\p{L}{2}/u;

/** Wszystkie polskie teksty na stronie. */
export function pageTexts(html: string): string[] {
  const found = new Set<string>();
  for (const [piece] of html.matchAll(pieces)) {
    if (piece.startsWith("<!") || piece.startsWith("<script")) continue;
    if (piece.startsWith("<")) for (const [, name, text] of piece.matchAll(attributes)) { if (isText(piece, name!)) found.add(text!); } else if (letters.test(piece)) found.add(piece.trim());
  }
  return [...found];
}

const swap = (html: string, words: Words) => html.replace(pieces, (piece) => {
  const say = (text: string) => words[text] ?? text;
  if (piece.startsWith("<!") || piece.startsWith("<script")) return piece;
  if (piece.startsWith("<")) return piece.replace(attributes, (whole: string, name: string, text: string) => (isText(piece, name) ? `${name}="${say(text)}"` : whole));
  return letters.test(piece) ? piece.replace(piece.trim(), () => say(piece.trim())) : piece;
});

/** Działa w przeglądarce przed resztą strony: zamienia angielskie teksty z powrotem na polskie. */
function toPolish(words: Words) {
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const one = node as Text, text = one.data.trim();
    if (Object.hasOwn(words, text) && one.parentNode!.nodeName !== "SCRIPT") one.data = one.data.replace(text, () => words[text]!);
  }
  for (const name of ["title", "aria-label", "placeholder", "alt", "content"]) for (const one of document.querySelectorAll(`[${name}]`)) { const text = one.getAttribute(name)!; if (Object.hasOwn(words, text)) one.setAttribute(name, words[text]!); }
}

/** Strona po angielsku, która przed startem gry sprawdza wybrany język. */
export function bilingual(html: string, words: Words, key: string): string {
  const back: Words = {};
  for (const text of pageTexts(html)) {
    const english = words[text];
    if (english === undefined) throw new Error(`Brak tłumaczenia tekstu ze strony: ${text}`);
    if (back[english] !== undefined && back[english] !== text) throw new Error(`Dwa polskie teksty na stronie mają to samo tłumaczenie: ${english}`);
    if (english !== text) back[english] = text;
  }
  const choose = `<script>globalThis.EN=true;try{globalThis.EN=localStorage.getItem(${JSON.stringify(key)})!=="pl"}catch{}if(!EN)document.documentElement.lang="pl"</script>`;
  const turn = `<script>if(!EN)(${toPolish})(${JSON.stringify(back).replaceAll("<", "\\u003c")})</script>`;
  return swap(html, words).replace('<html lang="pl">', '<html lang="en">').replace("<head>", () => `<head>${choose}`).replace("</body>", () => `${turn}</body>`);
}

/** Strona w jednym języku na stałe, na przykład poradnik. Kto wybrał drugi język, przechodzi na jego stronę. */
export function fixed(html: string, words: Words, key: string, english: boolean, other: string): string {
  const go = `<script>globalThis.EN=${english};try{if((localStorage.getItem(${JSON.stringify(key)})==="pl")===${english})location.replace(${JSON.stringify(other)}+location.search+location.hash)}catch{}</script>`;
  return (english ? swap(html, words).replace('<html lang="pl">', '<html lang="en">') : html).replace("<head>", () => `<head>${go}`);
}
