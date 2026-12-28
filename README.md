# STALZONE Loot Tracker

Startowa, statyczna wersja strony. Nie jest oficjalnym projektem EXBO.

## Publikacja przez GitHub Pages (bez Netlify)

1. Zaloguj się na GitHub.
2. Utwórz repozytorium o nazwie `stalzone-loot-tracker`.
3. Ustaw je jako **Public** i utwórz repozytorium.
4. W repozytorium wybierz **Add file → Upload files**.
5. Rozpakuj ZIP i przeciągnij `index.html` do okna GitHuba. Dodaj plik `README.md` opcjonalnie.
6. Kliknij **Commit changes**.
7. Wejdź w **Settings → Pages**.
8. W sekcji **Build and deployment** ustaw:
   - Source: **Deploy from a branch**
   - Branch: **main**
   - Folder: **/(root)**
   Następnie kliknij **Save**.
9. Po chwili strona będzie dostępna pod:
   `https://TWÓJ_LOGIN.github.io/stalzone-loot-tracker/`

## Aktualizowanie wpisów

W tej wersji dane są przykładowe i znajdują się w tablicy `opportunities` w dolnej części pliku `index.html`. Edytuj wpis demonstracyjny i dodawaj kolejne obiekty w tym samym formacie:
- `title` — tytuł okazji
- `type` — Kod / Giveaway / Twitch Drops / Konkurs / Promocja / Twórca
- `status` — Potwierdzone / Niepewne / Wygasłe
- `reward` — nagroda
- `requirements` — wymagania
- `deadline` — termin
- `code` — kod (jeśli dotyczy)
- `source` — bezpośredni link do źródła

## Ważne

GitHub Pages publikuje statyczną stronę. Samo opublikowanie jej nie podłącza automatycznie do raportów z monitoringu. Automatyczny import i publikowanie raportów to kolejny etap konfiguracji.
