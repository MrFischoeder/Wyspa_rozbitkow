# Wyspa Rozbitków

Przeglądarkowa gra survivalowa 3D low-poly. Pełny plan, zasady gry i etapy: `PROMPT_WYSPA_ROZBITKOW.md`. Przeczytaj go przed pracą.

**Stan:** etapy 0 i 1 zrobione. Następny: etap 2 (wyspa 3D). Aktualizuj tę linię po każdym etapie.

## Zasady

- Rozmowa, teksty w grze i opisy commitów po polsku. Nazwy w kodzie po angielsku.
- Właściciel pracuje z telefonu: nie proś go o terminal. Sam uruchamiaj testy i oglądaj zrzuty ekranu.
- Jeden etap naraz, potem zatrzymaj się na akceptację.
- `src/game` to czyste funkcje: bez Three.js, DOM i `Math.random()`. Pilnuje tego `tests/architecture.test.ts`.
- Losowość tylko przez `src/game/rng.ts`.
- Akcje (`actions.ts`, `night.ts`) zwracają `{ state, events }` i nie zmieniają podanego stanu. Po zmianie kształtu `GameState` podnieś `SAVE_VERSION` w `save.ts`.
- Po etapie, gdy testy przejdą, wyślij zmiany na `main` (stała zgoda właściciela).
- Modele powstają z kodu. Nie renderuj SDF na żywo w shaderze.
- Najpierw telefon (380 px, pion, przyciski min. 44 px), potem komputer.
- Nie zmieniaj plików w `reference/`. Repo jest publiczne: żadnych haseł ani kluczy.
- Po każdym etapie podnieś `version` w `package.json`.

## Sprawdzanie

- `npm test`: testy zasad. `BALANCE=1 npx vitest run tests/playthrough.test.ts --silent=false --reporter=verbose` pokazuje, jak często i jak szybko wygrywa bot
- `npm run build`: typy i build
- `npm run e2e`: test w przeglądarce na wyniku builda, zrzuty w `test-results/`. Gdy Chromium jest już w systemie, ustaw `CHROMIUM_PATH`.

Push na `main` publikuje grę przez `.github/workflows/deploy.yml`, o ile testy przejdą.
