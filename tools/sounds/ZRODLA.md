# Skąd są dźwięki i muzyka

## Muzyka

Dziewięć utworów z `src/assets/music` powstało 26 grudnia 2026 w [Suno](https://suno.com) na płatnym koncie właściciela (plan Pro, który daje prawo do użytku na sprzedaż). Wszystkie są przeróbkami jednego motywu, dlatego brzmią jak jedna całość. Pliki gry robi `music.py`.

| Utwór w grze | Kiedy gra | Numer w Suno |
| --- | --- | --- |
| `theme` | menu | e2b2c54d-2bf3-4a5d-b76d-2df62fe2e0cc |
| `day` | dzień na lądzie | af219103-96a5-42ad-913b-d69ed7134895 |
| `day-2` | dzień na lądzie, „Laguna” (losowo) | 83600838-fb45-4d1e-b257-7cbd9c169cfa |
| `day-3` | dzień na lądzie, „Obóz” (losowo) | e2294649-6709-42dc-9d01-48b6ff43ad74 |
| `night` | noc na lądzie | 1e52cc9b-db63-4f19-97bc-76f64427df39 |
| `ruins` | podziemia | 11870f94-2390-4760-8ba6-d4b8943a6414 |
| `sea` | na tratwie | a3184eac-00cf-4e15-8f9d-ced4a007b30a |
| `depths` | pod wodą | 78f107a0-da3c-4940-a6a6-7585bd8e9f88 |
| `fight` | walka, rekin | 8db8ebc5-a12f-4c23-b7be-5e851542f4f1 |
| `fight-2` | walka, rekin (losowo) | 87ff638d-c9a0-4b9d-82d8-40b928749fde |
| `fight-3` | walka, rekin (losowo) | ee522427-7009-416d-807b-a0f30650856c |
| `raid` | najazd kanibali | d6efc138-ff4a-453b-b2ed-ab73b079f9d6 |
| `raid-2` | najazd kanibali (losowo) | ad3be528-855d-4fe4-aaa0-7c2245e847f4 |
| `disaster` | burza i wulkan | 7619aaf9-098a-4881-b8dc-b98618650d28 |
| `rescue` | wygrana | 3470e452-c0dc-498c-b912-b30b6ec13e7f |

## Dźwięki

Te są z Suno (plan Pro, własne konto właściciela), wybrane z playlisty „Wyspa Rozbitków: SFX do gry”:

| Dźwięk w grze | Kiedy | Numer w Suno |
| --- | --- | --- |
| `eat` | jedzenie | cdfca8ea-88ff-4eb3-9d26-7362064c4f16 |
| `warcry` | kanibale wysiedli na brzeg i widzą gracza | a739226f-4830-4821-ac2c-27a8a98daecf |

Pozostałe wolno używać w grze na sprzedaż, bez podpisu. Nagrania mają licencję [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), czyli są oddane do domeny publicznej. Reszta powstała z obliczeń (`make.py`), bez żadnych nagrań.

| Dźwięk w grze | Skąd |
| --- | --- |
| fale, sztorm, wiatr, siekiera, kilof, zamach, ostrze, tarcza, mewa, drapieżnik, wąż | `make.py`, zrobione od zera |
| szum liści, cykady, głosy ptaków | `runda6.py`, zrobione od zera |
| podniesienie rzeczy, piła, łopata, kowadło, drzwi, krokodyl (bez kłapnięcia), zombi | `runda5.py`, zrobione od zera, wybór właściciela z 27 grudnia 2026 |
| młotek, ryk jaguara | `runda4.py`, zrobione od zera (właściciel wybrał je zamiast wersji z Suno) |
| deszcz | [AMB Rain Loop 1](https://opengameart.org/content/amb-rain-loop-1), Kresiek The Furry |
| grzmot | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2), rubberduck |
| noc | [cricket sounds](https://opengameart.org/content/cricket-sounds), syncopika; sowa: freesound 398734, Anthousai |
| jaskinia | freesound 433887, jodybruchon |
| ognisko | [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop), PagDev |
| pod wodą | [Bubble Sound Effects](https://opengameart.org/content/bubble-sound-effects), BMacZero |
| dzik | freesound 233175, JarredGibb |
| kroki po piasku, trawie, kamieniu i deskach, cios pięścią, skrzynia | [Kenney](https://kenney.nl): Impact Sounds i RPG Audio |
| głaz | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx), rubberduck; [150 Combat Sound Effects](https://opengameart.org/content/150-combat-sound-effects); Kenney |
| ścięte drzewo | Kenney i szelest liści z OpenGameArt, reszta z obliczeń (`runda3.py`) |
| strzał z łuku | cięciwa z obliczeń, świst z pakietu `fastmotion-sfx`, Kenney |
| skok do wody, płytka woda | plusk z `fastmotion-sfx`, woda z OpenGameArt, reszta z obliczeń |

Nagrania pochodzą z pakietów npm `game-sound-effects@0.2.6` i `fastmotion-sfx`; oba podają CC0 dla wszystkich dźwięków. Dokładne nazwy plików są w `zrodla.json` i `zrodla3.json`, a wybór właściciela w `wybor.json`. Pliki gry składa `pack.py`.
