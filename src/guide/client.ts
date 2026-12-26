import "@fontsource-variable/overpass";
import "@fontsource/caveat-brush/latin-400.css";
import "@fontsource/caveat-brush/latin-ext-400.css";
import "./guide.css";
import { switchLanguage } from "../ui/language";

document.querySelector("#language")!.addEventListener("click", switchLanguage);

// Cała treść jest już na stronie. Skrypt tylko obsługuje mapę, wyszukiwarkę i odsyłacze.

const all = <T extends Element>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];
const picked = document.querySelector<HTMLElement>("#picked")!, map = document.querySelector<HTMLElement>("#map")!;

const pick = (spot: Element) => {
  for (const one of all(".spot", map)) one.classList.toggle("on", one === spot);
  const card = document.querySelector(`#teren-${spot.getAttribute("data-zone")}`)!.cloneNode(true) as HTMLElement;
  card.removeAttribute("id");
  picked.replaceChildren(card);
};
for (const spot of all<SVGElement>(".spot", map)) {
  // Na telefonie opis jest pod mapą, więc strona sama się do niego przesuwa.
  spot.addEventListener("click", () => { pick(spot); if (picked.getBoundingClientRect().top > innerHeight - 160) picked.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); });
  spot.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(spot); } });
}
const press = (buttons: readonly HTMLButtonElement[], button: HTMLButtonElement) => { for (const one of buttons) one.setAttribute("aria-pressed", String(one === button)); };
const layers = all<HTMLButtonElement>("#layers button");
for (const button of layers) button.addEventListener("click", () => { press(layers, button); map.dataset.layer = button.dataset.layer; });
map.dataset.layer = layers[0]!.dataset.layer;
pick(map.querySelector('.spot[data-zone="0"]')!);

const find = document.querySelector<HTMLInputElement>("#find")!, groups = all<HTMLButtonElement>("#groups button"), found = document.querySelector("#found")!, recipes = all<HTMLElement>("#recipes .recipe");
/** Wyszukuje bez polskich znaków, bo na telefonie często się je pomija. */
const plain = (text: string) => text.toLowerCase().replaceAll("ł", "l").normalize("NFD").replace(/\p{M}/gu, "");
const sift = () => {
  const group = groups.find((one) => one.getAttribute("aria-pressed") === "true")!.dataset.group!, words = plain(find.value).split(/\s+/).filter(Boolean);
  let count = 0;
  for (const one of recipes) {
    const fits = (!group || one.dataset.group === group) && words.every((word) => plain(one.dataset.find!).includes(word));
    one.hidden = !fits;
    if (fits) count++;
  }
  found.textContent = count ? `Receptury: ${count}` : "Nic nie pasuje. Spróbuj innego słowa albo wybierz „Wszystkie”.";
};
find.addEventListener("input", sift);
for (const button of groups) button.addEventListener("click", () => { press(groups, button); sift(); });

/** Odsyłacz do ukrytej receptury albo zwiniętej strony dziennika najpierw ją odsłania. */
const reveal = () => {
  const goal = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (!goal) return;
  if (goal.hidden) { find.value = ""; press(groups, groups[0]!); sift(); }
  if (goal instanceof HTMLDetailsElement) goal.open = true;
  goal.scrollIntoView();
};
window.addEventListener("hashchange", reveal);
reveal();
