# Wyspa Rozbitków 3D: prompt startowy dla Claude Code

Repozytorium: https://github.com/MrFischoeder/Wyspa_rozbitkow (na start puste)

Rozmawiaj ze mną po polsku. Teksty w grze też są po polsku. Nazwy w kodzie po angielsku.

## 1. Cel

Przerabiamy moją przeglądarkową grę survivalową 2D na wersję 3D low-poly. Mapa 5×5 kafelków ma się stać jedną wyspą 3D, którą można obracać i po której chodzi postać. Zasady gry zostają, z poprawkami z rozdziału 5.

Wszystkie modele powstają z kodu (wzory, szum, SDF), bez Blendera i bez generatorów modeli AI. Dzięki temu całość ma jeden spójny styl.

To gra turowa na punkty akcji, dla jednego gracza. Mam też w planach osobną grę o wyspie w Godocie. Tutaj jej nie robimy, ale modele GLB mają się dać w niej użyć.

### Pracuję z telefonu

Na razie nie mam dostępu do komputera. Całość robimy przez to repozytorium i Claude Code w chmurze.

- Nie każ mi niczego uruchamiać lokalnie ani wpisywać w terminalu. Testy, build i podgląd w przeglądarce robisz sam.
- Każda zmiana na `main` ma się sama publikować na GitHub Pages przez GitHub Actions. Adres docelowy: https://mrfischoeder.github.io/Wyspa_rozbitkow/ (w Vite ustaw `base: "/Wyspa_rozbitkow/"`).
- Publikacja rusza tylko wtedy, gdy testy i build przejdą.
- Jeśli muszę coś kliknąć na GitHubie, podaj krótkie kroki, które da się zrobić w przeglądarce telefonu.
- Grę oceniam na telefonie, więc najpierw projektuj pod ekran pionowy i dotyk, potem pod komputer.
- Po etapie wyślij mi zrzuty ekranu i link do gry. W rogu ekranu pokaż numer wersji, żebym wiedział, że widzę najnowszą.

## 2. Materiały w `reference/`

| Plik | Do czego służy |
|---|---|
| `reference/wyspa_rozbitkow.html` | Działająca gra 2D, źródło prawdy dla zasad, liczb, opisów stref i komunikatów |
| `reference/potwor.cpp` | Renderer SDF potwora: wzór techniki modelowania kodem i wygląd potwora z etapu 6 |

Jeśli któregoś pliku brakuje, zatrzymaj się i poproś mnie o niego. Nie odtwarzaj go z pamięci. Plików w `reference/` nie zmieniaj.

`potwor.cpp` wymaga procesora z AVX-512. Nie musisz go uruchamiać, wystarczy przeczytać wzory: funkcje `ell`, `cone`, `smin`, `setPose` i `map`.

## 3. Technologia

- Vite, TypeScript w trybie `strict`, Three.js
- Vitest do testów zasad gry, Playwright do testu w przeglądarce
- Interfejs w zwykłym HTML i CSS nad sceną 3D, bez Reacta
- Gra działa jako strona statyczna, bez serwera
- Aktualne wersje i API sprawdź w dokumentacji pakietów, nie zgaduj

### Najważniejsza zasada: logika osobno od grafiki

```
src/
  game/      zasady gry: czyste funkcje, bez Three.js i bez DOM
    data/    przedmioty, receptury, strefy, zasoby, pogoda, wydarzenia
    state.ts, actions.ts, night.ts, weather.ts, events.ts, save.ts, rng.ts
  world/     teren, woda, niebo, rozmieszczenie obiektów, kamera
  models/    generatory modeli: palma, skała, ognisko, tratwa...
  ui/        paski stanu, ekwipunek, crafting, komunikaty, okna
  main.ts
tools/       skrypty zapisujące modele do GLB
tests/
reference/
```

- Akcja przyjmuje stan i zwraca nowy stan oraz listę zdarzeń, np. `{ type: "itemFound", itemId, quantity }`. Grafika i interfejs tylko reagują na zdarzenia.
- Losowość idzie przez jeden generator z ziarnem (seed), nigdy przez `Math.random()` w `src/game` ani w generatorach świata. Ten sam seed daje tę samą wyspę i te same testy.
- Liczby do balansu trzymaj w `src/game/data`, nie w środku funkcji.

## 4. Zasady gry do przeniesienia

Dokładne dane (przedmioty, receptury, szanse, opisy 25 stref) przepisz z `reference/wyspa_rozbitkow.html`. Skrót do kontroli:

> Punkty energii i koszty w energii poniżej są nieaktualne od v0.6.0. Zastąpił je czas, patrz rozdział 7.

- **Start:** dzień 1, strefa 0 (Plaża Rozbitków), energia 4/4, zdrowie, głód i pragnienie po 100, w ekwipunku 2 kokosy i 3 drewna. Ekwipunek ma 12 miejsc.
- **Mapa:** 25 stref w siatce 5×5. `id = rząd * 5 + kolumna`. Ruch tylko na sąsiednie pole, bez skosów, koszt 1 energii.
- **Szukanie** jedzenia albo materiałów: 1 energia. Każdy zasób z puli strefy losowany osobno, po 1-2 sztuki.
- **Picie:** 1 energia, +40 pragnienia.
- **Odpoczynek:** 2 energie, +10 zdrowia (+20 ze schronieniem), -5 głodu i -5 pragnienia.
- **Noc:** energia wraca do 4, głód -15 i pragnienie -20 (ze schronieniem -10 i -15). Zdrowie +10 (+15 ze schronieniem), gdy przed nocną utratą głód i pragnienie są powyżej 30, w innym razie +5. Przy głodzie 0 zdrowie -15, przy pragnieniu 0 zdrowie -20.
- **Pogoda:** słońce 60%, chmury 25%, deszcz 10%, burza 5%. Deszcz daje +15 pragnienia.
- **Wydarzenia** po ruchu i szukaniu: skrzynia 8% (plaża), dzikie zwierzę 5% (5-19 obrażeń), drzewo owocowe 15%, źródełko 10%.
- **Wygrana:** tratwa z 20 drewna, 5 lin i 3 narzędzi. **Przegrana:** zdrowie 0.

## 5. Błędy starej wersji do naprawienia

Trzy pierwsze potwierdzone uruchomieniem gry, reszta wynika z kodu:

1. **Nowa gra nie działa.** `resetGame` kasuje zapis, ale zapis przy zamykaniu strony od razu go przywraca. Reset z dnia 9 wraca do dnia 9. Ten sam mechanizm może zapisać stan po śmierci i po wygranej.
2. **Trzy noże liczą się jako trzy narzędzia** do tratwy.
3. **Lina z craftingu nie liczy się** do tratwy, tylko znaleziona.
4. **Tratwa nic nie kosztuje:** liczy znalezione drewno, nawet jeśli zostało już zużyte na coś innego.
5. **Odświeżenie strony losuje pogodę od nowa** i przy deszczu znów daje +15 pragnienia.
6. **Pogoda prawie nic nie zmienia:** `thirstMod`, `energyMod` i `dangerous` są zapisane, ale nieużywane.
7. **Narzędzia nic nie robią** poza licznikiem tratwy, a muszle nie mają zastosowania.
8. **Na plaży pije się słodką wodę z morza**, a w jaskini i wąwozie, gdzie woda jest, pić się nie da.
9. **Skrót Ctrl+D** dodaje materiały do tratwy (pozostałość po testach). Usuń go.
10. **Noc wymusza 10 sekund czekania.** Skróć do 3-4 sekund i pozwól ją pominąć.

Przyjmij takie rozwiązania. Balans możemy potem zmienić:

- **Tratwa:** gracz odkłada materiały z ekwipunku i to je zużywa. Potrzeba 20 drewna, 5 lin oraz po jednym: topór, nóż i wędka. Narzędzia się nie zużywają.
- **Narzędzia:** topór daje +1 do znalezionego drewna, nóż +1 do liści i lin, wędka +25 punktów procentowych do szansy na rybę.
- **Woda:** pić można przy wodospadzie, jeziorze, w jaskini i wąwozie. Na plaży nie.
- **Pogoda:** `thirstMod` mnoży nocną utratę pragnienia. W burzy ruch zabiera 5 zdrowia, a noc bez schronienia 10. `energyMod` usuń.
- **Muszle:** na razie zostają bez zastosowania. Zaproponuj mi coś w etapie 5.

## 6. Wygląd

- **Low-poly:** płaskie cieniowanie, kolory w wierzchołkach, prawie bez tekstur. Jedna paleta kolorów w jednym pliku.
- **Nastrój:** w dzień ciepła, żywa wyspa. Nocą robi się niepokojąco: ciemne morze, księżyc, świecące punkty w wodzie.
- **Teren:** jedna ciągła wyspa bez widocznych kwadratów. Rodzaje stref z danych sterują wysokością i kolorem, przejścia są płynne, a brzeg nieregularny. Każde miejsce ma być rozpoznawalne z daleka: wodospad, grota, wąwóz, jezioro, klif.
- **Nieodkryte strefy:** zakrywa mgła, która rozwiewa się przy wejściu.
- **Kamera:** obracanie i przybliżanie myszą oraz palcami, z ograniczeniem kąta i odległości.
- **Sterowanie:** kliknięcie sąsiedniej strefy przesuwa postać. Dostępne pola podświetl, a nad wskazanym pokaż nazwę.
- **Telefon jest najważniejszy.** Interfejs ma się mieścić na ekranie pionowym o szerokości 380 px, a przyciski mają mieć co najmniej 44 px. Na komputerze gra też ma działać dobrze.

### Technika modeli

- Proste obiekty (palmy, bambus, tratwa, ognisko) buduj bezpośrednio z siatek w kodzie.
- Organiczne kształty (skały, zwierzęta, potwór) opisz wzorem SDF i zamień na siatkę (surface nets albo marching cubes), potem uprość.
- **Nie renderuj SDF na żywo w shaderze.** Na telefonie będzie za wolne.
- Każdy generator przyjmuje seed i parametry, np. `createPalm({ seed, height, bend })`.
- Powtarzalne obiekty rysuj przez `InstancedMesh`.
- `npm run models` zapisuje modele jako GLB do `public/models/`.

### Budżet wydajności

- Do 150 tys. trójkątów i do 100 draw calls w typowym widoku
- Cel: 60 kl./s na komputerze i 30 kl./s na średnim telefonie
- Pliki do pobrania na start: do 3 MB
- Prosty licznik klatek, trójkątów i draw calls po dodaniu `?debug` do adresu

## 7. Etapy

Rób po jednym etapie. Po każdym uruchom testy i build, zrób zrzuty ekranu w rozmiarze komputera i telefonu, obejrzyj je, popraw widoczne błędy, zrób commit, opublikuj i **zatrzymaj się na moją akceptację**.

**Etap 0: fundament.** Projekt, struktura folderów, testy, publikacja na GitHub Pages, `README.md` i krótki `CLAUDE.md` z zasadami z tego pliku.
Gotowe, gdy: `npm test` i `npm run build` przechodzą, a na telefonie pod adresem gry otwiera się strona startowa z numerem wersji.

**Etap 1: zasady gry.** Cała logika w `src/game` z poprawkami z rozdziału 5, bez grafiki.
Gotowe, gdy: testy obejmują ruch, szukanie, crafting, noc, pogodę, tratwę, przegraną oraz każdy naprawiony błąd, a automatyczny test potrafi wygrać grę.

**Etap 2: wyspa 3D.** Teren 25 stref, morze, niebo, światło, kamera, mgła i klikanie stref. Postać może być na razie prostą figurką.
Gotowe, gdy: mogę przejść całą wyspę, a strefy da się rozpoznać bez czytania nazw.

**Etap 3: interfejs i pełna rozgrywka.** Stan, ekwipunek, crafting, komunikaty, tratwa, zapis, wygrana i przegrana.
Gotowe, gdy: da się przejść całą grę od początku do końca na komputerze i telefonie, a „Nowa gra” naprawdę zaczyna od dnia 1.

**Etap 4: obiekty i życie wyspy.** Palmy, bambus, namorzyny, skały, kwiaty, zwierzęta, animowana postać. Schronienie, ognisko i kolejne części tratwy pojawiają się na wyspie po zbudowaniu.
Gotowe, gdy: mieścimy się w budżecie wydajności.

**Etap 5: pogoda, noc, dźwięk.** Deszcz, burza z piorunami, pora dnia, fale, odgłosy generowane w Web Audio i przycisk wyciszenia.

**Etap 6: potwór z głębin.** Lżejsza wersja stwora z `reference/potwor.cpp`: sześcioro oczu, kolce, macki ze świecącymi końcówkami, otwierana szczęka. Model GLB ze szkieletem, do 15 tys. trójkątów.
Od dnia 5 nocą przy plażach widać świecące punkty w wodzie. W finale potwór atakuje odpływającą tratwę. Zanim zaczniesz kodować finał, zaproponuj mi 2-3 krótkie wersje zasad tego starcia.

### Zmiana kierunku: chodzenie po jednym heksie (decyzja właściciela po zbudowaniu wyspy z etapu 2)

Przejścia między heksami i ich koszt zniknęły w v0.15.0, patrz „Jedna ciągła mapa”.

Ta decyzja ma pierwszeństwo przed opisem sterowania z rozdziału 6 i zmienia zakres kolejnych etapów:

- Gracz jest naraz na jednym heksie i swobodnie po nim chodzi, jak w grze 3D. Samo chodzenie nic nie kosztuje.
- Czas zabiera przejście na sąsiedni heks oraz konkretna praca, np. rąbanie drewna.
- Przejście na sąsiedni heks zmienia mapę.

- Pola to prawdziwe sześciokąty. Każdy jest osobną, wielką mapą: przejście od krawędzi do krawędzi trwa parę minut (teraz 600 m, około 2,5 minuty).
- Widać tylko heks, na którym stoi gracz. Na razie bez mgły nad nieodkrytymi miejscami i bez widoku całej wyspy.
- Na heksie szuka się różnych rzeczy.

Zrobione w v0.5.0:

- Mapa siedmiu heksów zamiast siatki 5×5: dżungla w środku, wokół cztery plaże i dwie dżungle (`src/game/data/zones.ts`). Mapa rośnie przez dopisanie heksu.
- Przejście na sąsiedni heks kosztuje (od v0.6.0 20 minut).
- W dżungli jest słodka woda, jagody, liany i duże liście, ale też węże (5-19 obrażeń), które widać i można ominąć.
- Rzeczy na mapie zastąpiły szukanie w strefie i losowe wydarzenia z rozdziału 4.

Balans drewna (decyzja właściciela): liczba drewna ma wynikać z potrzeb craftingu. Tratwa z narzędziami to 26 sztuk, a ze schronieniem i ogniskiem 39. Palma daje 1-2, drzewo 2-3, topór dodaje 1. Dokładne strojenie po dodaniu craftingu do interfejsu.

### Czas zamiast energii (decyzja właściciela, v0.6.0)

Te zasady obowiązywały do v0.12.0. Od v0.13.0 jest energia, a zegar płynie sam (opis niżej, część A).

- Punktów energii nie ma. Kosztem jest czas: każda czynność przesuwa zegar w stronę nocy.
- Dzień trwa od 6:00 do 20:00. W marszu mija pół minuty gry na sekundę, a gdy gracz stoi, zegar stoi.
- Upływ czasu zabiera głód i pragnienie, a ciężka praca (rąbanie, zrywanie lian) około trzy razy więcej głodu niż lekka. Przy głodzie albo pragnieniu 0 nie da się ciężko pracować, ale jedzenia szukać można.
- Czasy: palma 35 min, drzewo 45, połów 60, liana 25, jagody i liście 15, przejście na heks 20, wytwarzanie 20-40, schronienie 180. Liczby są w `src/game/data/balance.ts`, `nodes.ts` i `recipes.ts`.
- W nocy można tylko jeść i spać. Kto kładzie się wcześniej, przesypia resztę dnia i też głodnieje.

### Crafting, obóz i zapis (v0.7.0)

- Od v0.34.0 na ekranie nie ma ikon sprzętu. Przycisk „Plecak” pokazuje zajęte miejsca i otwiera panel z zakładkami: Plecak (rzecz w ręce, jedzenie, wyrzucanie, „Nowa gra”), Receptury (księga receptur) i Tratwa.
- Obóz to miejsce na mapie. Schronienie i ognisko stoją tam, gdzie gracz je zbudował, i działają do 12 m od nich. Na noc trzeba więc wrócić. Drugi obóz można postawić gdzie indziej.
- Tratwa powstaje na plaży przy wodzie. Pierwszy odłożony materiał wyznacza miejsce, a resztę trzeba tam przynieść.
- Gra zapisuje się sama w przeglądarce. „Nowa gra” losuje nową wyspę. Adres z parametrami testowymi (`heks`, `x`, `godzina` itd.) nie czyta ani nie zmienia zapisu.
- Pomiar balansu: automat, który zna mapę, zbiera 24 sztuki drewna na samą tratwę i 37 z obozem (plus 3 na start). W obu wersjach wygrywa 2. dnia.
- Muszle nadal nie mają zastosowania.

### Nocne ataki zwierząt (v0.8.0)

- Na plaży grasuje dzik (45% szans na noc bez ochrony, 12-22 obrażeń), w dżungli pantera (70%, 20-35). Liczby są w `src/game/data/animals.ts`.
- Ognisko obok zmniejsza szansę do około jednej trzeciej, schronienie do 60% i o połowę zmniejsza obrażenia. Oba razem chronią całkowicie.
- Liczy się tylko obóz do 12 m od miejsca, w którym gracz śpi.
- Przed snem gra pokazuje, kto grasuje, jak duże jest ryzyko i czego brakuje. Atak widać na ekranie.
- Pomysły na później: ognisko na noc wymaga dołożenia drewna, a palisada daje dodatkową ochronę.

### Trudniejsze jedzenie (v0.9.0)

- Mało jedzenia: na plaży do 7 kokosów i 4 ławice ryb, w dżungli do 8 krzaków jagód, zwykle z wężem obok.
- Zebrane jedzenie odrasta: kokosy po 7 dniach, ryby i jagody po 6. Drewno, kamienie i liście nie wracają.
- Świeże ryby i jagody psują się w nocy. Kokosy i gotowane ryby nie.
- Lekka godzina zabiera 4 sytości, ciężka 10. Głód 0 w nocy zabiera 25 zdrowia.
- Na przetrwanie wystarcza plaża, gdy zbiera się z niej wszystko (74 sytości na dzień, potrzeba 71). Inny heks sam ledwo wystarczy (69-72). Pilnuje tego test.
- Na tratwę potrzebny jest zapas 360 sytości z trwałego jedzenia: 6 gotowanych ryb albo 15 kokosów.
- Zapis z v0.8.0 wczytuje się dalej, tylko rzeczy na mapie wracają na swoje miejsca.
- Pomiar: automat, który zna mapę, wygrywa 2. dnia, a z obozem 3. dnia. Człowiek musi szukać, więc potrzebuje więcej.

### Jaskinie i ruiny (v0.10.0)

- Dziesięć miejsc z wejściem na heksie: 4 jaskinie, 2 świątynie prekolumbijskie, 2 hiszpańskie forty, 2 bunkry z II wojny. Położenie wejść i układ labiryntu wynikają z seeda.
- W środku jest ciemno. Pochodnia (1 drewno, 1 liść) świeci 60 minut, czyli 2 minuty marszu, i pali się tylko we wnętrzu. Następna zapala się sama.
- Bez światła widać kilka kroków, łatwo się potknąć (14% na minutę, 3-8 obrażeń) i nie da się nic zebrać.
- Na podłodze leżą zagrożenia, które widać przy świetle: pająki, płyty ze strzałkami, zapadnięte deski, miny. Do każdej rzeczy da się dojść bokiem, pilnuje tego test.
- Smoła (jaskinie, czasem urny i beczki): tratwa potrzebuje 4 sztuk, a jedna jaskinia ma 3.
- Najdalej od wejścia leży skarb: obsydian w świątyni (na włócznię, nocne zwierzęta ranią o połowę słabiej), kompas w forcie (zapas na drogę 240 zamiast 360), latarka w bunkrze (świeci bez końca), skrzynia w jaskini.
- W bunkrach są konserwy (50 sytości, nie psują się) i apteczki (+40 zdrowia).
- W środku nie da się budować. Można przespać noc, ale bez ochrony przed zwierzętami. Burza tam nie sięga.
- Ekwipunek ma 15 miejsc. Zapisy z v0.8.0 i v0.9.0 wczytują się dalej.
- Pomiar: automat, który zna mapę, wygrywa 3. dnia, a z obozem 4. dnia.
- Do zrobienia później, na prośbę właściciela: rozbity samolot w dżungli, wraki statków i kontenery na plażach.

### Archipelag, łodzie i nurkowanie (decyzja właściciela)

Wyspa jest częścią archipelagu, a łódź buduje się po to, żeby docierać na inne wyspy. Każda wyspa ma inne skarby, więc nie wszystko jest w jednym miejscu. Zmiana jest podzielona na trzy etapy:

**1. Wyspy i łodzie (v0.11.0, zrobione).**

- Sześć wysp na wspólnej siatce heksów: Wyspa Rozbitków (7 heksów, jaskinie ze smołą), Mahoniowa (twarde drewno), Jaguara (świątynie, gęste rafy), Fortów (płótno na żagle, kompas), Bunkrów (konserwy, latarka) i Żółwia (najwięcej jedzenia). Ruiny z v0.10.0 przeniosły się na te wyspy.
- Cztery łodzie: tratwa (tania i powolna), kanu (najbardziej zwrotne), proa (najszybsza), kuter (najbardziej wytrzymały). Tratwa z materiałów z pierwszej wyspy, kuter z twardego drewna i płótna.
- Na morzu steruje się łodzią. Sekunda żeglugi to minuta gry. Skały i burza niszczą kadłub, a naprawia się go drewnem. Zatopiona łódź przepada, a gracz ląduje ranny na najbliższym brzegu. Nocą łódź stoi na kotwicy i zwierzęta nie atakują.
- Na każdej wyspie da się zbudować nową łódź i jest słodka woda, więc rozbitek nie utknie. Liście, liany, ryby i owoce odrastają.
- Wygrana to powrót do domu kutrem z zapasem 360 sytości (240 z kompasem). To założenie do potwierdzenia przez właściciela.
- Pomiar: automat, który zna mapę, buduje tratwę 2.-3. dnia, kuter 4.-5. i zaraz potem wygrywa. Człowiek potrzebuje znacznie więcej.

**2. Nurkowanie (v0.12.0, zrobione).** Skok do wody z łodzi, ograniczony oddech, zatopione wraki ze skarbami, rura do oddychania i butle tlenowe na dłuższe zejścia.

- Sześć wraków, po jednym przy każdej wyspie, od 8 do 21 m głębokości: trzy żaglowce, dwa przełamane parowce i okręt podwodny. Na morzu widać maszt, komin albo boję, a na mapie krzyżyk.
- Pływa się w trzech wymiarach: joystick w poziomie, przyciski w górę i w dół. Do środka wraku wpływa się przez dziury, luki i drzwi.
- Wdech wystarcza na 40 sekund. Rurka (drewno, dwie muszle, smoła) pozwala oddychać do 3 m, butla daje 75 sekund i otwiera się sama, płetwy przyspieszają. Bez powietrza gracz szybko traci zdrowie.
- Łupy: złote monety (skarb liczony na końcu gry), butle, płetwy, twarde drewno, płótno, konserwy, kompas. Nie odrastają.
- Meduzy parzą, a przy głębszych wrakach krążą rekiny. W burzy nie da się nurkować, a zmrok wyciąga gracza na łódź.
- Pomiar najkrótszej drogi tam i z powrotem: do skarbu pierwszego wraku 20 s, do ostatniego 52 s, więc bez butli się nie da. Człowiek płynie wolniej.

**3. Zalane tunele.** W części jaskiń i bunkrów drogę przecina woda, którą da się pokonać tylko nurkując. Pochodnia gaśnie w wodzie, więc potrzebna jest latarka, a do niej baterie.

Wraki na lądzie i kontenery (samolot w lesie, statki na plaży) są odłożone na później.

### Energia, żywy zegar i budowanie modułowe (decyzja właściciela, po v0.12.0)

Ta zmiana ma pierwszeństwo przed zalanymi tunelami. Zastępuje zasadę "czas zamiast energii" z v0.6.0. Kolejność:

**A. Energia i zegar, który płynie sam (v0.13.0, zrobione).**

- Doba bez żadnej pracy trwa 20 minut prawdziwego czasu: dzień (6:00-20:00) niecałe 12, noc ponad 8. Zegar płynie także na postoju, pod wodą i na morzu. Staje tylko w otwartym panelu i w oknie snu.
- Energia od 0 do 100. Na godzinę zabiera: stanie 2, marsz 4, lekka praca 5, pływanie 8, ciężka praca 14. Do v0.19.0 każda czynność przesuwała też zegar.
- Bez energii postać idzie o połowę wolniej i nie może pracować. Może podnosić drobne rzeczy, pić, jeść, odpoczywać i spać.
- Energię przywraca sen (8 na godzinę, w schronieniu 11, na głodnego 5), odpoczynek (16 za 2 godziny, przy schronieniu 24) i trochę jedzenie.
- Noc jest grywalna (decyzja właściciela): wolno wszystko to co w dzień, ale jest ciemno i krążą zwierzęta. Kto czuwa pod gołym niebem, ryzykuje bardziej niż śpiący. Światło w ręce zmniejsza ryzyko do 40%, a ognisko ze schronieniem chroni całkowicie.
- Pochodnię można zapalić nocą na zewnątrz. Świeci 2,5 godziny gry, czyli trochę ponad 2 minuty.
- Nocą śpi się do świtu, a w dzień do pełnej energii (do v0.19.0 sześć godzin). Numer dnia, pogoda, psucie i odrastanie jedzenia zmieniają się o świcie, także gdy gracz nie śpi.
- Pusty żołądek zabiera 2 zdrowia na godzinę, a brak wody 3.
- Zmrok nie przerywa już nurkowania. Zapisy od v0.6.0 wczytują się dalej z pełną energią.
- Pomiar: automat, który zna mapę, wygrywa 90 gier na 100 (z obozem 96), najczęściej 8.-9. dnia. Człowiek potrzebuje więcej.

**B. Modułowa baza (v0.14.0, zrobione).** Tryb budowania otwiera plan, na którym zaznacza się pomieszczenia, ściany i piętra. Potem na ziemi widać obrys domu i wybiera się miejsce budowy.

- Plan ma 5 na 5 pól po 3 metry, parter i piętro. Zaznacza się pokoje, ściany, drzwi, okna i schody. Ściany na zewnątrz stają same. Są trzy gotowe plany: Chatka, Dom i Z piętrem.
- Gra nie przyjmie planu, w którym do któregoś pokoju nie da się wejść.
- Podgląd domu na ziemi jest zielony albo czerwony, a gra mówi, co przeszkadza: drzewo, skała, woda, stromizna albo inna budowla.
- Dom powstaje po kilka części naraz, od podłogi po dach. Koszt: podłoga 1 drewno, ściana, drzwi i okno po 2, schody 4, balustrada 1, dach 1 drewno i 2 liście. Chatka to 10 drewna, a dom z piętrem 62.
- Stojący dom można rozbudować. Z rozebranych części wraca połowa drewna.
- Dach własnego domu działa jak schronienie. W zamkniętym pokoju z dachem zwierzęta w ogóle nie atakują, nawet bez ogniska.
- W środku znika dach i ściany od strony kamery.

**C. Modułowa tratwa (v0.16.0, zrobione).** Nie ma już osobnych typów łodzi. Buduje się tylko tratwę i rozbudowuje ją o kolejne części. Punkty o czterech łodziach i kutrze z v0.11.0 są nieaktualne.

- Plan ma 5 na 6 pól po 1,6 metra, dziób jest u góry. Części: pokład, wzmocnienie, wiosło, żagiel, ster, kajuta i silnik. Są trzy gotowe plany: Mała, Do domu i Wielka.
- Wiosła są tylko przy burtach, a ster i silnik tylko na rufie. Pokład musi być w jednym kawałku, mieć co najmniej 4 pola, jakiś napęd i wolne miejsce dla sternika.
- Potem wybiera się miejsce na brzegu, do 16 m od wody. Dziób sam obraca się w stronę morza. Do wytyczenia potrzebny jest topór.
- Koszt: pokład 3 drewna i lina, wzmocnienie 2 twarde drewna i smoła, wiosło 1 drewno, żagiel 2 drewna, lina i płótno, ster 2 drewna i lina, kajuta 4 drewna i 3 liście, silnik 1 drewno i silnik. Mała tratwa to 14 drewna i 4 liny.
- Osiągi wynikają z części. Napęd przyspiesza, każde pole wzmacnia kadłub, ale spowalnia, a ster bardzo pomaga skręcać. Niedokończona tratwa też pływa, gdy ma dość pokładu i napęd.
- W kajucie śpi się jak w schronieniu, na morzu i obok tratwy na brzegu.
- Silnik jest jeden w każdym z dwóch bunkrów. Na razie nie potrzebuje paliwa.
- Powrót do domu (założenie do potwierdzenia przez właściciela): 6 wzmocnionych pól, żagiel, ster i kajuta, kadłub sprawny co najmniej w połowie i zapas jedzenia jak dotąd.
- Stojącą tratwę można przebudować. Ze zdjętych części wraca połowa materiałów, a płótno i silnik w całości.
- W starych zapisach tratwa zostaje małą tratwą, kanu i proa dostają żagiel, a kuter staje się tratwą gotową do powrotu do domu. Materiały z niedokończonych łodzi idą w części albo wracają do ekwipunku.
- Po pokładzie na razie się nie chodzi: postać stoi przy sterze.
- Pomiar: automat, który zna mapę, wygrywa 80 gier na 100 (z obozem 86), najczęściej 10.-12. dnia.

**D. Przechowywanie (v0.17.0, zrobione).** Skrzynie i inne pojemniki w bazie i na łodzi oraz plecak.

- Gracz ma 12 miejsc w kieszeniach, a plecak (8 liści i lina) dodaje 8. Plecak widać na plecach postaci. Punkt o 15 miejscach jest nieaktualny.
- Rzeczy leżą w stosach o ograniczonej wielkości, na przykład 10 drewna albo 20 liści w jednym miejscu. Narzędzia leżą pojedynczo.
- Kosz (6 miejsc) i skrzynia (16 miejsc) stoją na ziemi albo w domu, także na piętrze. Można mieć ich dowolnie dużo. Rozebrać można tylko pusty pojemnik.
- Skrzynia na tratwie to część planu: 12 miejsc na każdą. Działa na brzegu i na morzu, ale ładunek tonie razem z tratwą.
- Materiały z pojemników obok gracza liczą się przy wytwarzaniu, budowie i naprawie.
- Świeże jedzenie psuje się o świcie także w pojemnikach.
- Ze starego zapisu nic nie ginie. Kto niesie więcej, niż teraz może, nie podniesie nic nowego, dopóki czegoś nie odłoży.
- Pomiar na 300 grach: automat, który zna mapę, wygrywa około 81 na 100 bez obozu i 90 z obozem, tak samo jak bez limitu miejsc.

### Jedna ciągła mapa (decyzja właściciela, po v0.14.0, zrobione w v0.15.0)

Zastępuje zasadę "jeden heks naraz" i ma pierwszeństwo przed tratwą modułową.

- Wszystkie heksy są wczytane od razu i widać je razem. Nie ma ekranu ładowania, przycisku "Idź dalej" ani niewidzialnej ściany na granicy heksu.
- Przejście na sąsiedni heks nic nie kosztuje poza zwykłym chodzeniem. Po prostu trzeba więcej chodzić.
- Ma działać bardzo wydajnie na telefonie: daleki teren i rośliny w uproszczonej postaci, szczegóły tylko blisko gracza.
- Powód: w przyszłości ma powstać tryb dla wielu graczy, a osobne heksy by w nim nie działały. Stan świata i pozycje powinny więc być wspólne dla całej mapy.

Jak to działa od v0.15.0:

- Wszystkie 17 heksów i morze między wyspami mają jeden układ współrzędnych w metrach. Morze ma teraz tę samą skalę co ląd, więc wyspy zbliżono do siebie: dzieli je zwykle jeden pusty heks.
- Tereny sąsiednich heksów przenikają się na pasie 80 m. Wejście na nowy heks tylko zmienia nazwę miejsca i odkrywa je na mapie.
- Teren i rośliny do około 150 m od gracza są dokładne, dalej uproszczone: rzadsza siatka i co trzecie, większe drzewo. Rzeczy na heksach liczą procesy w tle, od najbliższego heksu.
- Łódź bez zasłony zsuwa się na wodę i przybija tam, gdzie dopłynie. Osobnymi miejscami zostają wnętrza jaskiń i ruin oraz nurkowanie.
- Chodzenie w burzy nie rani, bo dawniej karą było samo przejście na inny heks. Burza nadal szkodzi nocą bez schronienia i niszczy łodzie.
- W starych zapisach budowle, łodzie i ekwipunek zostają, a zebrane rzeczy na heksach odrastają.

### Konary, liany, rzecz w ręce i pływanie (decyzja właściciela, v0.18.0, zrobione)

- Każde drzewo ma własny, losowy układ konarów i inną smukłość. Układ wynika z numeru drzewa, więc jest zawsze ten sam.
- Liany zwisają z konaru drzewa. Póki wiszą, najpierw zbiera się je, a dopiero potem można ściąć drzewo.
- Gracz ma jedną rękę na rzeczy: bierze do niej broń (włócznia, topór, nóż) albo światło (pochodnia, latarka). Wybiera się ją w plecaku.
- Światło działa tylko w ręce. Pochodnia zapala się sama, gdy jest ciemno, a po wypaleniu od razu zapala się następna. Przy wejściu do jaskini albo ruin gracz sam bierze światło, jeśli je ma.
- Broń w ręce zmniejsza rany od zwierząt: włócznia o połowę, topór o 15%, nóż o 10%. Śpiący sięga po najlepszą broń, jaką ma przy sobie.
- Z plaży można wejść do morza i popłynąć wpław, z płetwami szybciej. Sił starcza na około 400 metrów, w burzy na połowę. Kto opadnie z sił, tonie. Na inną wyspę dalej potrzebna jest tratwa.
- W wodzie pochodnia gaśnie, nie da się jeść, pracować ani spać, a zwierzęta nie atakują.
- Pomiar: automat, który zna mapę, wygrywa 90 gier na 100 (z obozem 94), najczęściej 10.-12. dnia.

### Praca w sekundach i sen na oczach gracza (decyzja właściciela, v0.20.0, zrobione)

Ta zmiana ma pierwszeństwo przed zalanymi tunelami. Zastępuje przesuwanie zegara przez czynności i zasłonę podczas snu.

- Żadna czynność nie dodaje czasu do zegara. Praca trwa kilka sekund na ekranie, postać ją wykonuje, a zegar idzie w tym czasie zwykłym tempem. Ścięcie drzewa to 10 sekund, palmy 8, a budowanie domu albo tratwy najwyżej 15. Przycisk pokazuje sekundy.
- Praca dalej zabiera tyle samo energii, sytości i napojenia co wcześniej. Wynik przychodzi na końcu. Nocny atak przerywa pracę i nic wtedy nie ginie.
- Pod wodą oddech ucieka przez cały czas pracy.
- Śpiąca postać leży i widać ją przez cały sen. Zegar płynie wtedy 10 minut na sekundę, więc cała noc trwa około minuty. Energia i zdrowie wracają po trochu.
- Wstać można w każdej chwili dużym przyciskiem. Sama postać budzi się wyspana, gdy jest jasno, a wcześniej z głodu, z pragnienia albo po ataku.
- Ryzyko ataku na całą noc jest takie jak wcześniej, ale zwierzę może przyjść w każdej chwili. Po ataku można spać dalej, a zwierzę tej nocy już nie wraca do śpiącego.
- Odpoczynek z panelu zniknął, bo zastępuje go krótka drzemka.
- Pomiar: automat, który zna mapę, wygrywa 99 gier na 100 (z obozem 96). Wcześniej było 90 i 95.

### Zużywanie się narzędzi (decyzja właściciela, na przyszłość)

Narzędzia mają się zużywać. Od v0.62.0 ostrzy się je kamieniem, a naprawia w warsztacie.

### Wielkie ruiny (decyzja właściciela, v0.19.0, zrobione)

Decyzja: ruiny mają być dużo większe i dużo wyższe niż postać, 60-100 m długości i 20 m wysokości. Bunkry mogą być trochę mniejsze.

- **Świątynia:** schodkowa piramida, 93 m razem z placem i 22 m wysokości. Po schodach wchodzi się na szczyt, a zejście do podziemi jest na górze, na 15 metrach.
- **Fort:** 82 na 80 m, cztery baszty i donżon na 20 m. Wchodzi się bramą albo wyrwą w murze, a schodami na prawy mur i dalej na dwie baszty.
- **Bunkier:** 62 na 54 m, wieża na 14 m. Z tyłu jest pochylnia na dach.
- Po ruinach się chodzi: mury zatrzymują, ze ściany nie da się spaść, a kamera nie wchodzi w mury.
- W każdej ruinie leżą trzy rzeczy: na tarasach, na murach, na dachu albo na dziedzińcu.
- Grunt pod ruiną jest wyrównany, drzewa rosną dopiero obok. Dom i obóz można postawić na dziedzińcu, ale nie w murach.
- Podziemne labirynty są takie jak wcześniej.
- Zapis w wersji 16: na sześciu heksach z ruinami zebrane rzeczy wracają, bo leżą teraz gdzie indziej. Obóz, który stałby w murach, przenosi się obok w całości. Kto stałby na dachu bez zejścia, zaczyna przed ruiną.
- Pomiar: najwyżej 149,5 tys. trójkątów i 100 draw calls. Automat wygrywa 90 gier na 100 (z obozem 95).

### Kolejka etapów (decyzja właściciela, po v0.19.0)

Etapy idą po kolei, bez czekania na akceptację, każdy jako osobna wersja:

1. Zalane tunele (v0.21.0, zrobione). Pięć miejsc: Jaskinia Nietoperzy 33 m pod wodą, Bunkier nad Zatoką 41 m, Jaskinia Przypływu i Leśny Bunkier 57 m, Głęboka Jaskinia 109 m. Wdech starcza na 40 sekund, czyli około 95 m, więc do najdłuższego tunelu trzeba płetw albo butli. Rurka nie pomaga, bo nad głową jest skała. Woda gasi pochodnię, a latarka świeci dalej. Za tunelem jest sucha komora z łupami.
2. Baterie do latarki (v0.22.0, zrobione). Bateria starcza na 10 godzin gry w ciemności, czyli tyle, co cztery pochodnie. W dzień się nie zużywa. Znaleziona latarka ma świeżą baterię, następne są w wojskowych skrzynkach i w komorach za tunelami w bunkrach. Nowa wkłada się sama, a latarka świeci też pod wodą.
3. Wraki na lądzie i kontenery na plażach (v0.23.0, zrobione). Dwa rozbite samoloty w dżunglach, trzy wraki statków na plażach i pięć kontenerów, razem na dziewięciu heksach. Obok leżą walizki, skrzynie ładunkowe, beczki, konserwy i baterie. Płótna i silników tu nie ma, żeby dalej opłacało się płynąć na inne wyspy. Gra podpowiada kierunek, gdy gracz jest blisko. Narzędzia dojdą w kroku K6. Przesunięte wyżej, bo z nich pochodzi pierwsza piła, szczypce i klucz.
4. Nowy crafting według `KATALOG_CRAFTINGU.md`, kroki K1-K8. Krok K1 zrobiony w v0.24.0, K2 w v0.25.0, K3 w v0.26.0, K4 w v0.27.0, K5 w v0.28.0, K6 w v0.29.0, K7 w v0.30.0, K8 w v0.31.0. Zużywanie się narzędzi wchodzi w kroku K1. Tam jest kolejność i wartość każdego materiału oraz poprawki trzech zakleszczeń w recepturach.

Tryb dla wielu graczy wymaga osobnej decyzji, bo potrzebuje serwera.

### Żywe stworzenia (decyzja właściciela, po v0.31.0)

1. **Ląd i podziemia (v0.32.0, zrobione).** Po wyspach chodzą stworzenia, które widać z daleka. Groźne: dzik i waran, na dalszych wyspach jaguar, a nad jeziorkami krokodyl. Niegroźne: kraby, żółwie, papugi, kapibary i małpy. Nie da się ich bić. W jaskiniach są szkielety, wielkie nietoperze i pająki olbrzymy, w świątyniach mumie, w fortach szkielety, a w bunkrach zombi.
2. Groźne stworzenie najpierw ostrzega (stoi i patrzy), potem goni, bierze zamach i dopiero wtedy rani, więc da się odskoczyć albo uciec. Szybko się męczy. Do ogniska, lampy i domu nie podejdzie.
3. Duży przycisk zmienia się wtedy w „Uderz”. Siła ciosu zależy od tego, co gracz trzyma: włócznia, siekiera, nóż albo pięść. Pokonane zwierzę daje mięso, a potwór czasem materiał. Zwierzęta wracają po 25 dniach, więc polowanie to jednorazowy zapas za ryzyko, a nie stałe jedzenie.
4. Na plaży, na której zaczyna się gra, nic nie atakuje, a w Grocie Rozbitków jest mniej potworów. Nocne ataki z v0.8.0 zostają.
5. **Morze (v0.33.0, zrobione).** Kto płynie wpław dalej niż 14 m od brzegu, wokół tego po kilku sekundach krąży rekin. Najpierw widać płetwę, więc jest czas zawrócić. Na płyciznę i na tratwę nie wejdzie. Przy wrakach doszły barakudy i mureny, a z niegroźnych manty i żółwie morskie. Obok płynącej tratwy czasem skaczą delfiny.

### Następne zmiany (decyzja właściciela, po v0.31.0, w tej kolejności)

1. (Zrobione w v0.34.0.) Ikony sprzętu znikają z ekranu. Pokazuje je dopiero przycisk „Plecak”, razem z tym, co gracz ma w rękach, i wejściem do księgi z recepturami.
2. (Zrobione w v0.35.0.) Receptury odblokowują się krokami milowymi, a nie wszystkie od razu. Kroków jest 13: nóż, ognisko, siekiera, schronienie albo dom, wejście do jaskini, warsztat, krosno, piec, kuchnia, grządka, złom, kuźnia i elektronika. Na początku gracz zna nóż, ognisko, pochodnię i proste materiały. Zrobiony krok zostaje na zawsze, a zapis sprzed tej wersji zna wszystko.
3. (Zrobione w v0.36.0.) Uporządkowanie wraków samolotów i statków. Frachtowiec jest większy od kutra i pęknięty na pół, statki leżą na styku wody i piasku, a samolot ma za sobą bruzdę. Łupy i złom mają stałe miejsca przy kadłubie, a wokół wraka nic innego nie leży.
4. (Zrobione w v0.37.0.) Osiem typów terenu: plaża, dżungla, bagna, sawanna, wzgórza, góry, wulkan i świecący las olbrzymich grzybów. Trzy ostatnie leżą na siódmej wyspie, Wyspie Ognia. Obsydian i rudę rozbija się tam kilofem, na zboczach wulkanu są gorące szczeliny, a w kraterze jezioro lawy, do którego nie da się wejść.
5. (Zrobione w v0.38.0.) Mapa nawigacyjna pokazuje wyspę jako jeden ląd z prawdziwym zarysem, a nie zestaw kółek.
6. (Zrobione w v0.39.0.) Zamiast energii jest stamina, która sama się regeneruje. Zużywają ją ciężkie prace, walka i pływanie, a jedzenie jej nie dodaje. Sen leczy rany: w nocy trwa do świtu, a w dzień można się położyć tylko z ranami.
7. (Zrobione w v0.40.0.) Nurkowanie w dowolnym miejscu morza i ciekawsze dno: głazy, rafy koralowe, morskie stworzenia i więcej wraków na dnie.
8. (Zrobione w v0.41.0.) Tryb łowienia ryb, dostępny z odpowiednim narzędziem.
9. (Zrobione w v0.41.0.) Przeszukane wraki i ruiny zostają puste: nic nowego się w nich nie pojawia.
10. (Zrobione w v0.42.0.) Rozwinięta, ale niezbyt skomplikowana walka.
11. (Zrobione w v0.42.0.) Skradanie się i wykrywanie gracza przez różnych wrogów.

### Koniec gry: ratunek przez radio (decyzja właściciela, po v0.42.0, zrobione w v0.43.0)

1. Gracz buduje trzy rzeczy, do 25 m od siebie: zasilanie (panel z akumulatorem), maszt radiowy i radiostację z naprawionego radia z samolotu.
2. Wezwanie pomocy bierze 60% akumulatora. Po nim nadlatuje helikopter i gra kończy się wygraną.
3. Na maszt trzeba twardego drewna z Wyspy Mahoniowej, a na całość 4 sztuk elektroniki. Na pierwszej wyspie są tylko 3, więc trzeba popłynąć dalej.
4. Powrót do domu tratwą zostaje jako drugie zakończenie (założenie do potwierdzenia przez właściciela).
5. Dawna wieża z zapisu staje się masztem, a jej radio i elektronika wracają do gracza.

### Kolejne etapy (decyzja właściciela, po v0.43.0, w tej kolejności)

1. **v0.44.0: strzelanie i rzucanie (zrobione).** Łuk, kusza, włócznie, harpuny, kamienie i rzucanie pochodniami.
   - Przycisk „Celuj” pojawia się z taką bronią w ręce. Kamera patrzy zza ramienia, a tym samym palcem naciąga się, mierzy i strzela. Celownik robi się czerwony na celu i trochę pomaga.
   - Im dłuższy naciąg, tym mocniejszy strzał. Kusza strzela od razu z pełną siłą, ale ładuje się 2,6 sekundy. Trafienie z zaskoczenia jest dwa razy silniejsze.
   - Strzały, bełty i rzucona broń leżą na ziemi i same wracają do gracza, który po nich przejdzie. Część strzał się łamie, a w głębokiej wodzie przepadają.
   - Harpun jest na linie, zawsze wraca i działa w wodzie: odgania rekina, zabija barakudy i mureny.
   - Rzucona pochodnia pali się 45 minut, oświetla miejsce i odstrasza zwierzęta. Spadający kamień ściąga uwagę wrogów, więc da się ich odciągnąć.
   - Niegroźnych zwierząt nie da się upolować: strzał tylko je płoszy.
2. **v0.45.0: pchanie i przesuwanie rzeczy (zrobione)**, na przykład spychanie tratwy na wodę.
   - Przy koszu, skrzyni, łóżku i tratwie jest przycisk „Przesuń”. Złapana rzecz idzie razem z graczem: przodem się ją pcha, a tyłem ciągnie.
   - Im cięższa rzecz, tym wolniej idzie i tym więcej bierze staminy. Pełna skrzynia i duża tratwa są cięższe.
   - Tratwa nie wypływa już sama. Trzeba ją zepchnąć, aż cały pokład będzie na wodzie, i dopiero wtedy można wypłynąć. Po rejsie osiada tuż przy brzegu.
   - Drzewa, skały i budowle zatrzymują pchaną rzecz, a skrzynia przechodzi przez drzwi domu.
3. **v0.46.0: trudniejszy maszt radiowy (zrobione).** Kable i ciężkie metalowe elementy konstrukcyjne, które trzeba holować z innych wysp.
   - Maszt składa się z trzech stalowych segmentów. Jest ich pięć, tylko poza pierwszą wyspą: dwa przy frachtowcu (Zatoka Cieśli) i po jednym przy kutrze (Żółwia Plaża) oraz przy kontenerach (Przylądek Santa Cruz, Betonowy Brzeg).
   - Segment odkręca się kluczem i zostaje na ziemi. Nie mieści się w plecaku, więc trzeba go przepchnąć na plażę i przywiązać liną do tratwy.
   - Tratwa ciągnie jeden segment, a od 8 pól pokładu dwa. Każdy spowalnia rejs. Gdy tratwa zatonie, segment ląduje na brzegu obok gracza, więc nie przepada.
   - Do masztu trzeba też trzech grubych kabli z przewodów, metalu, gwoździ, lin, desek i elektroniki. Twarde drewno nie jest już potrzebne. Maszt, który stoi w starym zapisie, zostaje.
4. **v0.47.0: rozwinięte gotowanie i konserwowanie jedzenia (zrobione).**
   - Przy ognisku i w kuchni jest tryb gotowania: gracz sam dobiera do 4 składników, stawia je na ogniu i zdejmuje w dobrej chwili. Najlepsza chwila daje dodatkową porcję, za późna tylko przypalone resztki, a zła mieszanka breję. Pojedyncza rzecz wychodzi podwójnie z szansą 30%.
   - Można odkryć danie, którego przepisu jeszcze nie ma w księdze. Spokojne gotowanie z księgi dalej działa, bez ryzyka i bez premii.
   - Nowe dania to zupa rybna i gulasz myśliwski. Po ciepłym posiłku stamina przez kilka godzin wraca o ponad jedną trzecią szybciej.
   - Zapasy: sól z wody morskiej (tylko na heksie z brzegiem), solona ryba, suszone mięso, dżem, warzywa i dania w glinianych słoikach.
   - Piwniczka to pojemnik na 12 miejsc, w którym świeże jedzenie psuje się cztery razy wolniej.
5. **v0.48.0: łączenie i rozbudowa budynków (zrobione).**
   - Dom ma do czterech poziomów. Na każdy prowadzą osobne schody albo drabina, która mieści się na jednym polu, więc da się zbudować wieżę (jest jej gotowy plan).
   - Nowy dom stawiany obok stojącego dosuwa się do jego ściany. Wspólna ściana jest jedna, w planie są w niej drzwi, a podłogi obu domów są równe. Połączone domy liczą się razem jako schronienie.
   - W gotową ścianę wstawia się drzwi albo okno bez otwierania planu, także między pokojami. Połowa materiałów wraca.
   - Zamówienie właściciela: Dom postawiony przy domu łączy się z nim i da się przejść z jednego do drugiego. Okna i drzwi można wstawić osobno w ścianę gotowej bryły, także między dwoma pokojami. Budynki mogą być wyższe niż jedno piętro, więc da się zbudować wieżę, a na górę prowadzą też drabiny.
   - **v0.48.1: pełny ekran na telefonie (zrobione).** Włącza go pierwsze dotknięcie gry, bo przeglądarki nie pozwalają wcześniej. Na iPhonie działa po dodaniu gry do ekranu początkowego.
6. **v0.49.0: łączenie tratw i chodzenie po pokładzie (zrobione).**
   - Tratwa dołącza tą burtą, którą leży bliżej. Kosztuje to 2 liny. Kadłub, ładunek, paliwo i zapasy się sumują, a wiosła, które znalazłyby się w środku, wracają jako materiały. Największa tratwa ma 10 na 6 pól.
   - Od 9 pól pokładu na morzu jest przycisk „Po pokładzie”. Tratwa bez sternika powoli staje.
   - Z pokładu łowi się wędką albo włócznią i można celować. Rzucona włócznia jest na lince i wraca do ręki.
   - Zamówienie właściciela: Dwie tratwy ustawione obok siebie można połączyć w jedną większą. Po dużej tratwie chodzi się także na morzu, łowi z niej ryby i rzuca włócznią.
   - **v0.49.1: swobodne nurkowanie i obrona w wodzie (zrobione, zamówienie właściciela).**
     - Pływak nurkuje bez przycisku: wystarczy popatrzeć w dół i płynąć. Wynurza się sam, gdy dopłynie do powierzchni. Z tratwy skacze się do wody przyciskiem, a „Wynurz się” zostaje jako skrót tuż pod powierzchnią.
     - Pod wodą nie ma strzałek góra i dół. Płynie się tam, gdzie patrzy gracz.
     - Przycisk „Celuj” w wodzie sam wyjmuje z plecaka harpun albo podwodną kuszę. Kusza (kuźnia odblokowuje, robi się ją w warsztacie) strzela dalej i mocniej, ale długo się ładuje.
     - Na dnie leżą małże. Otwiera się je nożem i mniej więcej w co drugim jest perła, czyli skarb jak złote monety.
7. **(gotowe, v0.56.0) Śmierć do wyboru.** Na początku nowej gry gracz wybiera zasadę (decyzja właściciela; utraty przytomności ma nie być):
   - **śmierć na stałe:** koniec gry, jak dotąd,
   - **kolejny rozbitek:** nowa postać pojawia się na plaży, a wyspa, budowle i zapasy zostają. Budzi się o świcie następnego dnia, zna receptury poprzednika, a jego rzeczy czekają tam, gdzie zginął (z morza na brzegu, z podziemi przed wejściem).
   - W obu trybach rozbitek zaczyna w pozycji leżącej na plaży, jakby morze go właśnie wyrzuciło, i dopiero wstaje.
   - Ten etap jest przed erupcjami, a zasada kolejnego rozbitka ma pasować też do trybu dla wielu graczy.
8. **(gotowe, v0.60.0) Wulkan, stacja badawcza i erupcje.** Na jednej wyspie, nie na głównej, stoi wulkan, do którego trudno się dostać. Przy nim jest stacja geologiczna, częściowo zrujnowana i zasypana pyłem, do przeszukania. Co jakiś czas wulkan wybucha i na okoliczne wyspy losowo spadają kamienie, które mogą trafić także w dom gracza. Zasady równowagi: erupcje są rzadkie, wcześniej ostrzega drżenie ziemi i dym, kamienie widać przed upadkiem, a uszkodzoną część domu da się naprawić.
9. **(gotowe, v0.61.0) Widok z oczu postaci i przebudzenie.** Grę można przełączać między widokiem zza pleców a widokiem z oczu postaci. Przebudzenie na plaży widać z oczu rozbitka: mruga, a rozmyte kształty i kolory powoli nabierają ostrości. Samo przebudzenie powstaje razem z leżącym rozbitkiem z punktu 7.
10. **(gotowe, v0.62.0) Pełne zużywanie się narzędzi i broni.** Podstawa działa od v0.24.0. Dojdzie widoczny stan trzymanej rzeczy, słabsze ciosy zużytą bronią, ostrzeżenie przed złamaniem oraz ostrzenie i naprawa.
11. **(gotowe, v0.63.0) Pancerze.** Ze skór i innych materiałów. Nosi się je na sobie, zmniejszają rany i też się zużywają.

### Podziemia na wspólnej mapie, paliwo i fabuła (zamówienie właściciela, po v0.49.1)

Decyzja właściciela: te kroki idą zaraz po nurkowaniu, przed punktami 7-11 powyżej. Każdy krok to osobna wersja, licząc od v0.50.0.

1. **(gotowe, v0.50.0) Zejścia zamiast przenoszenia.** Dotyczy od razu wszystkich dziesięciu podziemi: jaskiń, świątyń, fortów i bunkrów. Wejście nie przenosi do innej mapy. Schody świątyni prowadzą w głąb, a poniżej poziomu ziemi zaczyna się labirynt z potworami, pułapkami i skarbami. Do jaskini po prostu się wchodzi. Nie ma przycisku ani zaciemnienia, a schody widać już sprzed drzwi.
2. **(gotowe, v0.51.0) Bunkry.** Nad ziemię wystaje mała część, a duża jest pod spodem. Poziomy łączą schody, drabinki i windy. Winda wymaga prądu z generatora, a ten paliwa. Kanister do pierwszego uruchomienia leży przy generatorze. Drabina prowadzi na dół dopiero wtedy, gdy ktoś od dołu odrygluje właz, więc z dolnego poziomu zawsze da się wrócić.
3. **(gotowe, v0.52.0) Forty i lochy.** Na powierzchni jest tylko kilka pomieszczeń w ocalałych budynkach, a w każdym forcie jest zejście do lochów. Lochy dzielą wrota, bramy i kraty zamknięte na klucz. Klucze leżą albo zdobywa się je w ruinach. Każdy zamek musi dać się otworzyć kluczem, do którego da się dojść wcześniej (pilnuje tego test). Od środka każdą bramę otwiera rygiel, bez klucza. Na powierzchni zostają koszary, które już tam są, żeby nie burzyć obozów na dziedzińcu.
4. **(gotowe, v0.53.0) Gniazda.** Oprócz szkieletów, mumii i zombie w podziemiach gnieżdżą się dzikie zwierzęta. W gniazdach są wskazówki i klucze: warany w jaskiniach i bunkrach, jaguar w świątyni, a w lochach dziki pilnują żelaznego klucza.
5. **(gotowe, v0.54.0) Ropa i rafinacja.** Złoża ropy są na Zachodnich Bagnach, Przylądku Santa Cruz i w Szarych Szczytach, a rafineria i paliwo w księdze receptur. Trzy porcje ropy i węgiel drzewny dają dwa kanistry. Na każdym heksie z brzegiem leży kanister albo beczka paliwa, a w każdym bunkrze stoją na dole dwie beczki.
6. **(gotowe, v0.57.0) Fabuła i dziennik.** Wątek z `FABULA.md`, przyjęty przez właściciela: 13 stron dziennika w stałych miejscach (tablice, dwa słowniki, listy, meldunki i notatki). Tablice widać jako znaki, dopóki gracz nie ma obu słowników. Sejf z Sercem Góry otwiera szyfr z wojskowego rozkazu, a kamień oddany w kraterze usypia zmarłych w podziemiach. Fabuły nie trzeba kończyć, żeby wygrać. Od v0.60.0 oddanie Serca kończy też erupcje, a w stacji badawczej leżą dwie dodatkowe strony.
7. **(gotowe, v0.58.0) Poradnik na osobnej stronie.** Adres gry z dopiskiem `/poradnik/`: receptury, zasoby, narzędzia, budynki, tratwy, mapa, podziemia, fabuła i droga do masztu radiowego. Build składa ją z danych gry, więc aktualizuje się przy każdej publikacji.
8. **(gotowe, v0.59.0) Zdobienia podziemi.** Zamówienie właściciela: na ścianach tuneli rysunki i wzory w stylu azteckim, inkaskim albo maoryskim, a w bunkrach napisy, które da się odczytać tylko częściowo.
7. **(gotowe, v0.55.0) Posągi.** Na każdej wyspie stoją posągi z symbolami w stylu maoryskim, a na jednej głowy jak z Wyspy Wielkanocnej. Na razie to ozdoba.

Kable są już konieczne do masztu: receptura wymaga 3 kabli (od v0.46.0). Ten warunek zostaje.

### Tubylcy, kanibale i pracownicy (zamówienie właściciela, po v0.63.0)

Każdy krok to osobna wersja. Kolejność wynika z zależności: najpierw to, z czego korzystają następne kroki.

1. **(gotowe, v0.64.0) Postęp tylko przez technologie.** Nowe receptury odkrywa wyłącznie zrobione narzędzie albo postawiona budowla, nigdy samo znalezisko. Metal wytapia się w piecu samym młotkiem, kuźnia nie wymaga już kombinerek z wraku, a elektryki uczy nowa budowla, stół elektryka. Materiałów nadal trzeba szukać w świecie.
2. **(gotowe, v0.65.0) Dziewięć wysp w losowym układzie.** Dochodzą dwie wyspy. Położenie wysp losuje świat, ale według zasad: Wyspa Rozbitków jest mniej więcej w środku, bliższe wyspy mają to, co potrzebne wcześniej, między wyspami jest miejsce na rejs, a żadna się nie styka. Dawne zapisy zachowują swój układ.
3. **(gotowe, v0.66.0) Rozwinięte gotowanie.** Trzy stopnie: ognisko z kijkiem (pieczenie po jednej rzeczy), trójnóg z garnkiem (zupy i gulasze) i kamienny piec (pieczenie i wędzenie na zapas).
4. **(gotowe, v0.67.0) Zbiorniki na płyny.** Pusty kokos, wiadro, kanister, beczka drewniana i metalowa. Każdy ma pojemność i trzyma wodę albo paliwo, nigdy jedno na drugim.
5. **(gotowe, v0.68.0) Pułapki.** Na lądzie wnyki i wilcze doły, w morzu klatki na homary i sieci. Łapią z czasem, trzeba je sprawdzać i naprawiać.
6. **(gotowe, v0.69.0) Osada tubylców na Wyspie Ognia.** Chaty, ogniska i ruiny kościoła polskich misjonarzy, dlatego mieszkańcy mówią po polsku.
   - Mają rytm dnia: jedzą, gotują, łowią, śpią w chatach. W niebezpieczeństwie bezbronni chowają się w chatach, a wojownicy bronią osady.
   - Na ich wyspie nie wolno budować, ale odwiedzać można.
   - Kto jest miły (schowana broń, przywitanie, podarunek), z tym chcą handlować. Kto zaatakuje, ma przeciwko sobie całą osadę. Pojednanie jest możliwe, ale drogie.
7. **(gotowe, v0.70.0) Handel i wykup jeńców.** Płaci się perłami, złotem i skarbami. Osada przetrzymuje jeńców, których gracz może wykupić. Wykupiony jest od razu wolny i sam decyduje się pracować za jedzenie i dach.
8. **(gotowe, v0.71.0) Pracownicy i wspólny spichlerz.** Pracownik potrzebuje jedzenia ze spichlerza i miejsca do spania pod dachem, inaczej po ostrzeżeniu odchodzi. Zadania: uprawa, sprawdzanie pułapek i sieci, rąbanie drewna do składziku, gotowanie, doglądanie warsztatów. Chodzą i pracują na oczach gracza.
9. **(gotowe, v0.72.0) Kanibale i obrona bazy.** Osobne, zawsze wrogie plemię, które przypływa łodziami, czasem także na inne wyspy.
   - Łodzie widać wcześniej, a ataki są rzadkie i zależą od rozwoju bazy.
   - Atakują z głową: podchodzą z kilku stron, chowają się za drzewami i skałami, zmieniają kryjówki, osłaniają się nawzajem i uciekają po stratach. Odsłaniają się przy przebiegnięciu i rzucie, więc gracz ma kiedy trafić.
   - Obrona: palisada, brama, zaostrzone pale, wieża strażnicza i dzwon alarmowy.
10. **(gotowe, v0.73.0) Uciekinierzy.** Kanibale czasem gonią bezbronnego tubylca. Uratowany dołącza do bazy jako pracownik.
11. **(odłożone) Tryb dla wielu graczy.** Właściciel zdecydował po v0.73.0, że na razie gra zostaje dla jednej osoby. Nie zaczynać bez jego nowej decyzji.

### Interfejs w klimacie gry (zamówienie właściciela, zrobione w v0.74.0)

Inna czcionka, drewniany joystick, mniej okien, napisy wiszące w powietrzu i klimatyczne ikony zamiast sterylnych.

### Burze i znaleziska (zamówienie właściciela, zrobione w v0.75.0)

Rzeczy wyrzucone z plecaka leżą obok gracza. Zebrane patyki, kamienie i muszle nie wracają w to samo miejsce: nowe pojawiają się po burzy, co kilka dni i za każdym razem gdzie indziej. Kokosy spadają losowo pod palmami. Podczas burzy są duże fale, a tratwą płynie się dużo trudniej.

### Siatka craftingu (zamówienie właściciela, zrobiona w v0.76.0)

Dwa miejsca na narzędzia i dziewięć na przedmioty. Rzecz da się zrobić, gdy wszystko leży we właściwym układzie. Za pierwszym razem układa się ją ręcznie (księga pokazuje wzór), a potem wystarcza przycisk w księdze.

### Głazy, palmy i rzucanie (zamówienie właściciela, zrobione w v0.77.0)

- Głaz rozbity kilofem albo dużym młotem rozpada się na wiele mniejszych kamieni i już nie wraca.
- Ścięta palma przewraca się na ziemię i nie odrasta. Zostają po niej liście i pień, a jeśli miała dojrzałe kokosy, to także one. Inne drzewa dają więcej pni, ale bez kokosów i liści palmy.
- Pień nosi się w dwóch rękach. Siekierą rąbie się go na patyki, a piłą na deski. Każdy materiał ma inne zastosowanie.
- Kokosy na palmie są najpierw zielone i nie spadają, potem brązowieją i spadają po 5-8 dniach. Brązowe można strącić wcześniej, rzucając kamieniem albo kijem.
- Rzucanie ma mieć dobrą fizykę: kamień, patyk i pochodnia koziołkują, odbijają się od ziemi, skał i pni i toczą po zboczu. Podczas zamachu widać łuk lotu.

### Postać z Meshy (zamówienie właściciela, zrobione w v0.78.0)

- Rozbitek dostaje model zrobiony w Meshy, z twarzą wzorowaną na cechach właściciela (tylko z opisu słownego: zdjęcia nie ma w repozytorium ani w Meshy).
- Limity: najwyżej 4500 trójkątów, jedna siatka i jedno rysowanie, tekstura 512 px, plik do 500 KB, szkielet do 30 kości, wzrost 1,8 m, stopy na poziomie 0, twarz w stronę +Z.

### Bieganie i skakanie (zamówienie właściciela, zrobione w v0.79.0)

- Tryb biegu: szybciej niż zwykły chód, za staminę. Bez staminy, ze skradaniem albo z pniem w rękach się nie biegnie.
- Skok: z grawitacją i kolizjami, żeby dało się przeskoczyć niskie przeszkody.
- Przyciski na telefonie i klawisze na komputerze.

### Modele z Meshy (zamówienie właściciela)

- v0.80.0: palma w częściach (pień, liść, kokos brązowy i zielony), powalona palma, ścięty pień. Stany palmy powstają z dołożonych kokosów.
- v0.81.0: kilka rodzajów drzew dżungli, liany, głazy i kamienie.
- v0.82.0: pierwsze narzędzia: kamienny nóż, siekiera, młot, włócznia i pochodnia.
- v0.83.0: wąż zwinięty, pełzający i zwisający z drzewa.
- Każdy model jest uproszczony, a kolory z tekstury są przeniesione na trójkąty, więc skleja się z resztą mapy bez dodatkowych tekstur.

### Kierunek rozwoju: przetrwanie (po etapie 3)

Gra ma zmierzać w stronę prawdziwej walki o przetrwanie: zaczyna brakować jedzenia, więc gracz ryzykuje i przeszukuje kolejne miejsca. Liczb z rozdziałów 4 i 5 na razie nie zmieniamy. Do ustalenia z właścicielem po etapie 3:

- większa mapa, z większą liczbą stref niż 25

## 8. Zasady pracy

- Kończ jeden etap, zanim zaczniesz następny. Nie dodawaj funkcji spoza planu, tylko zaproponuj je na końcu etapu.
- Nie pisz, że coś działa, jeśli tego nie uruchomiłeś. Jeśli czegoś nie da się sprawdzić, powiedz to wprost.
- Przy drobnych decyzjach wybierz sam i napisz jednym zdaniem, co wybrałeś. Pytaj, gdy zmienia to zasady gry albo wygląd całości.
- Commituj małymi krokami, z opisem po polsku. Nie używaj `push --force`.
- Zapis gry ma numer wersji. Po zmianie formatu stary zapis nie może wywalić gry.
- Żadnych kluczy ani haseł w repozytorium, bo jest publiczne.
- Po etapie podaj krótko: co zrobiłeś, jak to sprawdzić i co wymaga mojej decyzji.

## 9. Zacznij teraz

1. Sprawdź, czy są oba pliki w `reference/`, i przeczytaj je.
2. Napisz mi w maksymalnie 10 punktach, jak rozumiesz zadanie i co w planie budzi wątpliwości.
3. Zrób etap 0, a potem się zatrzymaj.
