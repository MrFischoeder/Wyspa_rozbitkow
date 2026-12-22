# Wyspa Rozbitków

Gra o przetrwaniu na bezludnej wyspie, w przeglądarce, w 3D low-poly. Wszystkie modele powstają z kodu.

**Zagraj:** https://mrfischoeder.github.io/Wyspa_rozbitkow/

Gra jest w budowie. Plan etapów: [PROMPT_WYSPA_ROZBITKOW.md](PROMPT_WYSPA_ROZBITKOW.md).

Dopiski do adresu: `?debug` pokazuje liczbę klatek i trójkątów, `?odkryta` od razu całą wyspę, a `?seed=42` inny kształt wyspy. Można je łączyć, np. `?odkryta&debug`.

## Praca nad kodem

Potrzebny Node.js 22.12 lub nowszy.

```
npm install
npm run dev
npm test
npm run build
```

Każda zmiana na gałęzi `main` po przejściu testów publikuje się sama.
