# STALZONE Loot Tracker + Build Lab

Statyczny, nieoficjalny projekt społecznościowy dla STALZONE. Nie jest powiązany z EXBO.

## Opublikowana strona

- Loot Tracker: https://malycf.github.io/stalzone-loot-tracker/
- Build Lab: https://malycf.github.io/stalzone-loot-tracker/build-calculator.html

GitHub Pages publikuje zawartość gałęzi `main`. Wdrożenie uruchamia się automatycznie po zmianach na `main`.

## Build Lab

Kalkulator wyposażenia znajduje się na osobnej stronie `build-calculator.html` i korzysta z oddzielnych plików:

- `build-calculator.css` — wygląd i układ.
- `build-calculator.js` — interfejs, katalog i zapis buildów.
- `build-calculator-core.js` — czyste funkcje obliczeniowe.
- `build-calculator-core.test.cjs` — testy logiki obliczeń.
- `build-calculator-browser.test.cjs` — testy przeglądarkowe Chromium.

Katalog przedmiotów jest pobierany z oficjalnej bazy EXBO: https://github.com/EXBO-Studio/stalzone-database

Build Lab uses a Polish interface with English in-game item names and a visual item catalogue with image cards for armor, backpacks/containers, artifacts and buffs (food, drinks and medicine). It loads official item icons from the EXBO database, supports artifact quality and upgrade levels, applies container properties and preserves source value ranges. Inventory and saved builds are stored locally in the user's browser.

### Ważne założenia

- Efekty zużywalne są pokazywane osobno; nie zakładamy niepotwierdzonego kumulowania bonusów.
- Zakresy z bazy pozostają zakresami — kalkulator nie losuje ani nie zgaduje wartości.
- Pięć rodzajów skażeń jest liczone oddzielnie od pozostałych statystyk.
- Buildy i ekwipunek nie są synchronizowane między urządzeniami, ponieważ zapis działa przez `localStorage`.

## Testy lokalne

Wymagany Node.js 22 lub nowszy:

```bash
node --test build-calculator-core.test.cjs
```

Testy przeglądarkowe wymagają Playwright i Chromium:

```bash
npm install --no-save playwright@1.57.0
npx playwright install --with-deps chromium
python3 -m http.server 4173 > /tmp/build-lab-server.log 2>&1 &
node build-calculator-browser.test.cjs
```

GitHub Actions uruchamia testy silnika i testy Chromium dla Pull Requestów oraz zmian na `main`. Dla publikacji na `main` test przeglądarkowy sprawdza również publiczny adres GitHub Pages.

## Loot Tracker

Główna tablica okazji pozostaje w `index.html`. Dane wpisów są utrzymywane w pliku strony; publikacja statyczna nie oznacza automatycznego monitorowania źródeł ani importu raportów.
