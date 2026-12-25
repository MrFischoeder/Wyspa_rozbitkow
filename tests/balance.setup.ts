import { SLOTS, TRIAL } from "../src/game/data/balance";

// Na czas testowania gry stosy i miejsca są większe (`TRIAL`). Zasady sprawdzamy w docelowym balansie, żeby nadal działały, gdy tryb testowy zniknie.
SLOTS.pockets = 12;
TRIAL.stack = 0;
