import { shelves, wholeShelf, type Listed } from "../game/data/workshop";

// Menu wersji deweloperskiej (`?warsztat`). Zwykła gra go nie tworzy.

export interface Knob { label: string; /** Dla przełącznika: czy jest włączony. */ on?: () => boolean; run(): void }
export interface WorkshopActions { put(wares: readonly Listed[], name: string): void; knobs: readonly { title: string; list: readonly Knob[] }[] }

const make = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, props: Partial<HTMLElementTagNameMap[Tag]> = {}, children: Node[] = []) => { const one = Object.assign(document.createElement(tag), props); one.append(...children); return one; };

export function createWorkshop({ put, knobs }: WorkshopActions): { isOpen(): boolean; close(): void } {
  let shelf = "plants";
  const body = make("div", { id: "lab-body" }), tabs = make("nav"), sheet = make("div", { id: "lab", hidden: true });
  const open = make("button", { id: "lab-open", type: "button", textContent: "⚗️ Postaw" });
  const close = () => { sheet.hidden = true; };
  const choice = (icon: string, name: string, run: () => void) => make("button", { type: "button", onclick: run }, [make("b", { textContent: icon }), make("span", { textContent: name })]);
  const draw = () => {
    tabs.replaceChildren(...[...shelves, { id: "world", icon: "🌤️", name: "Świat i ustawienia" }].map(({ id, icon, name }) => {
      const tab = make("button", { type: "button", textContent: icon, title: name, onclick: () => { shelf = id; draw(); body.scrollTop = 0; } });
      tab.setAttribute("aria-label", name);
      tab.setAttribute("aria-pressed", String(id === shelf));
      return tab;
    }));
    const shown = shelves.find(({ id }) => id === shelf);
    if (!shown) {
      body.replaceChildren(...knobs.flatMap(({ title, list }) => [make("h3", { textContent: title }), make("div", { className: "wide" }, list.map(({ label, on, run }) => {
        const knob = make("button", { type: "button", textContent: `${on ? (on() ? "✅ " : "") : ""}${label}`, onclick: () => { run(); if (on) draw(); else close(); } });
        if (on) knob.setAttribute("aria-pressed", String(on()));
        return knob;
      }))]));
      return;
    }
    body.replaceChildren(
      make("h3", { textContent: shown.name }),
      ...(shown.id === "kits" ? [make("p", { textContent: "Przed tobą stanie skrzynia ze składnikami i narzędziami na trzy sztuki, a obok potrzebny warsztat." })] : []),
      ...(shown.all ? [make("div", { className: "wide" }, [make("button", { type: "button", textContent: `Postaw wszystko (${shown.wares.length})${["tools", "materials", "food"].includes(shown.id) ? " w skrzyniach" : ""}`, onclick: () => { close(); put(wholeShelf(shown), shown.name); } })])] : []),
      make("div", { className: "grid" }, shown.wares.map((one) => choice(one.icon, one.name, () => { close(); put([one], one.name); }))),
    );
  };
  const shut = make("button", { type: "button", textContent: "✕", onclick: close });
  shut.setAttribute("aria-label", "Zamknij");
  sheet.append(make("section", {}, [make("header", {}, [make("h2", { textContent: "⚗️ Wersja deweloperska" }), shut]), tabs, body]));
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "Wersja deweloperska");
  sheet.addEventListener("click", (event) => { if (event.target === sheet) close(); });
  open.addEventListener("click", () => { draw(); sheet.hidden = false; });
  document.body.append(open, sheet);
  document.body.classList.add("workshop");
  return { isOpen: () => !sheet.hidden, close };
}
