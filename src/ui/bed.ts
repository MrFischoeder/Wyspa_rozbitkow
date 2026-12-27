import { BERTH, SLEEP } from "../game/data/balance";
import { tells } from "../game/mode";
import { berthOf, BERTHS, canDoze, nightRisk, sleepMinutes, sleepQuality, sleepsAtNight, sleepsPastDawn } from "../game/night";
import type { GameState } from "../game/state";
import { containersNearby, isNight } from "../game/turn";
import { describeRisk } from "./hud";

/** Okno „czy chcesz się położyć”, to samo w zwykłej grze i na wspólnej wyspie. Przy łóżku i w szałasie zdrowy może się też zdrzemnąć w dzień. */
export function createBedside(element: (id: string) => HTMLElement, { say, lieDown, calm = false }: { say(text: string): void; lieDown(nap: boolean): void; /** Nie ma zwierząt, więc nie ma też o czym ostrzegać. */ calm?: boolean }) {
  const bed = element("bed"), nap = element("bed-nap"), sleep = element("bed-sleep"), close = () => { bed.hidden = true; };
  nap.addEventListener("click", () => { close(); lieDown(true); });
  sleep.addEventListener("click", () => { close(); lieDown(false); });
  element("bed-close").addEventListener("click", close);
  return {
    close,
    isOpen: () => !bed.hidden,
    ask(state: GameState): void {
      const berth = berthOf(state), napping = berth !== null && !isNight(state) && state.minute < SLEEP.evening;
      if (!canDoze(state) && !napping) return say("Nie chce ci się spać. Połóż się po 18:00 albo gdy masz rany do wyleczenia. Drzemkę utnij sobie w łóżku albo w szałasie.");
      element("bed-title").textContent = berth ? BERTHS[berth.kind].title : "Sen";
      nap.hidden = !napping;
      sleep.hidden = !canDoze(state);
      if (!canDoze(state)) {
        element("bed-text").textContent = `Chcesz się zdrzemnąć? ${tells(state) ? `Miną ${BERTH.nap / 60} godziny, a wstać` : "Wstać"} możesz w każdej chwili.`;
        bed.hidden = false;
        return nap.focus();
      }
      const minutes = sleepMinutes(state), { health, sleptWell, sheltered } = sleepQuality(state);
      element("bed-text").textContent = [
        tells(state) ? `Zdrowie ${Math.ceil(state.health)} → ${Math.min(100, Math.ceil(state.health + (health * minutes) / 60))}.` : "",
        "Wstać możesz w każdej chwili.",
        !sleptWell ? "Głód albo pragnienie nie dadzą ci się wyspać." : berth?.kind === "bunk" && sheltered ? "Wygodnie, więc siły wrócą szybciej." : berth && !sheltered ? "Nad łóżkiem nie ma dachu." : sheltered || state.sailing !== null ? "" : "W schronieniu sen jest lepszy.",
        !calm && tells(state) && sleepsAtNight(state) ? describeRisk(nightRisk(state)) : "",
        tells(state) && sleepsPastDawn(state) && [state.inventory, ...containersNearby(state).map((box) => box.items)].flat().some(({ old }) => (old ?? 0) > 0) ? "Wczorajsze jedzenie zepsuje się do rana, zjedz je teraz." : "",
      ].filter(Boolean).join(" ");
      sleep.textContent = "🌙 Śpij";
      bed.hidden = false;
      sleep.focus();
    },
  };
}
