import { milestones, type MilestoneId } from "./data/milestones";
import type { GameState } from "./state";

// Cele w dzienniku: droga od pierwszego noża do ratunku. Wynikają ze stanu gry, więc nie ma ich w zapisie.

export interface Goal { icon: string; text: string; how: string; done: boolean }

/** Kroki milowe na głównej drodze i wskazówka do każdego. Reszta kroków jest w księdze receptur. */
const way: readonly [MilestoneId, string][] = [
  ["knife", "Zbierz patyki, kamienie i włókna. Nóż ułożysz na siatce craftingu w plecaku."],
  ["fire", "Ułóż ognisko z patyków, a potem rozpal je liściem palmowym i dwoma patykami."],
  ["axe", "Siekierą zetniesz drzewa i palmy."],
  ["hammer", "Bez młotka nie postawisz domu ani warsztatu."],
  ["camp", "Pod dachem nocne zwierzęta są mniej groźne."],
  ["workshop", "W warsztacie zrobisz kilof, łóżka i palisadę."],
  ["kiln", "Piec wypala cegły i gliniane naczynia. Włóż do niego drewno i rozpal go. Potem zbudujesz kuźnię."],
  ["forge", "Kuźnia topi złom z wraków na metal."],
  ["electrics", "Uczy elektryki: kabli, panelu, radiostacji i masztu."],
];

export function goalsOf(state: GameState): Goal[] {
  const has = (id: GameState["buildings"][number]["id"]) => state.buildings.some((one) => one.id === id);
  return [
    ...way.map(([id, how]) => ({ icon: milestones[id].icon, text: milestones[id].goal, how, done: state.milestones.includes(id) })),
    { icon: "☀️", text: "Zbuduj zasilanie.", how: "Panel słoneczny z akumulatorem, najwyżej 25 m od radiostacji.", done: has("solar") },
    { icon: "📻", text: "Napraw radio i postaw radiostację.", how: "Części leżą przy wrakach i w bunkrach.", done: has("radio") },
    { icon: "📡", text: "Postaw maszt radiowy.", how: "Trzy stalowe segmenty są przy wrakach na innych wyspach. Przyholujesz je tratwą.", done: has("tower") },
    { icon: "🏁", text: "Wezwij pomoc przez radio.", how: "Potrzeba naładowanego akumulatora. Możesz też wrócić do domu własną tratwą.", done: state.status === "won" },
  ];
}
/** Pierwszy cel, którego gracz jeszcze nie zrobił. */
export const nextGoal = (state: GameState): Goal | null => goalsOf(state).find(({ done }) => !done) ?? null;
