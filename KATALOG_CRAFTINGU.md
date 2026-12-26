# Katalog craftingu: kolejność i balans

Źródło: „Survival wyspiarski, katalog surowców, craftingu i rozwoju technologicznego”, wersja 1.0 (dokument właściciela). Ten plik ustala, w jakiej kolejności materiały wchodzą do gry i ile są warte. Policzył to program, który przeszedł wszystkie receptury od gołych rąk do prądu.

## Jak czytać liczby

- **Wartość** to sekundy pracy gracza na jedną sztukę razem ze wszystkimi składnikami. Nie liczy chodzenia, więc w grze trzeba ją pomnożyć mniej więcej przez trzy. To wartość do sprawdzenia w testach.
- **Praca** to długość animacji w sekundach, od 3 do 15. Rośnie z wartością składników: 1,5 razy pierwiastek z ich wartości.
- **Stos** to liczba sztuk w jednym miejscu plecaka. Kreska oznacza rzecz, którą się stawia.
- **Stopień** to liczba kroków od gołych rąk, razem z potrzebnymi narzędziami i stanowiskami. W obrębie etapu gra odblokowuje rzeczy według stopnia, a potem według wartości.
- Etap wynika z najpóźniejszego składnika, narzędzia albo stanowiska, a nie z oceny na oko.

## Trzy zakleszczenia w katalogu i ich poprawki

Bez tych poprawek 106 z 257 receptur byłoby nie do wykonania.

1. **Piła, szczypce i klucz.** Piła wymaga śrub, śruby zestawu mechanika, zestaw skrzynki narzędziowej, a skrzynka piły. Szczypce wymagają metalu, a metal szczypiec. Poprawka: na pierwszym wraku przy brzegu zawsze leżą jedna piła, jedne szczypce i jeden klucz. Dlatego wraki na lądzie muszą powstać przed obróbką metalu.
2. **Metalowa siekiera i twarde drewno.** Siekiera wymaga twardej deski, a twarde drewno „dobrej siekiery”. Poprawka: twarde drewno można ściąć kamienną siekierą, tylko wolniej. Tak działa już dziś mahoń.
3. **Przewody i stół elektryczny.** Stół wymaga przewodów, a przewody robi się na stole. Poprawka: przewody robi się w zwykłym warsztacie, szczypcami.

Surowce, których katalog nie używa w żadnej recepturze wprost: pióra, banan, dziki owoc, jagody, żwir, marakuja, jackfruit, pomarańcza, cebula, lina okrętowa. Owoce pasują do receptur „owoce jednego typu”. Pióra i żwir wejdą do gry dopiero wtedy, gdy będą do czegoś potrzebne.

## Kamienie milowe

Sam czas zbierania i pracy, bez chodzenia. Dzień to 12 minut prawdziwego czasu.

| Cel | Etap | Minuty |
|---|---|---|
| Nóż, siekiera i młotek z kamienia | 0 | 2 |
| Schronienie, ognisko i kosz | 0 | 4 |
| Tratwa 2 na 2 z pokładem i wiosłami | 1 | 12-13 |
| Dom 2 na 2 z bambusa | 1 | 26 |
| Warsztat, krosno i stół krawiecki | 2 | 6 |
| Maszt z żaglem palmowym / płóciennym | 2 | 4 / 6 |
| Studnia | 2 | 8 |
| Piec i kuźnia | 3 | 9 |
| Kadłub łodzi z warsztatem łodziowym | 3 | 19 |
| Silnik zaburtowy ze zbiornikiem | 4 | 14 |
| Prąd: panel, akumulatory i lampa | 4 | 12 |

## Kolejność wprowadzania do gry

Każdy krok to osobna wersja gry. Obecne materiały (drewno, liść, lina, kamień) zostają zamienione w pierwszym kroku, a stare zapisy przeliczone.

1. **K1. Podstawy (v0.24.0, zrobione).** Patyk, gałąź, kłoda, włókno, sznurek, ostrze, plecionka, deski i pierwsze narzędzia. Receptury dostają wymagane narzędzia, zamienniki i kilka sztuk wyniku. Zużywanie się narzędzi wchodzi razem z nimi.
   - W grze wyszło trochę inaczej niż w tabelach niżej: kłoda ma stos 10, a nie 4, bo na telefonie jest tylko 12 miejsc. Drewno dryfujące daje od razu 3-4 patyki. Krzemień i sucha trawa wejdą w K3, a na ognisko starczą liście albo włókna.
   - Części domu i tratwy kosztują na razie tyle kłód co dawniej, tylko część w deskach i patykach. Nowe części z katalogu wchodzą w K2.
   - Zużycie w punktach na 100: ścięcie drzewa 4, deski z jednej kłody 8, część domu albo tratwy 2 punkty młotka, zbieranie nożem 2.
   - Bot wygrywa 98 na 100 gier, pierwszą tratwę ma 3. dnia, a do domu wraca około 13. dnia (przed zmianą 10.).
2. **K2. Bambus i nowe części (v0.25.0, zrobione).** Bambus, trzcina, kora, żywica. Bambusowe i palmowe części domu oraz tratwy.
   - Dom buduje się z liści, bambusa albo desek. Liście są najtańsze, ale zwierzę czasem się przez nie przedrze. Bambus chroni tak jak deski. Słabsze ściany można wymienić na mocniejsze bez rozbierania domu.
   - Bambusowe pole pokładu ma 10 punktów kadłuba zamiast 15, ale tratwa płynie szybciej. Nie da się go wzmocnić. Żagiel z czterech plecionek (w katalogu z sześciu) jest słabszy od płóciennego i nie wystarczy na powrót do domu.
   - Zamienniki: trzcina na plecionki, kora na włókna i rozpałkę, bambus na wędkę i schronienie. Klej i uszczelniacz wymagają warsztatu, więc wejdą w K3. Do tego czasu z żywicy robi się trzy pochodnie naraz albo rurkę do nurkowania.
   - Jedna ściana kosztuje 1 sznurek zamiast 2 lin, bo dom z ośmiu ścian zjadałby 144 włókna.
3. **K3. Warsztat i ziemia (v0.26.0, zrobione).** Warsztat, krosno, stół krawiecki, łopata, kilof, glina, piec i naczynia.
   - Płótno żaglowe i smołę można teraz zrobić samemu, więc na drogę do domu nie trzeba już szukać ich w ruinach. Samo płótno na żagiel to 24 włókna oraz krosno i stół krawiecki, więc szukanie dalej się opłaca.
   - Klej i uszczelniacz połączone w jedną smołę z żywicy (2 żywice, 2 włókna, warsztat), żeby nie zajmowały dwóch miejsc w plecaku.
   - Cegły robi się prosto z gliny i patyka na opał, bez zaprawy. W murowanym domu sen przywraca siły o ćwierć szybciej.
   - Igła była z muszli, a od v0.98.0 jest z kości albo z ości ryby. Naczynie mieści 2 porcje wody i napełnia się przy piciu ze zbiornika.
   - Apteczka powstaje z 2 płócien i żywicy, a płaszcz chroni przed burzą.
   - Od v0.163.0 piec, kamienny piec, kuźnia i rafineria działają dopiero po rozpaleniu, a drewno się w nich wypala. Przy każdym stanowisku pracuje się w jego oknie.
4. **K4. Woda i kuchnia (v0.27.0, zrobione).** Deszczówka, filtr, owoce, kuchnia, suszarnia i wędzarnia (od v0.66.0 kamienny piec, a zupy gotuje trójnóg).
   - Od v0.162.0 każda słodka woda jest pitna i taka sama (z jeziora, ze studni, z deszczu). Filtr i gotowanie wody wypadły z gry.
   - Zbieracz mieści 6 porcji. O świcie przybywają 4 w deszczowy dzień, a 1 w suchy. Dzięki niemu da się mieszkać na plaży.
   - Na początek są trzy owoce: banan, mango i ananas. Jest ich mało i psują się w nocy, więc warto je suszyć albo gotować.
   - Destylator, sól i garbarnia pominięte, bo zbieracz i wędzarnia dają to samo prościej.
5. **K5. Uprawy i studnia (v0.28.0, zrobione).** Grządka, podlewanie, kompost i studnia.
   - Trzy uprawy: bataty, kukurydza i ananasy. Dzikie bataty i kukurydza nie odrastają, więc służą głównie jako sadzonki.
   - Cztery grządki w obozie to najwyżej tyle jedzenia, ile gracz zjada, i tylko gdy podlewa je codziennie. To nagroda za rozbudowany obóz, a nie sposób na początek gry.
   - Jedna porcja wody podlewa wszystkie grządki obok, ale tylko z naczynia trzymanego w ręce (od v0.162.0). Deszcz podlewa sam. Sucha ziemia spowalnia wzrost, ale roślina nie ginie.
   - Studnia mieści 12 porcji i musi stać co najmniej 35 m od morza. Pompy, rynny i zraszacze czekają na metal i prąd (K6 i K8).
   - Szklarnia, zagrody i pozostałe rośliny z katalogu odłożone, bo na razie nie dają niczego nowego w rozgrywce.
6. **K6. Wraki na lądzie i metal (v0.29.0, zrobione).** Odzysk z wraków, metal, kuźnia, gwoździe, wzmocniona skrzynia i łóżko.
   - Przy każdym wraku na lądzie leży skrzynka z piłą, szczypcami i kluczem, więc już pierwszy znaleziony otwiera dalszą drogę. Obok jest złom i blacha. Nic z tego nie odrasta.
   - Metal i gwoździe robi się w warsztacie, a blachę i narzędzia w kuźni.
   - Metalowa siekiera, kilof, łopata i włócznia działają tak samo jak zwykłe, ale starczają na trzy razy dłużej.
   - Od v0.44.0 jest broń do strzelania. Łuk: 3 patyki i 2 sznurki. Cztery strzały: 2 patyki, kamień i liść. Harpun: 3 patyki, 2 liny i obsydian albo metal. Kusza (warsztat): 2 twarde drewna, 2 metale, lina i 2 sznurki. Sześć bełtów (kuźnia): metal i 2 patyki.
   - Od v0.46.0 maszt radiowy wymaga też 3 stalowych segmentów, które holuje się tratwą. Od v0.47.0 są sól (2 patyki i woda morska w garnku), 3 słoiki (2 gliny i patyk w piecu), solona ryba i mięso (2 sztuki i sól), dżem (3 owoce i słoik), kiszonki (2 warzywa, sól i słoik), danie w słoiku oraz piwniczka: 12 kamieni, 4 gliny i 4 deski.
   - Od v0.49.1 jest podwodna kusza (warsztat): twarde drewno, 2 metale, 2 liny i żywica.
   - Piła w warsztacie daje 3 deski z kłody zamiast 2. Osobny stół stolarski pominięty.
   - Przecinak, śrubokręt i śruby zastępują klucz i gwoździe, żeby nie zajmować miejsca w plecaku. Rudy pominięte, bo metal jest z wraków.
   - Łóżko obok śpiącego przyspiesza sen o ćwierć, ale tylko pod dachem.
7. **K7. Kadłub łodzi i silnik (v0.30.0, zrobione).** Trzeci rodzaj pokładu, naprawa silnika i paliwo.
   - Pole kadłuba: 4 deski, twarde drewno, 4 gwoździe i smoła, a do tego piła. Waży połowę tego co kłody i wytrzymuje dwa razy tyle. Liczy się jak mocny pokład w drodze do domu.
   - Rama, poszycie i kil z katalogu to jedna część, bo osobno dawałyby tylko więcej klikania. Osobny warsztat łodziowy pominięty: buduje się na brzegu, jak resztę tratwy.
   - Sprawny silnik dalej leży w bunkrze. Uszkodzony jest przy każdym wraku statku poza pierwszą wyspą, a naprawia się go w kuźni za 3 metale, blachę i gumę (od v0.129.0, wcześniej smołę).
   - Kanister starcza na około trzy minuty rejsu, a bak mieści dwa. Paliwa nie da się zrobić, leży przy wrakach. Bez paliwa zostają żagle i wiosła.
   - Koło sterowe, kotwice i pływaki z beczek pominięte, bo nic nie zmieniają: tratwa i tak stoi w miejscu, gdy nikt nie steruje.
8. **K8. Prąd, radio i nawigacja (v0.31.0, zrobione).** Panel z akumulatorem, lampa, pompa, wieża radiowa i mapa.
   - Części leżą przy wrakach na lądzie: przewody wszędzie, konsole z elektroniką w samolotach i statkach, panele w kontenerach i statkach, a radio tylko w samolotach.
   - Panel, regulator i bank akumulatorów to jedna budowla. Ładuje się w dzień, w słońcu dwa razy szybciej niż przy chmurach, i zasila wszystko w promieniu 25 m.
   - W świetle lampy nie atakuje żadne zwierzę. Cała noc zużywa około 40 procent akumulatora.
   - Pompa co rano podlewa grządki wodą ze studni. Latarka stojącego przy panelu ładuje się sama, bez baterii.
   - Radiostacja z masztem podaje pogodę na jutro i odkrywa na mapie morza wszystkie wyspy, ruiny i wraki. Mapa z płótna i węgla robi to samo dla odkrytych terenów.
   - Stoły elektryczny i mechaniczny, generator, lodówka, wciągarka i lornetka pominięte: nie dają nic, czego nie robi już coś innego.
   - Od v0.43.0 wieża to osobno maszt i radiostacja, a wezwanie pomocy przez radio kończy grę.
   - Od v0.46.0 maszt potrzebuje 3 stalowych segmentów leżących obok, 3 grubych kabli (kabel: 3 przewody i guma, w warsztacie; przed v0.129.0 smoła), 4 metalu, 12 gwoździ, 4 lin, 4 desek i elektroniki.


## Etap 0 Rozbitek

Surowce:

| Surowiec | Narzędzie | Wartość | Stos |
|---|---|---|---|
| Patyk | ręce | 3 | 20 |
| Włókno | ręce | 3 | 20 |
| Drewno dryfujące | ręce | 3 | 20 |
| Kamień | ręce | 3 | 20 |
| Kokos | ręce | 3 | 20 |
| Krzemień | ręce | 3 | 20 |
| Liść | ręce | 3 | 20 |
| Muszla | ręce | 3 | 20 |
| Piasek | ręce | 3 | 20 |
| Pióra | ręce | 3 | 20 |
| Sucha trawa | ręce | 3 | 20 |
| Woda słona | ręce | 3 | 20 |
| Wodorost | ręce | 3 | 20 |
| Banan | ręce | 5 | 12 |
| Dziki owoc | ręce | 5 | 12 |
| Jagody | ręce | 5 | 12 |
| Krab | ręce | 5 | 12 |
| Liana | ręce | 5 | 12 |
| Mango | ręce | 5 | 12 |
| Papaja | ręce | 5 | 12 |
| Woda surowa | ręce | 5 | 12 |

Receptury, w kolejności odblokowywania:

| Nr | Produkt | Rodzaj | Stopień | Praca | Wartość | Stos |
|---|---|---|---|---|---|---|
| 0.1 | Kamienne ostrze | półprodukt | 1 | 4 | 10 | 20 |
| 0.2 | Sznurek | półprodukt | 1 | 4 | 12 | 10 |
| 0.3 | Rozpałka | półprodukt | 1 | 4 | 13 | 10 |
| 0.4 | Plecionka | półprodukt | 1 | 5 | 17 | 10 |
| 0.5 | Lina | półprodukt | 1 | 6 | 21 | 10 |
| 0.6 | Posłanie | wyposażenie | 1 | 8 | 38 | 5 |
| 0.7 | Ognisko | stanowisko | 1 | 8 | 40 | - |
| 0.8 | Węgiel drzewny × 2 | półprodukt | 2 | 3 | 4 | 20 |
| 0.9 | Kamienny nóż | narzędzie | 2 | 7 | 31 | 1 |
| 0.10 | Przynęta × 3 | wyposażenie | 3 | 3 | 3 | 5 |
| 0.11 | Haczyk | narzędzie | 3 | 3 | 6 | 5 |
| 0.12 | Woda kokosowa | wyposażenie | 3 | 3 | 6 | 5 |
| 0.13 | Włócznia rybacka | narzędzie | 3 | 8 | 34 | 1 |
| 0.14 | Kamienny młotek | narzędzie | 3 | 8 | 37 | 1 |
| 0.15 | Kamienna siekiera | narzędzie | 3 | 9 | 44 | 1 |
| 0.16 | Drabina | dom | 3 | 11 | 65 | - |
| 0.17 | Kosz magazynowy | baza | 3 | 14 | 106 | - |
| 0.18 | Kosz ręczny | narzędzie | 3 | 14 | 106 | 1 |
| 0.19 | Pojemnik kokosowy | wyposażenie | 4 | 4 | 10 | 5 |
| 0.20 | Czerpak | narzędzie | 4 | 7 | 27 | 1 |
| 0.21 | Balustrada | dom | 4 | 8 | 37 | - |
| 0.22 | Dach palmowy | dom | 4 | 11 | 65 | - |
| 0.23 | Kamienny kilof | narzędzie | 4 | 12 | 78 | 1 |
| 0.24 | Zadaszenie na tratwę | tratwa i łódź | 4 | 12 | 80 | - |
| 0.25 | Ściana palmowa | dom | 4 | 12 | 80 | - |
| 0.26 | Schronienie palmowe | dom | 4 | 13 | 91 | - |
| 0.27 | Woda pitna | wyposażenie | 5 | 3 | 8 | 5 |

## Etap 1 Obozowisko

Surowce:

| Surowiec | Narzędzie | Wartość | Stos |
|---|---|---|---|
| Bambus | nóż | 4 | 20 |
| Gałąź | nóż | 4 | 20 |
| Kora | nóż | 4 | 20 |
| Roślina włóknista | nóż | 4 | 20 |
| Trzcina | nóż | 4 | 20 |
| Ryba | ręce | 6 | 12 |
| Zioła kulinarne | nóż | 8 | 8 |
| Zioła lecznicze | nóż | 8 | 8 |
| Żywica | nóż | 8 | 8 |
| Kłoda | siekiera | 10 | 4 |

Receptury, w kolejności odblokowywania:

| Nr | Produkt | Rodzaj | Stopień | Praca | Wartość | Stos |
|---|---|---|---|---|---|---|
| 1.1 | Filet rybny × 2 | żywność | 3 | 4 | 5 | 8 |
| 1.2 | Pojemnik bambusowy | wyposażenie | 3 | 7 | 27 | 5 |
| 1.3 | Ruszt | stanowisko | 3 | 8 | 40 | - |
| 1.4 | Drzwi palmowe | dom | 3 | 10 | 58 | - |
| 1.5 | Pułapka na ryby | wyposażenie | 3 | 12 | 72 | 1 |
| 1.6 | Deski × 2 | półprodukt | 4 | 5 | 8 | 20 |
| 1.7 | Igła kościana | narzędzie | 4 | 3 | 8 | 1 |
| 1.8 | Ryba pieczona | żywność | 4 | 3 | 8 | 8 |
| 1.9 | Pal nośny | dom | 4 | 8 | 39 | - |
| 1.10 | Wędka | narzędzie | 4 | 9 | 47 | 1 |
| 1.11 | Maszt | tratwa i łódź | 4 | 12 | 74 | - |
| 1.12 | Pływak bambusowy 1×1 | tratwa i łódź | 4 | 12 | 78 | - |
| 1.13 | Zbieracz deszczówki | wyposażenie | 4 | 13 | 89 | 1 |
| 1.14 | Fundament drewniany 1×1 | dom | 4 | 14 | 96 | - |
| 1.15 | Pływak z kłód 1×1 | tratwa i łódź | 4 | 14 | 96 | - |
| 1.16 | Wiosło | tratwa i łódź | 5 | 8 | 39 | - |
| 1.17 | Burta | tratwa i łódź | 5 | 10 | 54 | - |
| 1.18 | Ster drewniany | tratwa i łódź | 5 | 11 | 66 | - |
| 1.19 | Podłoga bambusowa | dom | 5 | 12 | 74 | - |
| 1.20 | Ściana bambusowa | dom | 5 | 12 | 78 | - |
| 1.21 | Podłoga drewniana | dom | 5 | 13 | 85 | - |
| 1.22 | Pokład 1×1 | tratwa i łódź | 5 | 13 | 85 | - |
| 1.23 | Skrzynia mała | baza | 5 | 13 | 85 | - |

## Etap 2 Osadnik

Surowce:

| Surowiec | Narzędzie | Wartość | Stos |
|---|---|---|---|
| Glina | łopata | 5 | 12 |
| Ziemia żyzna | łopata | 5 | 12 |
| Żwir | łopata | 5 | 12 |
| Ananas | ręce | 6 | 12 |
| Awokado | ręce | 6 | 12 |
| Batat | ręce | 6 | 12 |
| Chili | ręce | 6 | 12 |
| Chlebowiec | ręce | 6 | 12 |
| Dynia | ręce | 6 | 12 |
| Fasola | ręce | 6 | 12 |
| Guawa | ręce | 6 | 12 |
| Imbir | ręce | 6 | 12 |
| Jackfruit | ręce | 6 | 12 |
| Jam | ręce | 6 | 12 |
| Kukurydza | ręce | 6 | 12 |
| Kurkuma | ręce | 6 | 12 |
| Limonka | ręce | 6 | 12 |
| Maniok | ręce | 6 | 12 |
| Marakuja | ręce | 6 | 12 |
| Orzechy jadalne | ręce | 6 | 12 |
| Plantan | ręce | 6 | 12 |
| Pomarańcza | ręce | 6 | 12 |
| Taro | ręce | 6 | 12 |
| Trzcina cukrowa | ręce | 6 | 12 |
| Butelka | ręce | 8 | 8 |
| Gwoździe | ręce | 8 | 8 |
| Lina okrętowa | ręce | 8 | 10 |
| Mięso | nóż | 8 | 8 |
| Odłamki szkła | ręce | 8 | 8 |
| Skóra | nóż | 8 | 8 |
| Tkanina | ręce | 8 | 8 |
| Wapień | kilof | 8 | 8 |
| Złom metalowy | ręce | 8 | 8 |
| Drewno twarde | siekiera | 14 | 4 |
| Beczka | ręce | 15 | 2 |

Receptury, w kolejności odblokowywania:

| Nr | Produkt | Rodzaj | Stopień | Praca | Wartość | Stos |
|---|---|---|---|---|---|---|
| 2.1 | Pieczony batat | żywność | 3 | 4 | 10 | 8 |
| 2.2 | Bandaż | wyposażenie | 3 | 6 | 22 | 5 |
| 2.3 | Pochodnia | narzędzie | 3 | 6 | 24 | 1 |
| 2.4 | Rynna | studnia i woda | 3 | 9 | 45 | - |
| 2.5 | Pieczony chlebowiec × 2 | żywność | 4 | 4 | 5 | 8 |
| 2.6 | Pieczony plantan | żywność | 4 | 4 | 10 | 8 |
| 2.7 | Mięso pieczone | żywność | 4 | 4 | 12 | 8 |
| 2.8 | Ogrodzenie upraw | uprawa | 4 | 11 | 61 | - |
| 2.9 | Klatka | uprawa | 4 | 13 | 87 | - |
| 2.10 | Suszarnia | stanowisko | 4 | 15 | 145 | - |
| 2.11 | Mąka chlebowcowa × 2 | żywność | 5 | 5 | 8 | 8 |
| 2.12 | Suszone owoce × 2 | żywność | 5 | 5 | 8 | 8 |
| 2.13 | Suszona fasola × 2 | żywność | 5 | 5 | 8 | 8 |
| 2.14 | Przyprawa × 2 | żywność | 5 | 9 | 24 | 8 |
| 2.15 | Karmnik | uprawa | 5 | 11 | 62 | - |
| 2.16 | Stanowisko kuchenne | stanowisko | 5 | 13 | 87 | - |
| 2.17 | Garbarnia | stanowisko | 5 | 14 | 98 | - |
| 2.18 | Stół krawiecki | stanowisko | 5 | 14 | 105 | - |
| 2.19 | Krosno | stanowisko | 5 | 15 | 111 | - |
| 2.20 | Warsztat | stanowisko | 5 | 15 | 125 | - |
| 2.21 | Kruszywo × 2 | półprodukt | 6 | 4 | 5 | 20 |
| 2.22 | Pieczony jam | żywność | 6 | 4 | 10 | 8 |
| 2.23 | Glina przygotowana × 2 | półprodukt | 6 | 6 | 10 | 20 |
| 2.24 | Sałatka tropikalna × 2 | żywność | 6 | 6 | 11 | 8 |
| 2.25 | Kamień ostrzący | narzędzie | 6 | 4 | 13 | 1 |
| 2.26 | Przetworzony maniok × 2 | żywność | 6 | 7 | 14 | 8 |
| 2.27 | Płótno | półprodukt | 6 | 6 | 22 | 10 |
| 2.28 | Olej kokosowy | żywność | 6 | 6 | 24 | 8 |
| 2.29 | Klej żywiczny | półprodukt | 6 | 6 | 25 | 10 |
| 2.30 | Mapa archipelagu | prąd i nawigacja | 6 | 8 | 34 | 1 |
| 2.31 | Sonda gruntowa | studnia i woda | 6 | 8 | 36 | - |
| 2.32 | Motyka | narzędzie | 6 | 9 | 44 | 1 |
| 2.33 | Drewniana łopata | narzędzie | 6 | 9 | 47 | 1 |
| 2.34 | Opatrunek | wyposażenie | 6 | 9 | 47 | 5 |
| 2.35 | Kotwica kamienna | tratwa i łódź | 6 | 12 | 72 | - |
| 2.36 | Sieć rybacka | narzędzie | 6 | 15 | 153 | 1 |
| 2.37 | Żagiel palmowy | tratwa i łódź | 6 | 15 | 180 | - |
| 2.38 | Zaprawa × 2 | półprodukt | 7 | 7 | 13 | 10 |
| 2.39 | Mąka maniokowa × 2 | żywność | 7 | 8 | 18 | 8 |
| 2.40 | Izolacja × 2 | półprodukt | 7 | 11 | 30 | 10 |
| 2.41 | Pogłębienie studni | studnia i woda | 7 | 8 | 35 | - |
| 2.42 | Skrobia | żywność | 7 | 8 | 35 | 8 |
| 2.43 | Wykop płytki | studnia i woda | 7 | 8 | 35 | - |
| 2.44 | Uszczelniacz | półprodukt | 7 | 8 | 38 | 10 |
| 2.45 | Znacznik wyspy | prąd i nawigacja | 7 | 9 | 47 | 1 |
| 2.46 | Grządka | uprawa | 7 | 11 | 61 | - |
| 2.47 | Filtr wody | wyposażenie | 7 | 11 | 66 | 1 |
| 2.48 | Płótno żaglowe | półprodukt | 7 | 11 | 67 | 5 |
| 2.49 | Piec gliniany | stanowisko | 7 | 14 | 98 | - |
| 2.50 | Pasy bagażowe | prąd i nawigacja | 7 | 14 | 100 | 1 |
| 2.51 | Szkółka sadzonek | uprawa | 7 | 15 | 116 | - |
| 2.52 | Płaszcz przeciwdeszczowy | wyposażenie | 7 | 15 | 131 | 1 |
| 2.53 | Plecak pleciony | narzędzie | 7 | 15 | 147 | 1 |
| 2.54 | Apteczka | wyposażenie | 7 | 15 | 190 | 1 |
| 2.55 | Cegły × 2 | półprodukt | 8 | 7 | 14 | 10 |
| 2.56 | Naczynie gliniane | wyposażenie | 8 | 8 | 40 | 5 |
| 2.57 | Donica | uprawa | 8 | 9 | 46 | - |
| 2.58 | Podpora pnączy | uprawa | 8 | 11 | 69 | - |
| 2.59 | Zestaw naprawczy kadłuba | tratwa i łódź | 8 | 13 | 87 | - |
| 2.60 | Fundament kamienny 1×1 | dom | 8 | 13 | 89 | - |
| 2.61 | Liściasta osłona | uprawa | 8 | 13 | 89 | - |
| 2.62 | Zbiornik magazynowy | studnia i woda | 8 | 14 | 97 | - |
| 2.63 | Wiadro drewniane | narzędzie | 8 | 15 | 125 | 1 |
| 2.64 | Obudowa studni | studnia i woda | 8 | 15 | 153 | - |
| 2.65 | Żagiel płócienny | tratwa i łódź | 8 | 15 | 279 | - |
| 2.66 | Zupa warzywna × 2 | żywność | 9 | 7 | 14 | 8 |
| 2.67 | Pieczywo chlebowcowe × 2 | żywność | 9 | 7 | 15 | 8 |
| 2.68 | Krab gotowany | żywność | 9 | 5 | 18 | 8 |
| 2.69 | Taro przetworzone | żywność | 9 | 6 | 20 | 8 |
| 2.70 | Pasta z awokado × 2 | żywność | 9 | 9 | 23 | 8 |
| 2.71 | Placki skrobiowe × 3 | żywność | 9 | 12 | 26 | 8 |
| 2.72 | Potrawka z manioku × 2 | żywność | 9 | 11 | 34 | 8 |
| 2.73 | Poidło | uprawa | 9 | 10 | 54 | - |
| 2.74 | Lampa olejowa | wyposażenie | 9 | 13 | 88 | 1 |
| 2.75 | Stanowisko odparowania | stanowisko | 9 | 14 | 105 | - |
| 2.76 | Ściana ceglana | dom | 9 | 15 | 166 | - |
| 2.77 | Czerpak studzienny | studnia i woda | 9 | 15 | 182 | - |
| 2.78 | Destylator | wyposażenie | 9 | 15 | 184 | 1 |
| 2.79 | Sól | półprodukt | 10 | 4 | 10 | 20 |
| 2.80 | Ryba suszona | żywność | 11 | 6 | 21 | 8 |
| 2.81 | Skóra wyprawiona | półprodukt | 11 | 6 | 24 | 10 |
| 2.82 | Bukłak | wyposażenie | 12 | 12 | 72 | 1 |

## Etap 3 Odkrywca

Surowce:

| Surowiec | Narzędzie | Wartość | Stos |
|---|---|---|---|
| Śruby | ręce | 12 | 8 |
| Cebula | ręce | 8 | 8 |
| Kakaowiec | ręce | 8 | 8 |
| Kawa | ręce | 8 | 8 |
| Obsydian | kilof | 8 | 8 |
| Ogórek | ręce | 8 | 8 |
| Pomidor | ręce | 8 | 8 |
| Winogrona | ręce | 8 | 8 |
| Ruda miedzi | kilof metalowy | 10 | 8 |
| Ruda żelaza | kilof metalowy | 10 | 8 |
| Blacha | ręce | 12 | 5 |
| Guma | ręce | 12 | 8 |
| Przewód odzyskany | ręce | 12 | 8 |
| Rura odzyskana | ręce | 12 | 8 |
| Wąż | ręce | 12 | 8 |
| Bateria | ręce | 30 | 1 |
| Filtr | ręce | 30 | 1 |
| Kanister | ręce | 30 | 2 |
| Koło pasowe | ręce | 30 | 1 |
| Lampa odzyskana | ręce | 30 | 1 |
| Lornetka uszkodzona | ręce | 30 | 1 |
| Mapa odzyskana | ręce | 30 | 1 |
| Olej serwisowy | ręce | 30 | 1 |
| Zestaw nurkowy odzyskany | ręce | 30 | 1 |
| Łożysko | ręce | 30 | 1 |

Receptury, w kolejności odblokowywania:

| Nr | Produkt | Rodzaj | Stopień | Praca | Wartość | Stos |
|---|---|---|---|---|---|---|
| 3.1 | Kompas | narzędzie | 0 | 3 | 3 | 1 |
| 3.2 | Klucz | narzędzie | 0 | 7 | 30 | 1 |
| 3.3 | Piła ręczna | narzędzie | 0 | 7 | 30 | 1 |
| 3.4 | Szczypce | narzędzie | 0 | 7 | 30 | 1 |
| 3.5 | Rodzynki × 2 | żywność | 5 | 6 | 11 | 8 |
| 3.6 | Ściana drewniana | dom | 5 | 12 | 78 | - |
| 3.7 | Stół | baza | 5 | 13 | 83 | - |
| 3.8 | Wędzarnia | stanowisko | 5 | 13 | 92 | - |
| 3.9 | Regał | baza | 5 | 14 | 99 | - |
| 3.10 | Kompostownik | uprawa | 5 | 14 | 101 | - |
| 3.11 | Pływak z beczek 1×1 | tratwa i łódź | 5 | 15 | 117 | - |
| 3.12 | Łóżko | baza | 5 | 15 | 121 | - |
| 3.13 | Pomost 1×1 | baza | 5 | 15 | 122 | - |
| 3.14 | Dach blaszany | dom | 5 | 15 | 124 | - |
| 3.15 | Schody | dom | 5 | 15 | 128 | - |
| 3.16 | Skład materiałów | baza | 5 | 15 | 199 | - |
| 3.17 | Wieża obserwacyjna | baza | 5 | 15 | 311 | - |
| 3.18 | Kakao w proszku × 2 | żywność | 6 | 6 | 11 | 8 |
| 3.19 | Ryba wędzona | żywność | 6 | 4 | 11 | 8 |
| 3.20 | Mięso wędzone | żywność | 6 | 5 | 15 | 8 |
| 3.21 | Wał drewniany | stanowisko | 6 | 5 | 15 | - |
| 3.22 | Przewód elektryczny × 2 | półprodukt | 6 | 7 | 16 | 10 |
| 3.23 | Ostrze obsydianowe | półprodukt | 6 | 5 | 16 | 10 |
| 3.24 | Rura | półprodukt | 6 | 5 | 17 | 10 |
| 3.25 | Metal użytkowy | półprodukt | 6 | 6 | 22 | 10 |
| 3.26 | Szkło użytkowe | półprodukt | 6 | 6 | 22 | 10 |
| 3.27 | Łopata metalowa | narzędzie | 6 | 8 | 38 | 1 |
| 3.28 | Maska i płetwy | prąd i nawigacja | 6 | 10 | 52 | 1 |
| 3.29 | Skrzynka narzędziowa | narzędzie | 6 | 13 | 88 | 1 |
| 3.30 | Stół stolarski | stanowisko | 6 | 15 | 209 | - |
| 3.31 | Warsztat łodziowy | baza | 6 | 15 | 313 | - |
| 3.32 | Kompost × 2 | uprawa | 7 | 4 | 5 | - |
| 3.33 | Twarde deski × 3 | półprodukt | 7 | 6 | 7 | 20 |
| 3.34 | Śrubokręt | narzędzie | 7 | 7 | 31 | 1 |
| 3.35 | Konewka | uprawa | 7 | 10 | 51 | - |
| 3.36 | Młyn ręczny | stanowisko | 7 | 10 | 52 | - |
| 3.37 | Metalowe ostrze | półprodukt | 7 | 10 | 54 | 5 |
| 3.38 | Młotek metalowy | narzędzie | 7 | 11 | 62 | 1 |
| 3.39 | Prasa ręczna | stanowisko | 7 | 14 | 103 | - |
| 3.40 | Grządka podwyższona | uprawa | 7 | 15 | 122 | - |
| 3.41 | Wózek transportowy | narzędzie | 7 | 15 | 178 | 1 |
| 3.42 | Szklarnia modułowa | uprawa | 7 | 15 | 180 | - |
| 3.43 | Sok owocowy × 2 | żywność | 8 | 5 | 8 | 8 |
| 3.44 | Mąka kukurydziana × 2 | żywność | 8 | 5 | 8 | 8 |
| 3.45 | Sok trzcinowy × 2 | żywność | 8 | 5 | 8 | 8 |
| 3.46 | Nawóz organiczny × 2 | uprawa | 8 | 5 | 9 | - |
| 3.47 | Olej roślinny | żywność | 8 | 6 | 24 | 8 |
| 3.48 | Uszczelka × 2 | półprodukt | 8 | 11 | 30 | 10 |
| 3.49 | Nóż metalowy | narzędzie | 8 | 12 | 80 | 1 |
| 3.50 | Podest silnikowy | tratwa i łódź | 8 | 15 | 109 | - |
| 3.51 | Dach drewniany | dom | 8 | 15 | 130 | - |
| 3.52 | Skrzynia wzmocniona | baza | 8 | 15 | 150 | - |
| 3.53 | Siekiera metalowa | narzędzie | 8 | 15 | 151 | 1 |
| 3.54 | Rama kadłuba łodzi | tratwa i łódź | 8 | 15 | 153 | - |
| 3.55 | Zestaw mechanika | narzędzie | 8 | 15 | 194 | 1 |
| 3.56 | Zestaw elektryka | narzędzie | 8 | 15 | 196 | 1 |
| 3.57 | Palona kawa × 2 | żywność | 9 | 6 | 11 | 8 |
| 3.58 | Gulasz rybny × 2 | żywność | 9 | 8 | 18 | 8 |
| 3.59 | Cukier | żywność | 9 | 6 | 23 | 8 |
| 3.60 | Napój kakaowy | żywność | 9 | 7 | 26 | 8 |
| 3.61 | Słoik | żywność | 9 | 9 | 48 | 8 |
| 3.62 | Rurociąg | studnia i woda | 9 | 10 | 52 | - |
| 3.63 | Lornetka | prąd i nawigacja | 9 | 11 | 63 | 1 |
| 3.64 | Pokrywa studni | studnia i woda | 9 | 14 | 97 | - |
| 3.65 | Kołowrót | studnia i woda | 9 | 14 | 101 | - |
| 3.66 | Zbiornik paliwa | silnik | 9 | 15 | 130 | 1 |
| 3.67 | Poszycie kadłuba 1 moduł | tratwa i łódź | 9 | 15 | 150 | - |
| 3.68 | Stół mechaniczny | stanowisko | 9 | 15 | 174 | - |
| 3.69 | Stół elektryczny | stanowisko | 9 | 15 | 175 | - |
| 3.70 | Kuźnia | stanowisko | 9 | 15 | 413 | - |
| 3.71 | Złącze metalowe × 2 | półprodukt | 10 | 8 | 17 | 10 |
| 3.72 | Kompot × 2 | żywność | 10 | 10 | 26 | 8 |
| 3.73 | Dżem | żywność | 10 | 9 | 42 | 8 |
| 3.74 | Wlewka miedzi | półprodukt | 10 | 9 | 46 | 5 |
| 3.75 | Wlewka żelaza | półprodukt | 10 | 9 | 46 | 5 |
| 3.76 | Przecinak | narzędzie | 10 | 10 | 56 | 1 |
| 3.77 | Kilof metalowy | narzędzie | 10 | 11 | 65 | 1 |
| 3.78 | Lampa przenośna | prąd i nawigacja | 10 | 13 | 88 | 1 |
| 3.79 | Wiertarka ręczna | narzędzie | 10 | 14 | 96 | 1 |
| 3.80 | Zestaw serwisowy | silnik | 10 | 14 | 104 | 1 |
| 3.81 | Kotwica metalowa | tratwa i łódź | 10 | 15 | 123 | - |
| 3.82 | Wciągarka ręczna | narzędzie | 10 | 15 | 176 | 1 |
| 3.83 | Koło sterowe | tratwa i łódź | 11 | 12 | 76 | - |
| 3.84 | Drzwi drewniane | dom | 11 | 12 | 80 | - |
| 3.85 | Przetwory warzywne | żywność | 11 | 13 | 86 | 8 |
| 3.86 | Zraszacz grządki | studnia i woda | 11 | 14 | 96 | - |
| 3.87 | Kil łodzi | tratwa i łódź | 11 | 14 | 96 | - |
| 3.88 | Okno | dom | 11 | 15 | 108 | - |
| 3.89 | Miejsce cumowania | baza | 11 | 15 | 112 | - |
| 3.90 | Skrzynia drewniana | baza | 11 | 15 | 158 | - |
| 3.91 | Układ sterowania | silnik | 12 | 15 | 157 | 1 |
| 3.92 | Skrzynia wodoodporna | baza | 12 | 15 | 310 | - |
| 3.93 | Skrzynka chłodnicza | baza | 13 | 15 | 446 | - |

## Etap 4 Mechanik

Surowce:

| Surowiec | Narzędzie | Wartość | Stos |
|---|---|---|---|
| Agregat chłodniczy | zestaw mechanika | 40 | 1 |
| Akumulator | zestaw elektryka | 40 | 1 |
| Alternator uszkodzony | zestaw elektryka | 40 | 1 |
| Antena | zestaw elektryka | 40 | 1 |
| Chłodnica | zestaw mechanika | 40 | 1 |
| Elektronika | zestaw elektryka | 40 | 1 |
| Generator uszkodzony | zestaw elektryka | 40 | 1 |
| Panel PV uszkodzony | zestaw elektryka | 40 | 1 |
| Pas zużyty | zestaw mechanika | 40 | 1 |
| Pompa elektryczna odzyskana | zestaw mechanika | 40 | 1 |
| Pompa odzyskana | zestaw mechanika | 40 | 1 |
| Przekładnia uszkodzona | zestaw mechanika | 40 | 1 |
| Radio uszkodzone | zestaw elektryka | 40 | 1 |
| Regulator odzyskany | zestaw elektryka | 40 | 1 |
| Rozrusznik | zestaw mechanika | 40 | 1 |
| Silnik elektryczny | zestaw mechanika | 40 | 1 |
| Silnik uszkodzony | zestaw mechanika | 40 | 1 |
| Wał napędowy | zestaw mechanika | 40 | 1 |
| Śruba napędowa | zestaw mechanika | 40 | 1 |

Receptury, w kolejności odblokowywania:

| Nr | Produkt | Rodzaj | Stopień | Praca | Wartość | Stos |
|---|---|---|---|---|---|---|
| 4.1 | Regulator ładowania | prąd i nawigacja | 9 | 13 | 84 | 1 |
| 4.2 | Układ rozruchu | silnik | 9 | 15 | 126 | 1 |
| 4.3 | Bank akumulatorów | prąd i nawigacja | 9 | 15 | 138 | 1 |
| 4.4 | Układ chłodzenia | silnik | 9 | 15 | 140 | 1 |
| 4.5 | Rozdzielnia | prąd i nawigacja | 9 | 15 | 141 | 1 |
| 4.6 | Pompa ręczna | studnia i woda | 9 | 15 | 150 | - |
| 4.7 | Elementy silnika × 3 | silnik | 10 | 9 | 16 | 1 |
| 4.8 | Oświetlenie elektryczne | baza | 10 | 12 | 73 | - |
| 4.9 | Ładowarka | prąd i nawigacja | 10 | 14 | 97 | 1 |
| 4.10 | Alternator sprawny | prąd i nawigacja | 10 | 14 | 100 | 1 |
| 4.11 | Radio sprawne | prąd i nawigacja | 10 | 15 | 110 | 1 |
| 4.12 | Pompa elektryczna | studnia i woda | 10 | 15 | 120 | - |
| 4.13 | Przekładnia sprawna | silnik | 10 | 15 | 145 | 1 |
| 4.14 | Pas napędowy | silnik | 11 | 12 | 81 | 1 |
| 4.15 | Panel słoneczny sprawny | prąd i nawigacja | 11 | 15 | 120 | 1 |
| 4.16 | Generator | prąd i nawigacja | 11 | 15 | 133 | 1 |
| 4.17 | Silnik sprawny | silnik | 11 | 15 | 179 | 1 |
| 4.18 | Wyciągarka mechaniczna | silnik | 11 | 15 | 262 | 1 |
| 4.19 | Wieża sygnałowa | baza | 11 | 15 | 538 | - |
| 4.20 | Moduł napędu zaburtowego | silnik | 12 | 15 | 278 | 1 |
| 4.21 | Moduł napędu wbudowanego | silnik | 12 | 15 | 462 | 1 |
| 4.22 | Skrzynia ratunkowa łodzi | prąd i nawigacja | 13 | 15 | 555 | 1 |
| 4.23 | Lodówka | baza | 14 | 15 | 532 | - |

## Kauczuk (v0.129.0)

- Kauczukowiec nacina się nożem i wiesza pod nim pusty kokos. Co 5 godzin kapie porcja soku, najwyżej 4. Drzewo zostaje.
- 2 porcje soku i patyk nad ogniskiem dają kauczuk, a kauczuk wypalony w ogniu to guma. Bez siarki, bo gra ma być prosta (decyzja właściciela).
- Kauczuk idzie na rurkę do nurkowania i przewody, a guma na płetwy, kabel, silnik, rafinerię i podwodną kuszę. Smoła zostaje do uszczelniania tratwy i beczek.
