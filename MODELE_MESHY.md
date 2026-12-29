# Zasady tworzenia modeli z Meshy

Każdy nowy obiekt z Meshy powstaje według tych zasad, żeby cała gra wyglądała jak zrobiona jedną ręką. Przeczytaj je przed zamówieniem modelu, a po zmianie sposobu pracy popraw ten plik.

## 1. Styl

- **Low-poly z dużymi, płaskimi ściankami.** Kształt poznaje się po obrysie, a nie po drobnych szczegółach.
- **Jeden kolor na trójkąt, bez tekstur.** Malowany cień i jaśniejszy czubek robi się kolorem ścianek.
- **Ciepłe, naturalne barwy**, zgodne z `src/world/palette.ts`. Zieleń dżungli jest nasycona, drewno czerwonobrązowe, a kamień szarobrązowy z odrobiną mchu. Gdy Meshy odda inny odcień, popraw go polem `tint`, a nie nowym zamówieniem.
- **Rzeczy ręcznie zrobione**: krzywe drewno, sznur, łupany kamień. Bez połysku, czystej bieli i czerni.
- **Lekka przesada proporcji**: grubsze pnie, większe głowice narzędzi i szersze liście, bo gracz ogląda je na telefonie.
- Bez napisów, znaków firmowych i podobieństwa do istniejących postaci z gier czy filmów.

## 2. Stały opis dla Meshy

Najpierw obraz, potem model z tego obrazu. Opis obrazu zawsze zaczyna się tak samo, a dalej jest jedno albo dwa zdania o samej rzeczy:

> Stylized painterly low-poly game asset, clean chunky facets, warm natural colours, soft even light, no shadows on the ground, isolated on plain light grey background, full object in frame, centered.

- Obraz: `text-to-image`, model `nano-banana-pro`, proporcje 1:1.
- Model: `image-to-3d`, `meshy-t3-preview`, siatka z trójkątów, tekstura `meshy-7`, zamawiane 120-500 ścianek.
- Jedna rzecz na obraz. Napisz też, czego ma nie być: podłoża, liści, dodatkowych gałęzi.
- Obejrzyj obraz, zanim zamówisz model. Poprawienie opisu jest tańsze niż poprawianie siatki.
- Do Meshy nie wysyłaj zdjęć ani danych prawdziwych osób.

## 3. Najpierw części, potem całość

Rzeczy, których jest dużo, składają się losowo z kilku części, a nie z dziesiątek osobnych modeli:

| Co | Części | Co jest losowe |
|---|---|---|
| Drzewa dżungli | dwa pnie, konar z kępą liści | liczba, miejsce i długość konarów, wysokość (`boughsOf`, `stretchOf`) |
| Skały | dwie bryły i dokładany kawałek | od jednego do trzech kawałków, obrót, wysokość (`lumpsOf`) |
| Trawa | trzy kępki i małe źdźbła | od pięciu do jedenastu źdźbeł wokół kępy (`sprigsOf`) |
| Palmy | jedna palma i osobne kokosy | kokosy zielone, brązowe albo ich brak (`hangingOn`) |

- Układ wynika z numeru rzeczy (`src/world/boughs.ts`, losowość z `rng.ts`), więc nie trafia do zapisu i zawsze jest taki sam.
- Wszystkie dokładane części jednego rodzaju to jedna siatka z egzemplarzami. Nowy kształt nie może dokładać draw calls za każdą sztukę.
- Część nie może wystawać poza miejsce, o które opiera się postać.

## 4. Droga modelu do gry

1. Pobierz `.glb` poza repozytorium.
2. Dopisz go do `tools/meshy/modele.json`: plik, liczba trójkątów, wymiar, punkt oparcia i ewentualnie `tint`.
3. `tools/meshy/bake.py` robi z tego `src/models/meshyData.ts`. Tego pliku nie poprawia się ręcznie.
4. W kodzie bierze go `meshy(nazwa, ustawienie, wygięcie)` i skleja z resztą przez `merge`.
5. Obejrzyj model z kilku stron, a potem w grze na ekranie telefonu.

Cienkich i pasiastych rzeczy (liście, trawa, węże) narzędzie nie uprości bez szkody. Wtedy projekt z Meshy jest wzorem, a siatkę o tych samych kształtach i kolorach robi krótka funkcja w `src/models`.

## Węże i inne wzorzyste zwierzęta

Paski i łuski giną przy upraszczaniu siatki. Dlatego według projektu z Meshy powstaje rurka z kodu (`src/models/snakes.ts`), w której każdy odcinek ciała ma jeden kolor. Kolory bierz z projektu.

## Ludzie

- **Surowo i dorośle.** Prawdziwe proporcje ciała, normalna głowa i dłonie, twarde twarze, zmęczenie i blizny. Nic dziecinnego ani bajkowego.
- Do stałego opisu dopisz: „Gritty mature, realistic human proportions, hard serious expression, muted earthy colours. Not cartoonish, not cute, not chibi”.
- **Wszyscy mieszkańcy wysp to jeden zmyślony lud**: osada, dzieci, pracownicy (dawni jeńcy) i kanibale. Wyglądają jak mieszanka rdzennych mieszkańców Karaibów i Samoańczyków, a każda postać może mieć trochę inne rysy. To nie są Indianie z prerii: bez pióropuszy sięgających pleców i skór z frędzlami.
- Zawsze napisz wprost: „Islander of an invented tropical island people, a mix of indigenous Caribbean and Samoan Polynesian looks”, a potem rysy tej osoby. Włosy są czarne, gęste, falowane albo kręcone (u starych siwe).
- **Skóra jest brązowa, w różnych ciemniejszych odcieniach** („natural brown skin, not red, not pale”). Odcień nie zależy od tego, kto jest dobry, a kto zły.
- Stroje z tego, co jest na wyspie: wzorzysta kora, plecione liście i włókna, sucha trawa, muszle, kły, kości, pióra i kwiaty, do tego geometryczne tatuaże. Bez butów i strojów europejskich.
- Lud jest zmyślony, więc nie kopiuj prawdziwych plemion. Dzieci są zawsze w pełni ubrane i nigdy nie walczą.
- Znaki rozpoznawcze: osada ma morski kolor (teal), nasi pracownicy czerwoną spódnicę i opaskę, a kanibale czaszki, kości, czerń i biel.

- **W grze** (`src/models/people.ts`): model zamawiaj z rozłożonymi rękami („a-pose”) i bez broni. Kod opuszcza ręce, daje broń i dokłada oczy, brwi i usta, bo przy upraszczaniu giną.
- Wzrost: wódz 2,1 m z piórami, strażnik 1,98, kobieta 1,7, dziecko 1,25, robotnik 1,8, kanibal z włócznią 1,95, kanibal z maczugą 2,1.

Postać rozbitka to jedyny model na szkielecie i z teksturą. Jego limity są w `SKIN` w `src/models/skin.ts`.

## Zwierzęta i potwory

- Projekt pokazuje zwierzę z boku, z rozstawionymi nogami, a potwora jak człowieka, z rozłożonymi rękami i bez broni.
- W grze przód jest po stronie +z, więc w `modele.json` ustaw `turn`. Nogi, skrzydła i płetwy rusza kod (`src/models/beasts.ts`): każdy róg dostaje własną siłę ruchu, bez szkieletu.
- Oczy, cętki i inne drobiazgi giną przy upraszczaniu. Dokłada je kod w miejscu znalezionym na powierzchni (`sideAt` i `frontAt` w `src/models/surface.ts`).
- Jeden model może służyć dwóm gatunkom: pantera to jaguar w czerni, a żółw lądowy to pomniejszony morski.

## 5. Limity

| Rzecz | Najwięcej trójkątów |
|---|---|
| Źdźbło, kamyk, konar | 10-25 |
| Płomień | 170 |
| Wrak na lądzie (cały kadłub) | 2500 |
| Wyposażenie wraku | 700 |
| Kępka trawy | 20 |
| Skała, kawałek skały | 40 |
| Drzewo bez konarów | 110 |
| Narzędzie w ręce | 110 |
| Wąż i inne małe stworzenie | 200 |
| Palma z bliska | 260 |
| Człowiek (bez broni) | 800 |
| Kunsztowna włócznia | 130 |
| Muszla | 80 |
| Rybka z rafy (z kodu) | 60 |
| Nietoperz, manta | 300 |
| Zwierzę lądowe i morskie | 500 |
| Jaguar razem z cętkami | 800 |
| Pająk olbrzym | 650 |
| Szkielet, zombi, mumia (z bronią) | 860 |
| Chatka | 700 |
| Długi dom wodza | 1000 |
| Wrak statku ze startu | 1400 |
| Drzewo widziane z daleka | 20, a na horyzoncie 12 |

- Cała scena: do 150 tys. trójkątów i 100 draw calls na każdym heksie. Mierz po każdej zmianie, bo rzeczy na horyzoncie są tysiące i nawet kilka trójkątów więcej robi dużą różnicę.
- Każda rzecz, którą widać z daleka, ma prostszą wersję w tych samych kolorach, żeby zmiana nie rzucała się w oczy.
- Limitów pilnuje `tests/meshy.test.ts`. Dopisz tam każdy nowy model.

## 6. Skala

- 1 jednostka to 1 metr, a rozbitek ma około 1,75 m.
- Rzecz stoi na ziemi w punkcie `y = 0` i jest wyśrodkowana, żeby dało się ją obracać.
- Broń i narzędzia ustawia się w układzie ramienia: dłoń w punkcie `[0, -0.62, 0]`.
