# Wyspa Rozbitków

Przeglądarkowa gra survivalowa 3D low-poly. Pełny plan, zasady gry i etapy: `PROMPT_WYSPA_ROZBITKOW.md`. Przeczytaj go przed pracą.

**Stan:** etap 0 zrobiony. Następny: etap 1 (zasady gry). Aktualizuj tę linię po każdym etapie.

## Zasady

- Rozmowa, teksty w grze i opisy commitów po polsku. Nazwy w kodzie po angielsku.
- Właściciel pracuje z telefonu: nie proś go o terminal. Sam uruchamiaj testy i oglądaj zrzuty ekranu.
- Jeden etap naraz, potem zatrzymaj się na akceptację.
- `src/game` to czyste funkcje: bez Three.js, DOM i `Math.random()`. Pilnuje tego `tests/architecture.test.ts`.
- Losowość tylko przez `src/game/rng.ts`.
- Modele powstają z kodu. Nie renderuj SDF na żywo w shaderze.
- Najpierw telefon (380 px, pion, przyciski min. 44 px), potem komputer.
- Nie zmieniaj plików w `reference/`. Repo jest publiczne: żadnych haseł ani kluczy.
- Po każdym etapie podnieś `version` w `package.json`.

## Sprawdzanie

- `npm test`: testy zasad
- `npm run build`: typy i build
- `npm run e2e`: test w przeglądarce na wyniku builda, zrzuty w `test-results/`. Gdy Chromium jest już w systemie, ustaw `CHROMIUM_PATH`.

Push na `main` publikuje grę przez `.github/workflows/deploy.yml`, o ile testy przejdą.
