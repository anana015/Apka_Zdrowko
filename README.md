# Mój rok

Prywatna aplikacja PWA do zapisywania snu, nastroju, dolegliwości, leków i wyników badań. Pokazuje wykresy i możliwe zależności w danych. Nie stawia diagnoz i nie zastępuje lekarza.

**Stan: 0.25.0.** Dziennik wdzięczności, wyszukiwarka, seria aplikacji, książka z kartkami na telefonie, animowane sceny nawyków, roślinka poziomu rosnąca co poziom (6 gatunków). Audyt i porządek (tło, kontrast, dostępność, wydajność), okno „Ile dziś?” z wyborem książki, okno etapu rośliny nawyku. Osiągnięcia (odznaki) w oknie poziomu, woda jako nawyk z własną rośliną w ogrodzie, szersza i czytelniejsza półka na komputerze. Seria, tom i gatunek książek, cytaty (także ze zdjęcia strony), cytat dnia, regał wszystkich lat, statystyki czytania, porównanie kół życia, „Odpuść dziś”, „Twój rok” z zapisem kart jako PNG. Pytania „Co chcesz śledzić?” na start (działy i elementy wpisu, zapisane na koncie), samouczek z dymkami i przyciskiem „?”, podgląd roślinki poziomu, książki stoją na deskach. Historia czytania (zaczęta, przerwana, wznowiona), lista odłożonych z „Wznów czytanie”, inna roślina na każdej półce. Koło życia z 48 pytaniami, własnymi przemyśleniami, korektą ocen i małymi krokami do nawyków, zadań i celów. Okładki książek ze zdjęć i z Lubimyczytać (funkcja Supabase `ksiazka-z-linku`). Biblioteka z otwieraną książką, animowany ogród (pora dnia, pogoda, pory roku), szyfrowane kopie zapasowe w koncie. Tablica marzeń z pokazem slajdów, „Czy pomogło?” przy lekach, przypomnienie w kalendarzu, raport miesiąc po miesiącu. Półka z książkami, koło życia z quizem, układ dopasowany do telefonu i komputera. Tydzień z zadaniami i szybkim wpisem („dentysta wt 16:00”), przeglądy tygodnia i kwartału, cele zdrowotne liczone z danych, nawyki w zależnościach. Cele roczne z osią czasu, nawyki z seriami i ogrodem roślin, punkty XP i poziomy, wygląd „lawendowe szkło” z animacjami. Logowanie e-mailem i hasłem, synchronizacja z Supabase (Frankfurt, UE), działanie offline, dolegliwości z listą objawów alarmowych, leki, badania z dokumentami i odczytem wyników z PDF lub zdjęć (na urządzeniu), wykresy, zależności i raport dla lekarza. Historia zmian: [docs/CHANGELOG.md](docs/CHANGELOG.md).

Hosting: GitHub Pages z publicznego repozytorium. Migracje bazy wgrywa się ręcznie w SQL Editorze Supabase (pliki `supabase/migrations/`, po kolei).

## Uruchomienie

```bash
npm install          # zależności deweloperskie: PGlite (test RLS), TypeScript (kontrola typów)
npm run serve        # http://localhost:8080
npm test             # obliczenia, korelacje, flagi, eksport, precache, RLS, skrypty
npm run lint         # ESLint
npm run typecheck    # tsc --checkJs na plikach js/
npm run precache     # po każdej zmianie plików aplikacji (CI sprawdza aktualność)
```

Aplikacja nie ma bundlera. Musi być serwowana przez HTTP (moduły ES i Service Worker nie działają z `file://`).

Konfiguracja GitHub i Supabase krok po kroku: **[docs/konfiguracja.md](docs/konfiguracja.md)**.

```bash
npm run ustaw-supabase -- --url https://<ref>.supabase.co --klucz sb_publishable_...   # adres i klucz w konfiguracji i CSP
npx supabase config push                 # ustawienia Auth/API z supabase/config.jsonc
npx supabase db push --remote --dry-run  # podgląd migracji
```

Aby obejrzeć wykresy i zależności bez wpisywania danych: **Ustawienia → Wczytaj dane przykładowe** (90 dni danych syntetycznych).

## Struktura

```
index.html, manifest.webmanifest, sw.js, precache-manifest.js, _headers
css/style.css
js/app.js           routing, zastrzeżenie, baner flag
js/db.js            IndexedDB + kolejka outbox
js/offline.js       Service Worker, stan synchronizacji
js/wpis.js          ekran Dziś
js/dolegliwosci.js  epizody, „Zaczął się ból”
js/leki.js          leki, harmonogram, przyjęcia
js/badania.js       wyniki badań
js/odczyt.js        odczyt tekstu z PDF/zdjęć (pdf.js, Tesseract.js z js/vendor/odczyt/)
js/odczyt-parser.js rozpoznawanie wyników w tekście            ← testowane
js/historia.js      kalendarz
js/wykresy.js       wykresy SVG, zależności, raport
js/nawyki.js        nawyki, licznik wody
js/rok.js           cele roczne, kamienie milowe, oś czasu
js/poziom.js        pasek poziomu, awans
js/postepy.js       serie, postęp celów, XP i poziomy         ← testowane
js/ogrod.js         ogród: rośliny z serii nawyków
js/animacje.js      płynne paski, +XP, konfetti
js/tryb.js          włączanie modułu celów i nawyków
js/ustawienia.js    profil, eksport/import
js/obliczenia.js    czyste funkcje (daty, sen, agregacje)      ← testowane
js/korelacje.js     algorytm zależności (sekcja 10)             ← testowane
js/flagi.js         czerwone flagi (sekcja 4.7)                 ← testowane
js/eksport.js       JSON/CSV                                    ← testowane
js/demo.js          generator danych syntetycznych
fonts/              Atkinson Hyperlegible Next (OFL), lokalnie
supabase/config.jsonc ustawienia Auth i API (CLI 3.x)
supabase/migrations/  0001 tabele i RLS, 0002 Storage, 0003 obowiązkowe MFA, 0004–0005 rodzaje dolegliwości, 0006 zgoda, 0007 infekcja i temperatura, 0009 logowanie samym hasłem (znosi MFA z 0003), 0010 cele i nawyki
.github/workflows/    ci.yml (lint, typy, precache, testy)
tests/              node --test
```

## Bezpieczeństwo

- CSP bez `unsafe-inline`, brak zewnętrznych skryptów i fontów, brak analityki.
- Tekst użytkownika zawsze przez `textContent` (bez `innerHTML`).
- Dane w IndexedDB nie są szyfrowane; chroni je blokada ekranu urządzenia.
- RLS na każdej tabeli i w Storage: każdy widzi tylko swoje dane. Logowanie samym hasłem (od 0.11.0 bez kodu TOTP), więc hasło musi być długie i niepowtarzalne, a rejestracja nowych kont wyłączona.
- Blokada osadzania w ramce w `js/app.js` (GitHub Pages nie obsługuje `frame-ancestors`; plik `_headers` działa tylko na Cloudflare Pages/Netlify).
- Lista objawów alarmowych sprawdzona ze źródłami (NHS, NICE), wersja w `js/flagi.js`.
- Nigdy nie commituj eksportów danych ani kluczy (`.gitignore`, skan sekretów GitHub).
