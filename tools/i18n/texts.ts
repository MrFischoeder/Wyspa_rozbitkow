// Teksty gry w dwóch językach. W kodzie zostają po polsku, a `src/i18n/en.json` trzyma tłumaczenia: klucz to polski tekst, a miejsca na wartości w szablonach to {0}, {1}...
// Przy budowaniu każdy znany tekst zamienia się w wybór języka: `globalThis.EN ? "angielski" : "polski"`.
import { parseSync } from "rolldown/experimental";
import MagicString from "magic-string";

interface Node { type: string; start: number; end: number; [field: string]: any }
export interface Found { node: Node; parent: Node | null; key: string; /** Wartości wstawiane w szablon, a przy zwykłym tekście null. */ parts: Node[] | null }
export type Words = Record<string, string>;

/** Klucz szablonu: treść z numerami w miejscach na wartości. */
const keyOf = (node: Node): string => node.quasis.map((quasi: Node, i: number) => (i ? `{${i - 1}}` : "") + quasi.value.cooked).join("");

/** Przechodzi po kodzie i oddaje każdy tekst, który mógłby zobaczyć gracz. */
export function visit(file: string, code: string, see: (found: Found) => void): void {
  const { program, errors } = parseSync(file, code);
  if (errors.length) throw new Error(`${file}: ${errors[0]!.message}`);
  const walk = (node: any, parent: Node | null, slot: string): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { for (const one of node) walk(one, parent, slot); return; }
    const { type } = node;
    if (typeof type === "string") {
      if (type.startsWith("TS") && !/^TS(AsExpression|SatisfiesExpression|NonNullExpression|TypeAssertion)$/.test(type)) return;
      if (/^(Import|Export(All|Named))/.test(type) && type !== "ExportNamedDeclaration") return;
      if (type === "ExpressionStatement" && node.directive) return;
      // Klucze obiektów i nazwy pól nie są tekstami.
      const isKey = (slot === "key" && /Property|Method/.test(parent?.type ?? "") && !parent!.computed) || (type === "Literal" && slot === "source");
      // Wartość z adresu strony, na przykład `params.get("klatka") === "pusta"`, jest taka sama w obu językach.
      const isParam = parent?.type === "BinaryExpression" && [parent.left, parent.right].some((side: Node) => side.type === "CallExpression" && side.callee.property?.name === "get");
      if (!isKey && !isParam) {
        if (type === "Literal" && typeof node.value === "string") see({ node, parent, key: node.value, parts: null });
        if (type === "TemplateLiteral" && parent?.type !== "TaggedTemplateExpression") see({ node, parent, key: keyOf(node), parts: node.expressions });
      }
    }
    for (const name in node) if (name !== "type" && name !== "start" && name !== "end" && name !== "typeAnnotation" && name !== "typeParameters" && name !== "typeArguments" && name !== "returnType") walk(node[name], typeof type === "string" ? node : parent, typeof type === "string" ? name : slot);
  };
  walk(program, null, "");
}

const template = (text: string, count: number) => "`" + text.replace(/[`\\]|\$\{/g, "\\$&").replace(/\{(\d+)\}/g, (whole, n) => (Number(n) < count ? `\${_${n}}` : whole)) + "`";

/** Wstawia do kodu tłumaczenia. Oddaje null, gdy w pliku nie ma żadnego znanego tekstu. */
export function translate(file: string, code: string, words: Words) {
  const out = new MagicString(code);
  let found = false;
  visit(file, code, ({ node, key, parts }) => {
    const english = words[key];
    if (!Object.hasOwn(words, key) || english === undefined || english === key) return;
    found = true;
    if (!parts?.length) { out.overwrite(node.start, node.end, `(globalThis.EN?${JSON.stringify(english)}:${JSON.stringify(key)})`); return; }
    const names = parts.map((_, i) => `_${i}`), given = parts.map(({ start, end }) => [start, end] as const);
    // Wartości zostają w kodzie raz, więc teksty w ich środku też da się przetłumaczyć.
    out.overwrite(node.start, given[0]![0], `((${names.join(",")})=>globalThis.EN?${template(english, parts.length)}:${template(key, parts.length)})(`);
    for (let i = 1; i < given.length; i++) out.overwrite(given[i - 1]![1], given[i]![0], ",");
    out.overwrite(given.at(-1)![1], node.end, ")");
  });
  return found ? { code: out.toString(), map: out.generateMap({ hires: true }) } : null;
}

const polish = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/, shader = /\bvec[234]\b|gl_|\buniform\b|#include|\bfloat\b/;
/** Czy tekst wygląda na taki, który czyta gracz. */
export const readable = (text: string, isTemplate: boolean): boolean => /\p{L}{2}/u.test(text) && !shader.test(text) && text.length < 6000 && (polish.test(text) || /\p{L}[,.:]? \p{L}/u.test(text) || /^\P{L}*\p{Lu}\p{Ll}+/u.test(text) || (isTemplate && (/\s\p{Ll}{2}/u.test(text) || /(^|[ (>])\p{Ll}{3,}:? ?[ (+{]/u.test(text) && / /.test(text))));
