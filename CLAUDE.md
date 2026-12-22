# Wyspa Rozbitków

Przeglądarkowa gra survivalowa 3D low-poly. Pełny plan, zasady gry i etapy: `PROMPT_WYSPA_ROZBITKOW.md`. Przeczytaj go przed pracą.

**Stan:** etapy 0-3 zrobione, potem zmiana kierunku na chodzenie po wielkich heksach (rozdział 7 planu). Działa siedem heksów, przejścia i dżungla. Od v0.6.0 kosztem czynności jest czas (zegar, noc, głód), a nie energia. Od v0.7.0 jest crafting, obóz działający tylko w pobliżu, tratwa, zapis i wygrana. Od v0.8.0 są nocne ataki zwierząt. Od v0.9.0 jedzenia jest mało, psuje się i odrasta, a tratwa wymaga zapasu. Następny krok wybiera właściciel, np. jaskinie albo większa mapa (rozdział 7). Dawny widok z lotu ptaka jest w historii gita (commit 07ce7e4). Aktualizuj tę linię po każdym etapie.

## Zasady

- Rozmowa, teksty w grze i opisy commitów po polsku. Nazwy w kodzie po angielsku.
- Właściciel pracuje z telefonu: nie proś go o terminal. Sam uruchamiaj testy i oglądaj zrzuty ekranu.
- Jeden etap naraz, potem zatrzymaj się na akceptację.
- `src/game` to czyste funkcje: bez Three.js, DOM i `Math.random()`. Pilnuje tego `tests/architecture.test.ts`.
- Losowość tylko przez `src/game/rng.ts`.
- Akcje (`actions.ts`, `night.ts`) zwracają `{ state, events }` i nie zmieniają podanego stanu. Po zmianie kształtu `GameState` podnieś `SAVE_VERSION` w `save.ts`.
- Po etapie, gdy testy przejdą, wyślij zmiany na `main` (stała zgoda właściciela).
- `src/world/field.ts` (teren heksu), `fieldItems.ts` (rozstawienie rzeczy), `walker.ts` (chodzenie i kolizje) i `hex.ts` też nie znają Three.js.
- Modele powstają z kodu. Nie renderuj SDF na żywo w shaderze.
- Najpierw telefon (380 px, pion, przyciski min. 44 px), potem komputer.
- Nie zmieniaj plików w `reference/`. Repo jest publiczne: żadnych haseł ani kluczy.
- Po każdym etapie podnieś `version` w `package.json`.

## Sprawdzanie

- `npm test`: testy zasad. `BALANCE=1 npx vitest run tests/playthrough.test.ts --silent=false --reporter=verbose` pokazuje, jak często i jak szybko wygrywa bot
- `npm run build`: typy i build
- Adres z `?heks=1&x=95&z=128&kat=0&godzina=19` stawia postać w danym miejscu, wygodne do zrzutów ekranu. Taki adres nie rusza zapisu gry.
- `npm run e2e`: test w przeglądarce na wyniku builda, zrzuty w `test-results/`. Gdy Chromium jest już w systemie, ustaw `CHROMIUM_PATH`.

Push na `main` publikuje grę przez `.github/workflows/deploy.yml`, o ile testy przejdą.
