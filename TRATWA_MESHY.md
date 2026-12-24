# Części tratwy do zaprojektowania w Meshy

Na razie to tylko spis, nic z niego nie jest jeszcze zamówione. Styl, stały początek opisu i sposób przygotowania modeli są w `MODELE_MESHY.md`.

## Wspólne zasady

- Tratwa składa się z kwadratowych pól **1,6 × 1,6 m**. Jedna tratwa ma do 5 × 6 pól, a dwie połączone do 10 × 6.
- Każda część mieści się w jednym polu i jest osobnym modelem. Wystawać mogą tylko te, które muszą: wiosło, ster, śruba silnika i żagiel.
- Wierzch bali jest 0,4 m nad wodą, a wierzch desek (wzmocnienie i kadłub) 0,5 m. Wszystko, co stoi na pokładzie, ma płaski spód.
- Bale i bambusy leżą wzdłuż tratwy, od dziobu do rufy. Końce na styku pól są równe, żeby nie było szpar.
- Te same materiały wszędzie: szare i brązowe drewno wyrzucone przez morze, sznur z lian, plecione liście, pobielałe płótno i rdza na metalu.
- Dziób jest z przodu. Wiosło pasuje do burty, a ster i silnik tylko do rufy.

## 1. Pokład

| Część | Wielkość | Najwięcej trójkątów |
|---|---|---|
| Pole z bali: 4 związane bale | 1,6 × 1,6 m, grubość 0,4 m | 120 |
| To samo pole z nierównymi końcami, na dziób i rufę | jak wyżej | 130 |
| Pole z bambusa: 7 pędów | 1,6 × 1,6 m, grubość 0,3 m | 120 |
| Wzmocnienie: deski na balach | 1,6 × 1,6 m, grubość 0,1 m | 50 |
| Smołowana krawędź wzmocnienia | 1,6 × 0,3 m | 20 |
| Kadłub łodzi: dno z desek | 1,6 × 1,6 m, 0,4 m pod wodą | 80 |
| Kadłub łodzi: burta prosta | 1,6 m długości, 0,4 m nad deskami | 40 |
| Kadłub łodzi: narożnik burty | pasuje do dwóch burt | 40 |
| Kadłub łodzi: dziób | 1,6 m szerokości | 80 |

## 2. Napęd i sterowanie

| Część | Wielkość | Najwięcej trójkątów |
|---|---|---|
| Wiosło | 2,9 m długości, pióro 0,55 × 0,3 m | 50 |
| Podpórka wiosła na burcie | 0,5 m wysokości | 30 |
| Maszt z dwiema rejami i linami | 5,1 m wysokości, reje 2,3 i 2,8 m | 120 |
| Żagiel z płótna, rozwinięty | 2,5 m na dole, 2 m na górze, 2,5 m wysokości | 60 |
| Żagiel z plecionki, rozwinięty | jak płócienny, na ten sam maszt | 80 |
| Żagiel zwinięty na rei | 2,8 m długości | 50 |
| Ster: pióro w wodzie i rumpel | pióro 0,75 × 0,6 m, rumpel 1,15 m | 80 |
| Silnik na podstawie z desek | 0,95 × 0,95 m, 0,85 m wysokości | 180 |
| Wał ze śrubą | 1,2 m długości, śruba 0,6 m | 50 |

Śruba, wiosło i żagiel są osobno, bo będą się ruszać.

## 3. Kajuta

Kajuty na sąsiednich polach łączą się w jedną większą, dlatego jest składana z kawałków.

| Część | Wielkość | Najwięcej trójkątów |
|---|---|---|
| Słupek narożny | 1,8 m wysokości | 16 |
| Ściana pełna z plecionki i desek | 1,6 × 1,75 m | 60 |
| Ściana z oknem | 1,6 × 1,75 m, okno 0,6 × 0,5 m | 70 |
| Ściana z wejściem | 1,6 × 1,75 m, wejście 0,76 × 1,5 m | 70 |
| Dach ze strzechy: brzeg, narożnik, kalenica, środek | po 1,6 × 1,6 m, okap 0,2 m | po 60 |

## 4. Wyposażenie

| Część | Wielkość | Najwięcej trójkątów |
|---|---|---|
| Skrzynia przywiązana do pokładu | około 1,1 × 0,7 m | 100 |
| Wiązanie, które łączy dwie tratwy | 1,6 m długości | 40 |
| Lina holownicza z pływakami z pni | 3,2 m długości | 80 |
| Palik z linką, czyli część dopiero planowana | 0,9 m wysokości | 20 |

## 5. Propozycje, których jeszcze nie ma w grze

Tylko dla wyglądu albo jako nowe funkcje, do decyzji właściciela: kotwica z kamienia, relingi ze sznura, latarnia na maszcie, siatka na ryby na burcie, bandera.

Razem 27 pozycji, a z czterema kawałkami dachu 30 modeli. Połączona tratwa może mieć 60 pól, dlatego pokład musi być najprostszy.
