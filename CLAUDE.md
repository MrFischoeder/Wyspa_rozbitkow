# Wyspa Rozbitków

Przeglądarkowa gra survivalowa 3D low-poly. Pełny plan, zasady gry i etapy: `PROMPT_WYSPA_ROZBITKOW.md`. Przeczytaj go przed pracą. Kolejność i wartości nowych materiałów i receptur: `KATALOG_CRAFTINGU.md`.

**Stan:** etapy 0-3 zrobione, potem zmiana kierunku na chodzenie po wielkich heksach (rozdział 7 planu). Od v0.6.0 kosztem czynności jest czas (zegar, noc, głód). Od v0.7.0 jest crafting, obóz działający tylko w pobliżu, tratwa, zapis i wygrana. Od v0.8.0 są nocne ataki zwierząt. Od v0.9.0 jedzenia jest mało, psuje się i odrasta, a tratwa wymaga zapasu. Od v0.10.0 są jaskinie i ruiny: osobne labirynty z ciemnością, pułapkami i materiałami. Od v0.11.0 jest archipelag: sześć wysp, cztery typy łodzi, żegluga i powrót do domu kutrem. Od v0.12.0 jest nurkowanie: sześć zatopionych wraków, oddech, rurka, butle i płetwy. Od v0.13.0 jest energia, zegar płynie sam przez całą dobę, a noc jest grywalna. Od v0.14.0 jest modułowa baza: plan domu, miejsce na ziemi, budowa po częściach i chodzenie po piętrach. Od v0.15.0 cały archipelag to jedna ciągła mapa bez przejść między heksami. Od v0.16.0 jest modułowa tratwa: jedyna łódź, budowana z części według planu, także na powrót do domu. Od v0.17.0 są pojemniki i plecak: stosy o ograniczonej wielkości, kosze i skrzynie na ziemi, w domu i na tratwie. Od v0.18.0 drzewa mają losowe konary, liany zwisają z drzew, broń albo światło trzyma się w ręce (`hand`), a z plaży można popłynąć wpław (`swimming`). Od v0.19.0 są wielkie ruiny, po których się chodzi. Od v0.20.0 praca trwa kilka sekund na ekranie i nie przesuwa zegara, a sen widać i można go przerwać. Od v0.21.0 w pięciu jaskiniach i bunkrach są zalane tunele (`tunnel` w stanie). Od v0.22.0 latarka działa na baterie (`charge`). Od v0.23.0 na lądzie leżą samoloty, statki i kontenery. Od v0.24.0 jest krok K1 nowego craftingu: półprodukty, wymagane narzędzia i ich zużywanie się. Kroki K2-K8 czekają (kolejka w rozdziale 7). Dawny widok z lotu ptaka jest w historii gita (commit 07ce7e4). Aktualizuj tę linię po każdym etapie.

## Zasady

- Rozmowa, teksty w grze i opisy commitów po polsku. Nazwy w kodzie po angielsku.
- Właściciel pracuje z telefonu: nie proś go o terminal. Sam uruchamiaj testy i oglądaj zrzuty ekranu.
- Jeden etap naraz. Właściciel zgodził się (po v0.19.0), żeby kolejne zaplanowane etapy robić po kolei bez czekania na akceptację. Każdy publikuj osobno. Zatrzymaj się dopiero przed czymś, co wymaga jego decyzji, np. przed trybem dla wielu graczy.
- `src/game` to czyste funkcje: bez Three.js, DOM i `Math.random()`. Pilnuje tego `tests/architecture.test.ts`.
- Losowość tylko przez `src/game/rng.ts`.
- Akcje (`actions.ts`, `night.ts`) zwracają `{ state, events }` i nie zmieniają podanego stanu. Po zmianie kształtu `GameState` podnieś `SAVE_VERSION` w `save.ts`.
- Po etapie, gdy testy przejdą, wyślij zmiany na `main` (stała zgoda właściciela).
- Czas: zegar przesuwa `passTime` w `turn.ts`, a świt, zmrok i ataki zwierząt są w `day.ts`. Zdarzenia i drobne zmiany stanu trzyma `effects.ts`. Koszty energii i tempo zegara: `PER_HOUR`, `CLOCK` i `SLEEP` w `data/balance.ts`.
- Praca nie przesuwa zegara. `work` w danych to wysiłek (energia, głód), a sekundy na ekranie liczy z niego `jobSeconds`. W `main.ts` praca idzie przez `toil`: animacja, a wynik liczony na końcu z aktualnego stanu. Sen to kolejne `doze` z `night.ts` i `wakesUp`, w testach cały sen robi `sleep` z `tests/helpers.ts`.
- Mapa jest jedna: wszystkie miejsca w stanie gry to metry od środka mapy (`zoneCenter`, `zoneUnder` w `zones.ts`), a `zone` mówi tylko, na którym heksie jest gracz. `createLand` w `field.ts` składa tereny heksów w całość. Rzeczy na heksie mają w `gathered` numer liczony w heksie, a na mapie `worldId`. Rozstawia je proces w tle (`scatter.ts`, `scatter.worker.ts`).
- `landMesh.ts` rysuje cały archipelag: dokładne kawałki przy graczu i uproszczone płyty dalej. Po zmianach sprawdź liczbę trójkątów i draw calls na wszystkich 17 heksach i we wszystkich kierunkach (limit 150 tys. i 100). Mierz dopiero, gdy mapa doczyta się w całości (`stream(gracz, true)`), bo wcześniej wynik jest zaniżony.
- `src/world/field.ts` (teren), `fieldItems.ts` (rozstawienie rzeczy), `walker.ts` (chodzenie i kolizje) i `hex.ts` też nie znają Three.js.
- Wnętrza jaskiń i ruin: lista w `src/game/data/sites.ts`, układ w `src/world/interior.ts` (też bez Three.js), wygląd w `interiorMesh.ts`. Zalany tunel z komorą leży poza siatką labiryntu (`annex`, `bounds`), a jego długość i łupy są w `sites.ts`; `furnish` rozstawia rzeczy tylko w labiryncie (`isMaze`), a łupy z komory dopisuje na końcu. Archipelag i wnętrze mają wspólny opis podłoża `Ground` z `field.ts`.
- Wraki na lądzie: lista i łupy w `src/game/data/hulks.ts`, kształt i miejsca na rzeczy w `src/world/hulks.ts` (bez Three.js), wygląd w `src/models/hulks.ts`. `scatterField` kładzie je na końcu, żeby nie zmienić numerów innych rzeczy.
- Wielkie ruiny: bryły, ściany, schody i rzeczy w środku są w `src/world/ruins.ts` (bez Three.js), a `src/models/ruins.ts` rysuje te same bryły. Wysokość pod postacią dawaj z `walker.footing`, bo `field.heightAt` nie zna ruin. Obóz ze starego zapisu odsuwa `relocate.ts`.
- Wyspy i heksy: `src/game/data/zones.ts`, zasady żeglugi i budowy tratwy: `src/game/sailing.ts`. Rafy, wraki i ruch tratwy: `src/world/ocean.ts` (bez Three.js). Na morzu `state.sailing` to numer tratwy w `boats`.
- Tratwa: plan, części, koszty i osiągi w `src/game/raftPlan.ts` (czysta geometria), miejsce na brzegu w `src/world/shore.ts` (bez Three.js), wygląd w `src/models/boats.ts`. Osiągi liczą się z gotowych części (`builtTraits`), nie z planu.
- Rzeczy i pojemniki: wielkość stosu to `stack` w `data/items.ts`, miejsca gracza to `SLOTS` w `balance.ts`, a liczenie miejsca, `containersNearby`, `spend` i `stow` są w `effects.ts`. Koszty pobieraj przez `spend` i sprawdzaj przez `countOwned`, bo liczą też pojemniki obok. Przekładanie: `storage.ts`, typy pojemników: `data/stores.ts`, wygląd: `src/models/stores.ts`.
- Wytwarzanie: receptury z zamiennikami (`or`), narzędziami (`tools`) i liczbą sztuk (`count`) są w `data/recipes.ts`. `planCraft` w `crafting.ts` sam dorabia brakujące półprodukty i mówi, co trzeba nazbierać. Zużycie narzędzia trzyma `wear` w ekwipunku (0 to nowe), a zużywa je `useTool`. Rzeczy przekładaj przez `transfer`, bo `put` i `takeFrom` gubią zużycie. `wood` to kłoda.
- Nurkowanie: lista wraków w `src/game/data/wrecks.ts`, zasady oddechu w `src/game/diving.ts` i `turn.ts` (`breathe`), kształt wraków, ładunek i pływanie w `src/world/underwater.ts` (bez Three.js), wygląd w `diveMesh.ts` i `src/models/sea.ts`. Pod wodą `state.dive` jest ustawione, a akcja musi mieć znacznik `underwater`.
- Domy: plan i części w `src/game/plan.ts` (czysta geometria), budowanie w `src/game/house.ts`, podłogi, ściany i schody dla postaci w `src/world/home.ts` (bez Three.js), wygląd w `houseMesh.ts`, rysowanie planu w `src/ui/houseSheet.ts`. Okno planu wspólne dla domu i tratwy to `src/ui/planner.ts`, a plan tratwy rysuje `raftSheet.ts`. Osłonę domu liczy `houseCover` w `effects.ts`, a piętro gracza trzyma `position.level`.
- Ręka: co można trzymać, mówi `hold` w `data/items.ts`, a czy coś świeci, mówi `hasLight`. Światło w plecaku nie działa, a latarka bez baterii nie świeci (`canPower`). Konary i liany: `src/world/boughs.ts` (bez Three.js).
- Modele powstają z kodu. Nie renderuj SDF na żywo w shaderze.
- Najpierw telefon (380 px, pion, przyciski min. 44 px), potem komputer.
- Nie zmieniaj plików w `reference/`. Repo jest publiczne: żadnych haseł ani kluczy.
- Po każdym etapie podnieś `version` w `package.json`.

## Sprawdzanie

- `npm test`: testy zasad. `BALANCE=1 npx vitest run tests/playthrough.test.ts --silent=false --reporter=verbose` pokazuje, jak często i jak szybko wygrywa bot
- `npm run build`: typy i build
- Adres z `?heks=1&x=95&z=128&kat=0&godzina=19` stawia postać w danym miejscu (`x` i `z` od środka heksu), wygodne do zrzutów ekranu. `?miejsce=1` zaczyna we wnętrzu o tym numerze, a z `&ciemno` bez pochodni. `?morze=home` zaczyna rejs tratwą z gotowego planu (`small`, `home`, `big`), a `?nurkuj=0&y=-5` nurkowanie przy wraku o tym numerze. Taki adres nie rusza zapisu gry.
- `npm run e2e`: test w przeglądarce na wyniku builda, zrzuty w `test-results/`. Gdy Chromium jest już w systemie, ustaw `CHROMIUM_PATH`.

Push na `main` publikuje grę przez `.github/workflows/deploy.yml`, o ile testy przejdą.
