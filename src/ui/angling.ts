import { fieldOf, isPole, type Angling } from "../game/fishing";

/** Okienko łowienia, to samo w zwykłej grze i na wspólnej wyspie. Bez podpowiedzi (`told`) gracz sam musi zobaczyć branie po spławiku i wędce. */
export function createAnglingBar(find: (id: string) => HTMLElement, setAction: (action: { verb: string; detail: string }) => void) {
  const share = (v: number) => `${(Math.max(0, Math.min(1, v)) * 100).toFixed(1)}%`;
  const textOf = ({ phase, tool, hit, tugging, throws }: Angling, told: boolean): string => {
    switch (phase) {
      case "cast": return tool === "castNet" ? "Zarzucasz sieć…" : "Zarzucasz wędkę…";
      case "land": return "Masz ją!";
      case "haul": return hit ? "Ryby w sieci! Trzymaj i wciągaj." : "Pusto. Wciągasz sieć.";
      case "bite": case "nibble": case "wait": return told && phase === "bite" ? "Bierze! Zatnij!" : told ? "Patrz na spławik. Drgnie, gdy ryba skubie, a zniknie pod wodą, gdy bierze." : "Patrz na spławik i na wędkę.";
      case "look": return "Wypatrujesz ryb pod wodą…";
      case "aim": return `Jest! Rzuć, gdy cień wpłynie na zielone pole. Rzuty: ${throws}`;
      default: return tugging ? "Szarpie! Puść!" : "Trzymaj i ciągnij, ale nie zerwij żyłki.";
    }
  };
  const actionOf = ({ phase, tool, hit }: Angling, told: boolean): { verb: string; detail: string } => {
    switch (phase) {
      case "cast": return { verb: "Czekaj", detail: "Rzut" };
      case "land": return { verb: "Czekaj", detail: "Wyjmujesz rybę" };
      case "haul": return hit ? { verb: "Wciągaj", detail: "Trzymaj przycisk" } : { verb: "Czekaj", detail: "Wciągasz sieć" };
      case "bite": return { verb: "Zatnij!", detail: told ? "Teraz" : "Gdy ryba bierze" };
      case "nibble": case "wait": return told ? { verb: "Czekaj", detail: "Patrz na spławik" } : { verb: "Zatnij!", detail: "Gdy ryba bierze" };
      case "look": return { verb: "Czekaj", detail: "Szukasz ryb" };
      case "aim": return { verb: "Rzuć", detail: tool === "castNet" ? "Sieć" : isPole(tool) ? "Włócznia" : "" };
      default: return { verb: "Ciągnij", detail: "Trzymaj przycisk" };
    }
  };
  return {
    show(now: Angling, told: boolean): void {
      const { phase, tool } = now, box = find("angling"), field = find("angling-field"), mark = find("angling-mark");
      box.hidden = false;
      document.body.dataset.fishing = phase === "reel" && now.tugging ? "tug" : phase;
      box.classList.toggle("bite", told && phase === "bite");
      find("angling-text").textContent = textOf(now, told);
      find("angling-bar").hidden = phase !== "aim" && phase !== "reel";
      find("angling-way").hidden = phase !== "reel" && phase !== "haul";
      field.style.left = phase === "aim" ? share(now.field - fieldOf(tool) / 2) : "0";
      field.style.width = phase === "aim" ? share(fieldOf(tool)) : share(now.tension);
      field.style.background = phase === "reel" && now.tension > 0.7 ? "#e0452b" : "";
      mark.hidden = phase !== "aim";
      mark.style.left = share(now.mark);
      find("angling-done").style.width = share(now.progress);
      setAction(actionOf(now, told));
    },
    hide(): void { find("angling").hidden = true; document.body.dataset.fishing = ""; },
  };
}
