# Changelog

## 0.27.0 (2026-12-29) — O Tobie, masa ciała, Co nowego, nowe Ustawienia
**Najpierw migracja** `supabase/migrations/0021_masa_ciala.sql` (SQL Editor → wklej całość → Run; wynik kontrolny `tabela = 1`, `bez_rls = 0`), potem wgraj pliki. Funkcji Supabase nie trzeba zmieniać.

### Dodano
- **O Tobie** (po pytaniach na start, raz po aktualizacji, w Ustawieniach → Profil i O Tobie): płeć, rok urodzenia, wzrost, waga i cele. Każde pole można pominąć. Dane w ustawieniach konta (profiles.preferences), waga w nowej tabeli `weight_entries`.
- **Zalecenia** ze źródłami: sen dla wieku wg National Sleep Foundation (Hirshkowitz i in., Sleep Health 2015; 14–17 lat 8–10 h, 18–64 lata 7–9 h, 65+ 7–8 h) — także jako podpowiedź przy wpisie snu; picie wg EFSA 2010 (ok. 1,6 l napojów dla kobiet, 2 l dla mężczyzn) — także jako domyślny cel nawyku „Woda”.
- **Masa ciała** (Wykresy): szybki wpis (jeden pomiar na dzień), wykres zmian, lista pomiarów z „Cofnij”. Nowy element „Masa ciała” w „Co śledzę”. **BMI** tylko w Ustawieniach, bez ocen.
- **Nawyki na start**: po wyborze celów propozycje pasujących gotowych nawyków (zaznaczone 3, dodawane jednym przyciskiem).
- **Formy zależne od płci**: teksty przepisane neutralnie, a tam, gdzie się nie da, forma wg płci. Mężczyźni nie widzą znacznika „okres”, objawów alarmowych dotyczących pochwy i ciąży ani opisu bolesnych miesiączek; kobiety — objawu bólu jądra. Bez podanej płci widać wszystko.
- **Co nowego**: po aktualizacji okienko z nowościami od wersji używanej ostatnio na tym urządzeniu (pełna lista w Ustawieniach → Pomoc i samouczek).
- **Ustawienia jak w telefonie**: grupy (Ty, Aplikacja, Zdrowie, Dane i bezpieczeństwo, Pomoc i informacje), wiersze z ikoną i podsumowaniem, podstrony z „‹ Ustawienia”.

### Zmieniono
- Porządki w stylach: usunięte martwe reguły i 12 deklaracji nadpisywanych przez późniejszą regułę tego samego selektora; spis bloków na początku pliku. Zrzuty 9 ekranów (telefon i komputer) przed i po porównane piksel po pikselu — bez zmian w wyglądzie.

## 0.26.0 (2026-12-29) — Cofnij, Rok w pikselach, Twój tydzień, pory roku, gotowe nawyki
Bez migracji i bez zmian w funkcji Supabase. Wystarczy wgrać pliki.

### Dodano
- **„Cofnij” po usunięciu:** przez kilka sekund po usunięciu książki, cytatu, nawyku (razem z historią), celu, projektu, zadania, leku, przyjęcia, dolegliwości, wyniku badania albo elementu tablicy widać przycisk „Cofnij”. Zdjęcia w chmurze (okładka, tablica) kasują się dopiero po upływie tego czasu.
- **Rok w pikselach** (ekran Rok): każdy dzień jako kratka w kolorze nastroju, energii, snu albo wykonania nawyków; dotknięcie pokazuje wartość i otwiera dzień. Paleta sprawdzona pod kątem rozróżnialności przy zaburzeniach widzenia barw, osobna dla trybu ciemnego.
- **Twój tydzień:** podsumowanie tygodnia w kartach (nawyki, zadania, książki, wdzięczność, zdrowie tylko dla Ciebie, XP), z zapisem kart jako obrazek. Na Dziś w niedzielę i poniedziałek (można ukryć), w Tygodniu dla każdego tygodnia.
- **Wygląd pory roku:** delikatny odcień tła i drobinki (zimą śnieg, wiosną płatki, latem iskierki, jesienią liście). Wyłączane w Ustawieniach → Wygląd; bez ruchu przy systemowym „ogranicz ruch”.
- **16 nowych scen nawyków** (razem 31): bieganie, pływanie, taniec, spacer z psem, wczesne wstawanie, planowanie dnia, bez słodyczy, bez alkoholu, bez papierosów, pielęgnacja skóry, zęby, kontakt z bliskimi, świeże powietrze, oszczędzanie, podcast, robótki ręczne.
- **Gotowe nawyki z animacją:** w zakładce Nawyki rozwijana lista 32 nawyków w grupach (z podglądem animacji) oraz przycisk w oknie „Nowy nawyk”. Wybór wypełnia formularz; nawyki, które już masz, mają ✓.
- **Kartki w książce na komputerze:** gdy prawa strona się nie mieści (np. po rozwinięciu opisu albo cytatów), zamiast przewijania pojawiają się kartki do przewracania (strzałki, brzeg, klawiatura). Długi opis przechodzi na kolejne kartki, także na telefonie.
- **Dziennik wdzięczności:** 141 pytań pomocniczych (było 24), nowe bez formy żeńskiej i męskiej; każde pojawi się raz, zanim któreś się powtórzy.

## 0.25.0 (2026-12-29) — wdzięczność, wyszukiwarka, seria, kartki, animacje, roślinka
**Najpierw migracja** `supabase/migrations/0020_dziennik_wdziecznosci.sql` (SQL Editor → wklej całość → Run; wynik kontrolny `tabela = 1`, `bez_rls = 0`), potem wgraj pliki. Funkcji Supabase nie trzeba zmieniać.

### Dodano
- **Dziennik wdzięczności** (nowy dział w „Co śledzę”, domyślnie włączony): na ekranie Dziś 3 pola „Jestem wdzięczna za…”, zapis sam. Pytanie pomocnicze na dni bez weny (24 pytania, „↻ Inne pytanie”). Wcześniejsze dni w rozwijanej liście. +5 XP za dzień z wpisem. Karta w „Twoim roku”, odznaki 1/7/30/100/365 dni.
- **Wyszukiwarka** (lupa u góry): książki (także notatki i opisy), cytaty, Dziennik wdzięczności, notatki dnia, nawyki, cele i kamienie milowe, zadania, tablica marzeń, leki. Bez względu na wielkość liter i polskie znaki; kliknięcie przenosi na miejsce (książkę, cytat, cel i nawyk otwiera).
- **Seria w aplikacji:** pod datą na Dziś „🔥 N dni z rzędu w aplikacji” (dzień liczy się po jakiejkolwiek aktywności: nawyk, wpis dnia, zadanie, wdzięczność, cytat), z rekordem. Odznaki 7/30/100/365 dni.
- **Książka z kartkami na telefonie:** otwarta książka ma 4 kartki (Książka · Co zostało w Tobie · Cytaty · Opis), każda mieści się na ekranie; kolejna to przewrócenie kartki. Przewracanie: dotknięcie brzegu, przesunięcie palcem w bok albo strzałki na dole (z numerem strony).
- **Animowane sceny nawyków** (jak szklanka przy wodzie): czytanie (kartka się przewraca), sen (księżyc wschodzi, gwiazdy), spacer (ślady stóp), trening (hantla), warzywa i owoce (miska się napełnia), witaminy (tabletka wpada do kubka), medytacja (lotos rozkwita), bez telefonu (ekran gaśnie), dziennik (długopis pisze), joga, rower (koła się kręcą), nauka i języki (żarówka się zapala), sprzątanie (miotła i błyski), rysowanie i muzyka (paleta), podlewanie kwiatów. Scena pokazuje też postęp dnia.
- **Roślinka poziomu rośnie z każdym poziomem** (pełny rozkwit na poziomie 30) i można ją wybrać: słonecznik, róża, jabłoń, kaktus, monstera, lawenda. Wybór na starcie (także po aktualizacji), zmiana w oknie poziomu („Zmień roślinkę”); zapisuje się na koncie. Ścieżka wzrostu pokazuje poziomy obok obecnego.

### Naprawiono
- Nawyk „Spacer” był rozpoznawany jako sen (animacja).

## 0.24.0 (2026-12-29) — audyt i porządek
Bez migracji i bez zmian w funkcji Supabase. Wystarczy wgrać pliki.

### Naprawiono (audyt)
- **Tło aplikacji się nie wyświetlało:** skrót `background` miał kolor przed trzema gradientami, więc przeglądarka odrzucała całą deklarację. Teraz widać lawendowe tło z gradientami (w ciemnym motywie fioletowe zamiast czarnego).
- **Kontrast (WCAG AA 4,5:1):** ciemniejsze kolory tekstu na kafelkach nawyków w jasnym motywie (lawenda, mięta, brzoskwinia, niebo, piasek); jaśniejszy tekst pomocniczy na kafelkach w ciemnym motywie; czytelne „Odpuść dziś”.
- **Dostępność:** oś czasu w Roku da się przewijać klawiaturą; grzbiety książek bez niepoprawnej roli `listitem`; rośliny w ogrodzie są przyciskami (dotyk, Enter, spacja) zamiast ukrytej grafiki.
- **Wydajność:** odznaki liczone najwyżej raz na 5 s i w wolnej chwili przeglądarki (przy 3 latach danych liczenie zajmowało ok. 0,3 s przy każdym odświeżeniu ekranu).
- „Wszystko zrobione” uwzględnia wodę.
- Usunięty martwy kod: 27 nieużywanych reguł CSS (stare ozdoby półki, pionowy autor), nieużywana funkcja dawnego przełącznika planu.

### Dodano
- **„Ile dziś?” dla nawyków z dużym celem** (powyżej 5, np. 20 stron): dotknięcie kafelka otwiera okno z liczbą i szybkimi przyciskami (+5, +10, +20, do celu). Przy nawyku czytania wybierasz czytaną książkę: strony dopisują się i do książki, i do nawyku. Można też wyzerować dzisiejszy wynik.
- **Roślina nawyku do dotknięcia:** w ogrodzie (Dziś i Nawyki) dotknięcie rośliny pokazuje etap, serię, ile dni brakuje do następnego etapu i całą ścieżkę wzrostu.

## 0.23.0 (2026-12-29) — osiągnięcia, woda w ogrodzie, półka na komputerze
Bez migracji i bez zmian w funkcji Supabase. Wystarczy wgrać pliki.

### Dodano
- **Osiągnięcia:** w oknie poziomu (dotknięcie poziomu) druga zakładka z odznakami, liczonymi z Twoich danych: passa (3, 7, 10, 21, 30, 50, 100, 365 dni z rzędu), utrzymany nawyk (jeden nawyk wykonany 30, 66, 100, 250, 365 razy), odhaczenia, XP (100–10 000), książki i cel czytelniczy, wpisy dnia, cele i kamienie milowe, zadania, koło życia, tablica marzeń. Niezdobyte pokazują postęp (np. 28 / 50). Odznaki nie dają XP. Grupy wyłączonych działów są ukryte.
- **Gratulacje** przy nowej odznace (komunikat i konfetti).
- **Woda jako nawyk:** liczy się do „X z Y” na ekranie Dziś i ma w ogrodzie własną roślinę: staw z lilią wodną (kałuża → liście na wodzie → pąk → kwiat lotosu → kwitnący staw). Duża szklanka zostaje.

### Zmieniono
- **Półka na komputerze (od 1024 px):** na pełną szerokość, grzbiety o 1/4 większe, większe tytuły. „Czytam teraz” i „Chcę przeczytać” obok siebie pod półką.
- **Autor na grzbiecie zawsze poziomo:** czcionka zmniejsza się do długości nazwiska; jeśli musiałaby być mniejsza niż 6 px, autora na grzbiecie nie ma (jest w opisie książki po dotknięciu).

## 0.22.0 (2026-12-29) — książki, koło życia, nawyki, „Twój rok”
**Kolejność wgrywania:**
1. Migracja `supabase/migrations/0019_ksiazki_cytaty_odpuszczenie.sql` (SQL Editor → wklej całość → Run; wynik kontrolny: `kolumny_ksiazek = 3`, `tabela_cytatow = 1`, `bez_rls = 0`, `odpuszczenie = 1`).
2. Funkcja `ksiazka-z-linku`: Edge Functions → `ksiazka-z-linku` → Code → zastąp całość zawartością `supabase/functions/ksiazka-z-linku/index.ts` → Deploy. **Ta sama funkcja, nie nowa** (adres musi zostać `/functions/v1/ksiazka-z-linku`; „Verify JWT” zostaje wyłączone).
3. Pliki aplikacji.

### Dodano
- **Seria, tom i gatunek książki:** pola w oknie książki (z podpowiedziami serii i gatunków), odczyt z Lubimyczytać („Cykl: … (tom N)”, „Kategoria: …”). W otwartej książce widać serię i gatunek.
- **Kolejny tom:** po skończeniu tomu serii podpowiedź następnego: „Zaczynam”, jeśli jest w bibliotece, albo dodanie „Seria, tom N” do „Chcę przeczytać”.
- **Cytaty z książek:** w otwartej książce lista cytatów i „+ Cytat”: tekst, strona, mój komentarz; „📷 Odczytaj ze zdjęcia strony” rozpoznaje tekst na telefonie (zdjęcie nigdzie nie trafia), przed zapisem można go poprawić.
- **Cytat dnia** na ekranie Dziś (jeden z zapisanych cytatów, ten sam przez cały dzień).
- **Regał wszystkich lat:** przycisk pod półką; półka na każdy rok, podpisana rokiem i liczbą książek.
- **Statystyki czytania:** strony i książki w miesiącach (wykres), średni czas na książkę (bez przerw), tempo w stronach dziennie, ulubiony autor, gatunek i forma, najdłuższa, najszybciej przeczytana, najwyżej oceniona.
- **Koło życia:** „Porównaj z:” — domyślnie poprzednie koło, można wybrać dowolne starsze albo wyłączyć porównanie. Na początku kwartału karta na ekranie Dziś („Wypełnij” / „Później” do następnego kwartału).
- **Nawyki z „Na czym się skupić”** otwierają pełne okno nawyku: codziennie, X razy w tygodniu albo wybrane dni.
- **„Odpuść dziś”** pod nawykiem (raz w tygodniu na nawyk, dla dziennych i w wybrane dni): seria nie przepada, dzień się nie liczy, XP brak. Można cofnąć.
- **„Twój rok”:** podsumowanie w kartach (książki, cytat roku, nawyki i ogród, cele i zadania, koło życia, XP i poziom z roślinką, zdrowie w skrócie). Dostępne od 1 grudnia na Dziś i w Roku, za poprzednie lata zawsze. Każdą kartę oprócz zdrowia można zapisać jako obrazek PNG (na telefonie przez udostępnianie).
- Samouczek: kroki dla nowych funkcji.

## 0.21.0 (2026-12-29) — co śledzę, samouczek, roślinka poziomu
**Najpierw migracja** `supabase/migrations/0018_co_sledze.sql` (SQL Editor → wklej całość → Run; wynik kontrolny `kolumna_preferences = 1`), potem wgraj pliki. Funkcji Supabase nie trzeba zmieniać.

### Dodano
- **Pytania na start „Co chcesz śledzić?”:** działy (Zdrowie, Nawyki i ogród, Tydzień i zadania, Cele roczne, Książki, Koło życia, Tablica marzeń) i elementy zdrowia (sen, samopoczucie, leki, dolegliwości, badania, znaczniki i notatka). Wyłączone części znikają z dolnego menu, zakładek i ekranu Dziś; dane zostają. Wybór zapisuje się na koncie (ten sam na telefonie i komputerze), zmienia się w **Ustawienia → Co śledzę**. Osoby korzystające już z aplikacji zobaczą pytania raz, z zaznaczonym obecnym stanem. Zastępuje dawny przełącznik „Cele, nawyki i punkty XP”.
- **Samouczek z dymkami:** podświetla kolejne miejsca, sam przechodzi między ekranami i pokazuje tylko włączone części. Uruchamia się po pytaniach na start (można pominąć), a ponownie z Ustawień.
- **Przycisk „?” u góry każdego ekranu:** samouczek ekranu, na którym jesteś.
- **Roślinka poziomu:** dotknięcie poziomu (odznaki albo nazwy) na Dziś, w Nawykach albo w Roku otwiera Twoją roślinkę, XP do następnego poziomu i ścieżkę wzrostu (osiągnięte etapy w kolorze, następne jako zarysy). Roślinka ma teraz 6 wyraźnie różnych etapów, także w scenie awansu.

### Naprawiono
- **„Latające” książki i rośliny:** każdy rząd ma dokładnie wysokość półki, więc wszystko stoi na desce, także przy jednej książce. Pusta półka (rok bez książek) pokazuje roślinkę stojącą na desce.
- Wejście na adres wyłączonego ekranu przenosi na Dziś.

## 0.20.0 (2026-12-29) — odłożone książki i historia czytania
**Najpierw migracja** `supabase/migrations/0017_ksiazki_historia.sql` (SQL Editor → wklej całość → Run; wynik kontrolny `kolumna_history = 1`), potem wgraj pliki. Funkcji Supabase nie trzeba zmieniać.

### Dodano
- **Historia czytania:** każda książka zapamiętuje, kiedy była zaczęta, przerwana, wznowiona i skończona. Książkę można odkładać i wznawiać wiele razy. Starsze książki dostają historię z dotychczasowych dat.
- **„⏸ Odłóż”** w otwartej książce (przy czytanej) i **„▶ Wznów czytanie”** (przy odłożonej). Dopisanie stron do odłożonej książki też ją wznawia.
- **Lista „Odłożone”** jak „Chcę przeczytać”, ale zwinięta: okładka, autor, strona, na której przerwałaś, historia dat i przycisk „Wznów czytanie”. W otwartej książce rozwijana „Historia czytania”.
- **Rośliny na kolejnych półkach:** na każdej półce z co najmniej 3 książkami stoi inna roślina (zielona roślinka, kaktus, lawenda, pnącze, storczyk, sukulent na stosiku książek). Rozstawiają się na nowo po obróceniu telefonu albo zmianie szerokości okna.

### Zmieniono
- **Strzałka przy „Opis książki”** (i przy historii czytania) pokazuje, że trzeba rozwinąć; obraca się po otwarciu.

## 0.19.3 (2026-12-29) — Lubimyczytać: błąd „non-2xx status code”
Bez migracji. **Najpierw zaktualizuj funkcję w Supabase**, potem wgraj pliki:
1. Panel Supabase → **Edge Functions** → `ksiazka-z-linku` → zakładka **Code** → zastąp całość zawartością `supabase/functions/ksiazka-z-linku/index.ts` → **Deploy**.
2. W tej samej funkcji: zakładka **Details** (Settings) → **wyłącz „Verify JWT”** (Enforce JWT verification) → zapisz.

Funkcja sama sprawdza teraz sesję zalogowanej osoby, więc bez „Verify JWT” nadal nikt niezalogowany nic nie pobierze. Przełącznik „Verify JWT” odrzuca poprawne sesje w projektach na nowych kluczach podpisu JWT (401 „Invalid JWT”).

### Naprawiono
- **„Edge Function returned a non-2xx status code”:** aplikacja pokazuje teraz konkretną przyczynę z kodem (401 — odrzucona sesja, 404 — funkcja niewdrożona, 5xx — błąd funkcji) i co zrobić.
- **Funkcja `ksiazka-z-linku`** sprawdza logowanie sama (przez serwer logowania Supabase), działa ze starymi i nowymi kluczami.

## 0.19.2 (2026-12-29) — koło życia: przemyślenia, korekta i małe kroki
Bez migracji i bez zmian w funkcji Supabase. Wystarczy wgrać pliki.

### Naprawiono
- **Usuwanie książki:** w otwartej książce jest przycisk „🗑 Usuń” (dwa dotknięcia). Wcześniej usuwanie było tylko na samym dole długiego okna edycji.
- **Kwiatek na półce na iPhonie:** roślinka jest teraz obrazkiem w CSS. Safari na iOS nie pokazywało wcześniejszej wersji rysowanej w SVG.

### Dodano
- **Dłuższy quiz koła życia:** 5 stwierdzeń w każdym obszarze (razem 48 pytań, ok. 6 minut).
- **Własne przemyślenia** przy każdym obszarze (pole opcjonalne).
- **Podsumowanie przed zapisem:** koło na żywo i suwak przy każdym obszarze. Jeśli wynik testu wydaje się za wysoki albo za niski, możesz go poprawić (co 0,5). Zapisują się oba wyniki, a przy poprawionym widać „(test: X)”.
- **„Popraw oceny i przemyślenia”** przy zapisanym kole, także przy szybkiej ocenie.
- **„Na czym się skupić” rozbudowane:** 3 obszary zamiast 2, Twoja notatka przy obszarze, po 9 małych kroków na obszar (pokazywane po 3, „↻ Inne propozycje”). Każdy krok jednym dotknięciem staje się nawykiem, zadaniem na dziś w Tygodniu albo celem.

## 0.19.1 (2026-12-29) — Lubimyczytać: poprawki
Bez migracji. **Wklej ponownie kod funkcji** `ksiazka-z-linku` (panel Supabase → Edge Functions → `ksiazka-z-linku` → zakładka Code → zastąp całość zawartością `supabase/functions/ksiazka-z-linku/index.ts` → Deploy), potem wgraj pliki.

### Naprawiono
- **Pobieranie danych z Lubimyczytać:** funkcja odczytuje stronę bez bloku JSON-LD (tytuł i autor z „Tytuł | Autor”, autor z linku /autor/…, „Liczba stron”, pełny opis z akapitów pod „Szczegóły”, okładka). Wysyła nagłówki jak zwykła przeglądarka. Gdy Lubimyczytać odrzuci zapytanie albo brakuje opisu, dane bierze z Google Books i mówi o tym.
- **Komunikat o błędzie** przy pobieraniu jest tuż pod polem linku (wcześniej na dole długiego okna, niewidoczny). Błąd zapisu jest na górze okna.
- **Nazwisko autora na grzbiecie** nie jest ucinane: czcionka dopasowuje się do szerokości, a przy wąskim grzbiecie nazwisko biegnie pionowo, jak tytuł.

### Dodano
- **Link do Lubimyczytać w otwartej książce** (dla książek, które już są na półce): „+ Link do Lubimyczytać” → wklej → Pobierz. Dodaje link i opis, a autora, liczbę stron i okładkę tylko wtedy, gdy ich brakuje.

## 0.19.0 (2026-12-29) — Półka: okładki, Lubimyczytać, czytelne grzbiety, „Chcę przeczytać”
**Najpierw:** uruchom `supabase/migrations/0016_ksiazki_okladki.sql` w SQL Editor (wynik: `nowe_kolumny = 3`).

**Funkcja „ksiazka-z-linku” (do pobierania danych z Lubimyczytać), jednorazowo:**
1. Panel Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nazwa funkcji: `ksiazka-z-linku` (dokładnie tak).
3. Usuń przykładowy kod i wklej całą zawartość pliku `supabase/functions/ksiazka-z-linku/index.ts`.
4. Kliknij **Deploy**. Weryfikację JWT zostaw włączoną (domyślnie): funkcję może wywołać tylko zalogowana osoba z aplikacji.
Bez funkcji wszystko inne działa; przycisk „Pobierz dane” pokaże komunikat, że funkcja nie jest wdrożona.

### Naprawiono
- **Dodawanie do „Chcę przeczytać”:** w oknie książki na samej górze jest wybór Chcę przeczytać / Czytam / Przeczytana / Odłożona (domyślnie „Chcę przeczytać”), a w sekcjach „Czytam teraz” i „Chcę przeczytać” są osobne przyciski „+ Dodaj”.
- **Długie tytuły na grzbietach** są czytelne: czcionka dopasowuje się do długości tytułu, a na grubszych grzbietach tytuł przechodzi do dwóch linii (łamany tylko między słowami). Grzbiety długich tytułów są nieco wyższe i grubsze.
- Roślinka na półce narysowana od nowa (doniczka z rantem, liście z jednego miejsca).
- Zduplikowany identyfikator nagłówka „Twoja półka” (etykieta „Tytuł” w oknie książki wskazywała nagłówek).

### Dodano
- **Zdjęcie okładki** (z telefonu albo pobrane z Lubimyczytać): na półce frontem, w „Czytam teraz”, w otwartej książce. Kolor grzbietu dobiera się z okładki. Zdjęcie jest zmniejszane i bez danych EXIF, trafia do prywatnego bucketu `tablica`.
- **Link do Lubimyczytać + „Pobierz dane”:** uzupełnia tytuł, autora, liczbę stron, opis i okładkę. Opis widać w otwartej książce („Opis książki”), link otwiera stronę książki.

## 0.18.0 (2026-12-29) — Nowa półka, więcej animacji, szyfrowane kopie
**Najpierw migracja:** `supabase/migrations/0015_storage_kopie.sql` (wynik: `bucket = 1`, `polityki = 3`), potem pliki.

### Naprawiono
- **Wczytanie kopii przywraca stan naprawdę:** dane, których nie ma w kopii, są usuwane także z serwera (wcześniej wracały przy synchronizacji). Przed wczytaniem aplikacja zgrywa się z serwerem; wpis dzienny z tej samej daty przejmuje istniejący identyfikator, więc nic nie znika przypadkiem. Dotyczy tylko rodzajów danych zawartych w kopii.

### Dodano
- **Szyfrowane kopie zapasowe w koncie** (Ustawienia → Twoje dane): raz w tygodniu po synchronizacji, szyfrowane na urządzeniu (AES-256-GCM, klucz z hasła kopii przez PBKDF2-SHA256, 600 000 iteracji), w prywatnym buckecie `kopie`; 8 ostatnich; każda kopia od razu pobierana i odszyfrowywana na próbę. Hasło podajesz raz, urządzenie pamięta nieodczytywalny klucz. Przywracanie z listy kopii; na nowym urządzeniu wystarczy podać to samo hasło. „Usuń moje dane z serwera” usuwa też kopie.
- **Nowa półka:** biblioteka z drewnianymi deskami, grzbiety ze złoceniami i nazwiskiem autora, część ulubionych książek okładką do przodu, pochylona książka z podpórką, roślinki, kaktus i świeczka; czytana książka ma wstążkę-zakładkę.
- **Otwieranie książki:** grzbiet wysuwa się z półki, książka obraca się okładką i leci na środek, okładka otwiera się jak w prawdziwej książce. Rozkładówka: okładka, % przeczytane i „Co zostało w Tobie?” po lewej; suwak stron, **+5 / +10 / +25** z przewracaniem kartek, tempo („Przy 20 dziennie skończysz 12 stycznia”) i „Skończona!” po prawej. Zamknięcie odstawia książkę na miejsce. Na telefonie strony są jedna pod drugą.
- **Nawyki:** ikona ożywa zależnie od rodzaju (krok, rozciąganie, oddech, kartkowanie, „zzz”, chlupnięcie wody); **płomień serii** rośnie z serią i wybucha iskrami przy 7, 14, 21, 30, 50, 66, 100, 200 i 365 dniach; **wszystko na dziś zrobione**: kafelki przechodzą falą, ogród rozkwita, konfetti; **cofnięcie** wymazuje ptaszek, a roślina lekko opada; nawyk czytania pokazuje kartkującą się książeczkę.
- **Ogród:** **konewka** podlewa roślinę po odhaczeniu nawyku i roślina podrasta; **pora dnia** (świt, dzień, zachód, noc z gwiazdami i księżycem); **pogoda** (deszcz, śnieg zimą, motyle, świetliki latem nocą); **pory roku** (wiosenne kwiatki, letnia zieleń, jesienne liście, zimowy śnieg).
- **Rok:** **ścieżka kamieni milowych** z flagą, która wbija się przy zaliczeniu; **scena awansu poziomu** na pełnym ekranie (roślina wyrasta, numer poziomu się obraca); **tablica korkowa** z pinezkami, przypinaniem, lekkim kołysaniem i zmianą kolejności przez przytrzymanie i przeciągnięcie.
- Przy „ogranicz ruch” w systemie animacje są wyłączone.

## 0.17.0 (2026-12-29) — Tablica marzeń i poprawki z audytu (priorytety 1–3)
**Najpierw migracje, po kolei:** `supabase/migrations/0013_tablica_i_audyt.sql` (wynik: `tablica = 1`, `bez_rls = 0`, `nowe_kolumny = 2`), potem `0014_storage_tablica.sql` (wynik: `bucket = 1`, `polityki = 3`). Dopiero potem wgraj pliki.

### Naprawiono (ważne)
- **Kopia JSON zawierała tylko dane zdrowotne** (bez celów, nawyków, zadań, książek, przeglądów), a jej wczytanie **kasowało** te dane na urządzeniu. Teraz kopia obejmuje wszystkie tabele, a wczytanie starszej kopii zostawia tabele, których w niej nie ma.

### Dodano
- **Tablica marzeń** (Rok → Tablica): zdjęcia (polaroidy z taśmą), cytaty i „słowo na rok” na kolorowych tłach, przypinanie do obszaru i celu (podgląd pokazuje postęp celu), filtr obszarów, **pokaz slajdów** na pełnym ekranie (przenikanie, powolne przybliżenie zdjęć, strzałki, Esc). Zdjęcia są zmniejszane na urządzeniu do 1600 px i zapisywane jako JPEG **bez danych EXIF** (np. lokalizacji), w prywatnym miejscu na koncie; kopia trzymana na urządzeniu działa offline. **Inspiracja dnia** na ekranie Dziś.
- **„Czy pomogło?”** przy lekach doraźnych: pytanie na ekranie Dziś 2–24 h po przyjęciu (Tak / Częściowo / Nie), ocena też w rejestrze; zestawienie **„Czy pomaga? Twoje oceny”** na ekranie Leki i w raporcie.
- **Przypomnienie wieczorne** jako wydarzenie kalendarza (.ics, codziennie, z alarmem): Ustawienia → Przypomnienia.
- **Dni z lekiem doraźnym** (zamiast samej liczby dawek), tabela **miesiąc po miesiącu** (6 miesięcy) na ekranie Wykresy, informacja, gdy 3 ostatnie pełne miesiące mają ≥ 10 dni z lekiem.
- **Raport dla lekarza:** szybki wybór 1 / 3 / 6 miesięcy, tabela miesiąc po miesiącu, ocena skuteczności leków, notatki do wyboru, **rok w datach**.
- **„Ostatnia kopia: X dni temu”** w Ustawieniach (podpowiedź po 30 dniach).
- **Wynik badania ze znakiem**, np. „<0,1” albo „>200” (przycisk =/</> przy polu, bo klawiatura liczbowa nie ma tych znaków); rok przy datach na osi wykresu badań.

### Zmieniono
- **Wpis dnia bez wstawiania wartości z poprzedniego dnia.** Nastrój, energia, stres i jakość snu: kropka przy liczbie i „wczoraj: 3” w nagłówku; sen: przycisk „Sen jak wczoraj”. Zapis bez zmian nie tworzy już sztucznych danych, co zawyżało „Zależności”.
- **Rejestr leków** zwinięty do jednej linii na dzień („3 dawki (2 stałe, 1 doraźna)”), dzisiejszy rozwinięty.
- **Zależności liczone w Web Workerze** (bez zamrażania aplikacji przy długiej historii).
- Lokalna baza w wersji 5 (`vision_items` i pamięć zdjęć na urządzeniu).

## 0.16.0 (2026-12-29) — Półka z książkami, koło życia, dopasowanie do ekranu
**Najpierw migracja:** uruchom `supabase/migrations/0012_ksiazki_i_kolo.sql` w SQL Editor (wynik kontrolny: `tabela_ksiazek = 1`, `bez_rls = 0`, `kolo = 1`), dopiero potem wgraj pliki.

### Dodano
- **Półka z książkami** (Rok → Półka): „Czytam teraz” z postępem stron (+10 str. albo wpisanie strony), przeczytane w danym roku jako grzbiety na drewnianej półce (wysokość i grubość z liczby stron, ocena gwiazdkami), lista „Chcę przeczytać” z przyciskiem „Zaczynam”, odłożone. Przeczytana książka: ocena, notatka, animacja wsunięcia na półkę, konfetti, **+100 XP**.
- **Cel czytelniczy:** nowy tryb postępu celu „Z przeczytanych książek”, np. 12 w roku, z informacją o tempie i pustymi miejscami na półce.
- Strony z „Czytam teraz” dopisują się do nawyku z jednostką „stron” (jeśli taki masz).
- **Koło życia** (Rok → Koło życia): 8 obszarów w skali 1–10. **Quiz**: 4 stwierdzenia na obszar (jedno odwrócone) + pytanie o ważność, ok. 5 minut. **Szybka ocena** suwakami. Animowane koło, porównanie z poprzednim (linia przerywana), zmiany ▲▼, „Na czym się skupić” (różnica między ważnością a oceną) z przyciskiem „+ Cel w tym obszarze”. **+30 XP** (raz w miesiącu). To narzędzie do refleksji, nie test psychologiczny.
- Zakładki u góry ekranu Rok: Cele · Półka · Koło życia.

### Zmieniono
- **Dopasowanie do ekranu.** Telefon: mniejsze nagłówki i odstępy, gęstszy układ, poprawka pól daty i godziny w Safari na iPhonie (potrafiły rozepchnąć stronę, przez co cały widok się pomniejszał), obsługa wycięcia ekranu w poziomie. Komputer (od 1024 px): szersza strona i układy wielokolumnowe — Dziś w dwóch kolumnach (plan dnia | zdrowie), Nawyki (ogród | lista), Tydzień w 7 kolumnach, Historia (kalendarz | szczegóły dnia), Półka, Koło życia, 3 główne cele w rzędzie.
- Lokalna baza w wersji 4 (magazyn `books`); kopia JSON obejmuje książki.

## 0.15.0 (2026-12-29) — Tydzień, przeglądy, cele zdrowotne, nowe animacje
**Najpierw migracja:** uruchom `supabase/migrations/0011_tydzien.sql` w SQL Editor (wynik kontrolny: `tabele = 2`, `bez_rls = 0`, `kolumny_celu = 2`), dopiero potem wgraj pliki. Bez migracji synchronizacja pokaże komunikat o brakującej migracji 0011, a dane zostaną na urządzeniu.

### Dodano
- **Ekran Tydzień** (nowa zakładka w dolnym menu): 7 dni z zadaniami, kropką nastroju, ⚡ przy bólu głowy i licznikiem nawyków; poprzedni/następny tydzień; lista „Kiedyś” (zadania bez daty).
- **Szybki wpis** z rozpoznawaniem dnia i godziny po polsku: „dentysta wt 16:00”, „basen jutro 7-8”, „urodziny mamy 12.01”, „trening sob o 10 1,5h”, „raport do pt”. Podgląd rozpoznanych elementów pod polem.
- **Zadania na ekranie Dziś** (z zaległymi), odhaczenie daje **+5 XP**; zadanie można przypiąć do celu.
- **Przegląd tygodnia** (3 pytania) z podsumowaniem: % nawyków, zadania, średni sen i nastrój, dni z bólem, XP w tygodniu. **Przeglądy kwartalne** Q1–Q4 na ekranie Rok.
- **Cele zdrowotne liczone z danych** (tryb „Z danych o zdrowiu”): średni sen, nastrój, energia, stres albo liczba dni z bólem głowy w ostatnich 30 dniach (min. 7 wpisów).
- **Nawyki w Zależnościach:** „W dni z nawykiem „X” ból głowy wystąpił…”. Liczone tylko dni, w których nawyk był zaplanowany.
- **Animacje:** dzbanek dolewa wodę do szklanki (woda podnosi się, gdy leci strumień, powierzchnia faluje), wybuch płatków i rysowany ptaszek przy ukończeniu nawyku, przekreślenie zadania. Przy „ogranicz ruch” animacje są wyłączone.

### Zmieniono
- Dolne menu ma 5 pozycji: Dziś · Nawyki · Tydzień · Rok · Zdrowie. Naprawiono menu boczne na szerokim ekranie przy wyłączonym module planu (układało się w 5 kolumn).
- Lokalna baza w wersji 3 (nowe magazyny `tasks`, `reviews`); kopia JSON obejmuje zadania i przeglądy.

## 0.14.0 (2026-12-28) — „Mój rok”: nowy wygląd, ogród, animacje
Bez migracji bazy. Wystarczy wgrać pliki (na 0.13.0 albo wcześniejszą wersję po uruchomieniu migracji 0009 i 0010).

### Zmieniono
- **Nazwa: „Mój rok”** (tytuł, nagłówek, logowanie, ekran początkowy telefonu, raport). Lokalna baza i format kopii JSON bez zmian, więc dane i stare kopie działają dalej.
- **Kolorystyka „lawendowe szkło”:** lawendowo-różowe tło z gradientem, półprzezroczyste karty z rozmyciem, fioletowy akcent, złoty kursywny akcent w tytułach pisanych szeryfową czcionką („Twój *rok* 2027”). Tryb ciemny w tonacji śliwkowej. Przy ustawieniu systemu „ogranicz przezroczystość” karty są pełne.
- Nowa ikona aplikacji: kiełek i słońce na lawendowym tle (przy dodanej już ikonie telefon może ją odświeżyć dopiero po ponownym dodaniu do ekranu początkowego).

### Dodano
- **Ogród nawyków:** łąka z niebem, słońcem (wieczorem księżycem) i chmurami; każdy aktywny nawyk to roślina, która rośnie z serią: nasiono (0) → kiełek (1) → listki (3) → pąk (7) → kwiat (30) → kwitnący krzew (66 dni). Po dwóch opuszczonych dniach roślina lekko więdnie, jedno wykonanie ją ratuje. Duży ogród na ekranie Nawyki, mały na Dziś. Opis tekstowy dla czytników ekranu.
- **Animacje:** wejście ekranów, „podskok” kafelka i unoszący się napis „+10 XP” po odhaczeniu, płynne paski (poziom, cele, liczniki), napełnianie szklanki wody, kołysanie roślin i wyrastanie nowej, konfetti przy awansie, kamieniu milowym i osiągniętym celu. Przy ustawieniu systemu „ogranicz ruch” animacji nie ma.
- **Przełącznik w Ustawieniach → Wygląd: „Cele, nawyki i punkty XP”** (domyślnie włączony). Wyłączony daje klasyczny dziennik zdrowia: pasek Dziś · Historia · Wykresy · Leki · Badania, bez poziomu i nawyków na ekranie Dziś. Dane zostają; ustawienie dotyczy urządzenia.

### Naprawiono
- Synchronizacja zapisuje nowy rekord z serwera także wtedy, gdy nie ma on daty zmiany.

## 0.13.0 (2026-12-28) — cele roczne, nawyki, punkty XP i poziomy
**Najpierw uruchom migrację `0010_cele_i_nawyki.sql` w SQL Editorze** (a jeśli 0.11.0 nie była jeszcze wgrana, wcześniej `0009_logowanie_samym_haslem.sql`), potem wgraj pliki. Bez migracji 0010 dane zdrowotne synchronizują się normalnie, a cele i nawyki zostają na urządzeniu z komunikatem w statusie synchronizacji.
Zawiera wszystkie zmiany z 0.11.0. Numer 0.12.0 pominięty: jego zakres (nawyki, woda, nowe Dziś) wszedł tutaj.

### Dodano
- **Nawigacja:** Dziś · Nawyki · Rok · Zdrowie. Historia, Wykresy, Leki i Badania są w zakładce Zdrowie (pasek u góry), która pamięta ostatnio oglądany ekran.
- **Nawyki:** codziennie, w wybrane dni albo X razy w tygodniu; cel liczbowy z jednostką (np. 20 stron); plan „kiedy i gdzie”; kolor i ikona; przypięcie do celu rocznego; wstrzymanie bez kasowania historii; gotowe propozycje.
- **Łagodna seria:** jeden opuszczony zaplanowany dzień nie zeruje serii, dopiero dwa z rzędu. Przy nawyku: skuteczność z 30 dni, 14 ostatnich dni w kropkach i „dzień X z około 66” przez pierwsze 90 dni.
- **Dziś:** kafelki nawyków na wybrany dzień (dotknięcie odhacza albo dodaje 1, „−1” cofa), licznik wody ze szklanką, pasek poziomu.
- **Rok:** 3 najważniejsze cele i pozostałe według obszarów (zdrowie, praca, relacje, finanse, rozwój, dom, inne); kamienie milowe odhaczane na karcie; postęp z kamieni, z przypiętych nawyków albo ręczny; termin; stan „osiągnięty” i „odpuszczony”; oś czasu z kwartałami, miesiącami, projektami jako paskami, znacznikami terminów i dzisiejszą datą. W grudniu ekran otwiera się na następnym roku.
- **Punkty XP i poziomy:** nawyk +10 (częściowo +3), wpis dnia o śnie lub samopoczuciu +15, kamień milowy +50, cel +200 (główny +300), serie 7/30/66/100/365 dni +25/+100/+200/+300/+1000. Poziomy: Nasionko, Kiełek, Sadzonka, Pąk, Kwiat, Krzew, Młode drzewo, Drzewo, Stary dąb, Las (próg poziomu L: 50·L·(L−1) XP). Komunikat przy awansie. **Za leki nie ma punktów**, żeby nie nagradzać leków doraźnych.
- XP liczone z danych, bez osobnej tabeli: takie samo na każdym urządzeniu.
- Eksport i import JSON/CSV obejmują nowe tabele.

### Zmieniono
- Lokalna baza w wersji 2 (nowe magazyny dodawane bez ruszania danych zdrowotnych). Otwarta starsza karta nie blokuje już aktualizacji.
- Wpis nawyku ma stały identyfikator (nawyk + dzień), więc odhaczenie na dwóch urządzeniach to jeden wiersz.

## 0.11.0 (2026-12-28) — logowanie bez kodu, ochrona wpisów, poprawki z audytu
**Najpierw uruchom migrację `0009_logowanie_samym_haslem.sql` w SQL Editorze**, potem wgraj pliki. W odwrotnej kolejności synchronizacja pokaże błąd (dane na urządzeniu zostaną).
Wersja powstała na bazie 0.9.0. Paczki 0.10.0 (pomiary temperatury, konflikty edycji) w repozytorium nie było, więc jej zmian tu nie ma. Numer migracji 0008 zostaje dla niej.

### Zmieniono: logowanie
- Logowanie e-mailem i hasłem, bez kodu z aplikacji (TOTP). Migracja 0009 usuwa wymóg `aal2` ze wszystkich tabel i z magazynu plików. RLS zostaje: każdy widzi tylko swoje dane.
- Tekst w Ustawieniach → Prywatność mówi teraz o samym haśle.

### Naprawiono: utrata danych
- **Wpis zapisany w trakcie synchronizacji znikał** z telefonu i z kolejki. Kolejka jest teraz sprawdzana w tej samej transakcji, która zapisuje dane z serwera.
- Gdy baza nie wpuszcza sesji, synchronizacja zatrzymuje się z czytelnym błędem, zamiast usunąć wpisy z urządzenia.
- Niezapisany wpis dzienny przetrwa zmianę zakładki, wylogowanie, odświeżenie po synchronizacji i zamknięcie aplikacji (szkic na urządzeniu, przycisk „Odrzuć”).
- Aplikacja otwarta przez północ pokazuje po powrocie nowy dzień i nie nadpisuje wczorajszego wpisu.
- Zapis wpisu po scaleniu tego samego dnia z dwóch urządzeń kończył się błędem.
- Podwójne stuknięcie nie tworzy dwóch dolegliwości, przyjęć, leków ani wyników i nie potwierdza usuwania danych (także „Usuń moje dane z serwera”).
- Usunięcie leku w oknie dolegliwości działa dopiero po „Zapisz”.
- Import: sprawdzane są wymagane pola i powtórzone dni; błąd zapisu jest widoczny; wraca imię z profilu.

### Naprawiono: leki, objawy, raport
- Dawka przyjęta przed zmianą godziny lub odstawieniem leku nie znika z ekranu Dziś (grupa „Przyjęte poza listą”).
- Objaw alarmowy zaznaczony w bólu trwającym ponad 48 h pokazuje podpowiedź.
- Raport dla lekarza zawiera objawy alarmowe, miejsce i czynniki.
- „Zaczął się ból” jest widoczny także przy trwającym bólu pleców, brzucha itp.
- Nowa dolegliwość z dziś ma od razu zaznaczone „Trwa nadal”; wpisanie końca je odznacza. Początek w przyszłości jest odrzucany.
- Dotknięcie suwaka nasilenia stojącego na 5 zapisuje 5. Sen powyżej 16 h wymaga potwierdzenia.
- Więcej zapisów słów kluczowych przy podpowiedzi z numerami wsparcia.

### Naprawiono: liczby
- Ból trwający kilka dni liczy się jako kilka dni (podsumowanie, wykres, kalendarz, raport).
- Zależności: permutacja całymi tygodniami zamiast pojedynczych dni, więc podobieństwo sąsiednich dni nie daje już tylu fałszywych wyników. Ból bez oceny nasilenia nie jest liczony jako 0.
- Lek stały przyjęty dodatkowo liczy się do leków doraźnych.

### Naprawiono: działanie aplikacji
- Nowa wersja instaluje się zawsze z kompletu świeżych plików, a otwarta aplikacja pokazuje „Jest nowa wersja aplikacji” z przyciskiem „Odśwież”.
- Otwarta tabela pod wykresem nie zamyka się przy przewijaniu na telefonie; kalendarz mieści się na ekranie 320 px i nie gubi fokusu.
- Ekran Badania nie przesuwa się już w bok na telefonie (niewidoczne pole pliku miało pełną szerokość).
- Pola e-mail i hasło mają wygodną wysokość (48 px).

## 0.9.0 (2026-11-24) — przeziębienie i grypa, nowe znaczniki, krótszy formularz
**Najpierw uruchom migrację `0007_infekcja.sql` w SQL Editorze** (nowy rodzaj dolegliwości i kolumna temperatury). Bez niej synchronizacja infekcji zakończy się błędem.

### Dodano
- Nowy rodzaj dolegliwości **„Przeziębienie, grypa, ból gardła”**:
  - własne objawy: gorączka, katar, zatkany nos, kichanie, ból gardła, chrypka, kaszel, dreszcze, bóle mięśni, zmęczenie, ból głowy, ucisk w uszach lub zatokach, utrata węchu lub smaku, brak apetytu;
  - pole „Najwyższa temperatura” (34–43 °C); od 38 °C zaznacza „gorączkę” (próg NHS);
  - zamiast „Nasilenie” jest „Jak źle się czujesz (0–10)”; bez pola „Ulga po 2 godzinach”.
- Lista objawów alarmowych 1.2.0, nowa grupa „Przeziębienie, grypa, ból gardła” (NHS: flu, common-cold, sore-throat, sepsis, fever-in-adults):
  - do zaznaczenia: m.in. duża duszność, ból w klatce, odkrztuszanie krwi, kłopot z przełykaniem, objawy możliwej sepsy, oznaki odwodnienia, grupa ryzyka;
  - wyliczane automatycznie dla trwającej infekcji: gorączka ponad 3 dni, brak poprawy po tygodniu, kaszel ponad 3 tygodnie.
- Wiedza: temat „Przeziębienie, grypa, ból gardła” (czym się różnią, co pomaga, kiedy do lekarza, uwaga na leki złożone z paracetamolem).
- Dziś: przyciski „Przeziębienie, grypa” i „Inna dolegliwość” pod „Zaczął się ból”. Trwająca infekcja ma własną kartę: „Infekcja trwa 3. dzień, najwyżej 38,6°C”, przyciski „Już minęło” i „Objawy, temperatura”. Karta zostaje do 30 dni.
- Znaczniki dnia: brak kawy, mało wody, dużo pracy, zmęczenie, mało ruchu, ekrany do późna. Dopisują się raz także do zapisanej listy. Zależności sprawdzą je automatycznie, gdy będzie dość danych.
- Temperatura w Historii i w raporcie dla lekarza.

### Zmieniono (UX)
- Formularz Dziś krótszy: notatka i własny znacznik są zwinięte pod „+ Dodaj notatkę” i „+ Własny znacznik”. Notatka rozwija się sama, gdy już jest wpisana.
- Na ekranie jest jeden komunikat naraz: nowy zastępuje poprzedni, zamiast piętrzyć się nad paskiem zapisu.
- Dolegliwości niebędące bólem (infekcja, opryszczka): „Już minęło” zamiast „Ból minął”, spokojniejszy kolor karty.

## 0.8.0 (2026-11-24) — odczyt wyników z PDF i zdjęć, poprawki UX
Bez migracji bazy.

### Dodano
- **Badania → „Odczytaj wyniki z PDF lub zdjęcia”**. Odczyt działa w całości na urządzeniu, plik nie trafia do zewnętrznych usług:
  - PDF z laboratorium: tekst z pliku (pdf.js). Skan zapisany jako PDF i zdjęcia (JPG, PNG, HEIC w Safari): rozpoznawanie tekstu Tesseract.js, język polski.
  - Rozpoznaje nazwę, wynik, jednostkę, zakres (`12,0 - 16,0`, `< 190`, `> 45`), znaczniki H/L, datę pobrania i znane laboratoria. Nazwy z wydruków (np. „WBC”, „Hemoglobina”) dopasowuje do nazw, których już używasz, i do nazw z zestawów. Poprawia typowe pomyłki OCR w jednostkach (np. „gldl” → „g/dl”).
  - Wyniki trafiają do zwykłego formularza do sprawdzenia: podgląd dokumentu, odczytany tekst, wiersze oznaczone „Sprawdź” (nieznana nazwa, brak zakresu lub jednostki). Zapis dopiero po „Sprawdź” → „Zapisz”.
  - Po zalogowaniu plik może od razu trafić do Dokumentów i zostać przypięty do odczytanych wyników.
  - Biblioteki (ok. 8 MB, `js/vendor/odczyt/`) pobierają się przy pierwszym użyciu i zostają w osobnym cache (`odczyt-1` w `sw.js`); nie wydłużają instalacji aplikacji.
- Ostrzeżenie przy zapisie wyniku, gdy taki sam wynik z tego dnia już jest zapisany (np. ten sam plik odczytany drugi raz).

### Zmieniono (UX)
- Dziś: „Leki i suplementy” przeniesione nad formularz wpisu (odhaczanie to najczęstsza codzienna czynność), z licznikiem „1 z 2”.
- Leki: rejestr przyjęć pokazuje najpierw 5 ostatnich dni, starsze po „Pokaż starsze dni”.
- Wykresy → Zależności: zastrzeżenie „to obserwacja, nie dowód przyczyny” raz nad listą zamiast w każdej karcie.
- Historia: w kalendarzu widać wszystkie dolegliwości (wcześniej tylko ból głowy); legenda „dzień z dolegliwością”.
- Ustawienia: instrukcja skrótu „Dziennik sen” zwinięta pod „Jak zbudować skrót (7 kroków)”.

## 0.7.0 (2026-11-24) — dokument przy wyniku, zgoda na dane, CI
**Najpierw uruchom migrację `0006_zgoda_prywatnosc.sql` w SQL Editorze.** Bez niej aplikacja działa, ale zgoda zostaje tylko na urządzeniu (w konsoli pojawi się ostrzeżenie).

### Dodano
- Badania: pole „Dokument” w formularzu wyniku (przypięcie pliku z sekcji Dokumenty; przy zestawie, np. morfologii, do wszystkich parametrów). Przy wyniku przycisk „Dokument” (otwiera plik linkiem ważnym 60 s), a w liście dokumentów informacja „Przypięty do: …”.
- Usunięcie dokumentu odpina go od wyników. Jeśli plik usunięto na innym urządzeniu, synchronizacja wysyła wynik bez przypięcia zamiast zatrzymywać się na błędzie.
- Zgoda na przechowywanie danych o zdrowiu na koncie: drugie pole w oknie „Zanim zaczniesz”, zapis w `profiles.privacy_accepted_at` (migracja 0006), data zgody w Ustawieniach. Osoby, które potwierdziły zastrzeżenie wcześniej, zobaczą okno jeszcze raz tylko po to, żeby dopowiedzieć zgodę.
- Ustawienia → Prywatność: co przechowujemy, gdzie (urządzenie, Supabase Frankfurt, prywatny magazyn plików), kto ma techniczny dostęp, czego nie robimy, jak pobrać kopię i wycofać zgodę.
- Ochrona przed osadzeniem w ramce cudzej strony (GitHub Pages nie obsługuje nagłówka `frame-ancestors`).
- CI (`.github/workflows/ci.yml`): ESLint, kontrola typów, aktualność precache i testy. Akcje przypięte do SHA (checkout 7.0.1, setup-node 7.1.0). `.github/dependabot.yml`, `.gitignore` (sekrety, eksporty danych), `.gitleaks.toml` dla lokalnego hooka.
- ESLint 9 (`eslint.config.js`, `npm run lint`).

### Zmieniono
- Okno „Zanim zaczniesz” mówiło, że wpisy zostają tylko na urządzeniu. Teraz opisuje też konto w Supabase.
- Drobne poprawki z ESLint: znak BOM w CSV zapisany jako `\uFEFF`, zbędny komentarz `global` w `sw.js`.
- Usunięto przypadkowy plik `1` z katalogu głównego.

### Bez zmian (już działało)
- Logowanie z TOTP, wylogowanie po 30 min nieaktywności, synchronizacja outbox (0.3.0), korelacja leków (0.3.0), dokumenty (0.4.0), zweryfikowana lista objawów alarmowych (0.5.0).

## 0.6.0 (2026-11-24) — wiedza, ściąga leków, opryszczka
**Najpierw uruchom migrację `0005_opryszczka.sql` w SQL Editorze.**
- Ekran „Wiedza”: przy każdym obszarze „Co to może być” (rozwijane karty: jak to zwykle wygląda, co może pomóc, jakie leki, kiedy do lekarza). Ból głowy: napięciowy, migrena, klasterowy, z nadużywania leków. Kręgosłup: zwykły ból pleców, rwa kulszowa, kark. Okolice intymne: zapalenie pęcherza, bolesne miesiączki, drożdżyca, opryszczka, jelita.
- Nowy temat „Opryszczka” (wargowa i narządów płciowych) i nowy rodzaj dolegliwości z lokalizacjami i 4 objawami do konsultacji (lista objawów 1.1.0).
- Ściąga 11 popularnych leków: na co, typowa dawka u dorosłych, najważniejsze uwagi, źródło, link do Rejestru Produktów Leczniczych.
- Spokojniejszy ton: baner „Warto skonsultować to z lekarzem” / „Te objawy warto pilnie sprawdzić”, przycisk „Ukryj” (wraca, gdy pojawią się inne objawy), mniej czerwieni. W formularzu objawy do konsultacji są zwinięte, a nad nimi link „Co to może być i co pomaga” dla wybranego rodzaju.

## 0.5.1 (2026-11-24) — sen z 14 dni
- „Wklej sen” przyjmuje wiele fragmentów snu (skrót z 14 dni), łączy je w noce (przerwa do 2 h), przypisuje do dnia pobudki i uzupełnia wpisy; pozostałe pola wpisów zostają.
- Nowa instrukcja skrótu „Dziennik sen” (pętla „Powtórz z każdym”).

## 0.5.0 (2026-11-24) — czerwone flagi, „Kiedy szukać pomocy”, sen ze Zdrowia

### Dodano
- Lista objawów alarmowych 1.0.0 sprawdzona ze źródłami (NHS: headaches, back-pain, pelvic-pain, testicle-pain, ectopic-pregnancy; NICE CG150): trzy obszary (ból głowy, kręgosłupa, okolice intymne i podbrzusze) i dwa poziomy (112/SOR albo kontakt z lekarzem jeszcze dziś).
- Baner w dwóch wariantach: czerwony (112, SOR) i spokojniejszy (lekarz jeszcze dziś), z linkiem do informacji.
- Ekran „Kiedy szukać pomocy” (`#wiedza`): objawy alarmowe, częste rodzaje bólu (do rozmowy z lekarzem, bez diagnozy), kiedy umówić wizytę, co zapisywać, źródła.
- Nowe rodzaje dolegliwości: ból kręgosłupa i ból w okolicy intymnej lub podbrzusza; objawy alarmowe i podpowiedzi lokalizacji dobierane do rodzaju.
- Migracja `0004_rodzaje_dolegliwosci.sql` (nowe wartości `kind`).
- iPhone: przycisk „Pobierz sen ze Zdrowia” uruchamia skrót „Dziennik sen”, a „Wklej sen” wstawia godziny ze schowka. Instrukcja budowy skrótu w Ustawieniach.

## 0.4.0 (2026-11-24) — dokumenty

### Dodano
- Badania → Dokumenty: wysyłanie zdjęć i PDF-ów (do 10 MB; PDF, JPG, PNG, HEIC) do prywatnego bucketu `dokumenty`, ścieżka `{user_id}/{uuid}.{rozszerzenie}`.
- Lista dokumentów z rodzajem, datą i opisem; otwieranie przez link ważny 60 sekund; usuwanie pliku razem z wpisem.
- „Usuń moje dane z serwera” usuwa też pliki.

### Ograniczenia
- Dokumenty wymagają internetu (zgodnie ze specyfikacją, sekcja 11); nie ma miniatur offline ani powiązania pliku z konkretnym wynikiem badania.

## 0.3.0 (2026-11-24) — logowanie, synchronizacja, zależności z lekami

### Dodano
- Ekran logowania: e-mail + hasło, potem obowiązkowy kod TOTP. Pierwsze logowanie prowadzi przez dodanie aplikacji z kodami (przycisk otpauth, kod QR, klucz do wpisania).
- Wylogowanie po 30 minutach bez aktywności (`LIMIT_NIEAKTYWNOSCI_MIN` w `js/auth.js`), także po ponownym otwarciu aplikacji.
- Synchronizacja (`js/synchronizacja.js`): wysyłka kolejki zmian, pobieranie danych i usunięć z innych urządzeń, scalanie wpisu z tego samego dnia, profil (imię, strefa, potwierdzenie zastrzeżenia). Automatycznie: po zmianach, po powrocie sieci, przy otwarciu i co 5 minut.
- Status w górnym pasku: „Zapisano lokalnie” / „Synchronizuję…” / „Zsynchronizowano” / błąd, z przyciskiem „Synchronizuj teraz”.
- Przy pierwszym logowaniu na urządzeniu z danymi sprzed logowania: wybór „wyślij na konto” albo „usuń”. Inne konto na tym samym urządzeniu nie dostaje cudzych danych.
- Ustawienia → Konto: e-mail, wylogowanie, synchronizacja, usunięcie wszystkich swoich danych z serwera.
- Zależności: para „lek lub suplement przyjmowany w ciągu 7 dni → ból głowy i nastrój” (bez leków doraźnych, z uwagą o porównywaniu różnych okresów).
- Raport dla lekarza: sekcja zależności z wybranego okresu.
- `js/vendor/supabase.js` (supabase-js 2.119.2, UMD) z sumą SHA-256 w `js/vendor/SHA256SUMS`.

### Zmieniono
- Gdy serwer jest skonfigurowany, nie ma przycisku danych przykładowych (trafiłyby na konto), a „Usuń dane z tego urządzenia” wylogowuje.

### Ograniczenia
- Logowanie wymaga internetu; zalogowana sesja działa offline.
- Konflikt edycji tego samego wpisu na dwóch urządzeniach: wygrywa urządzenie, które wyśle później, bez osobnego ostrzeżenia.

## 0.2.0 (2026-11-24) — konfiguracja GitHub i Supabase

### Dodano
- `supabase/config.jsonc` (Supabase CLI 3.4.0 w devDependencies): rejestracja wyłączona, hasło min. 12 znaków, TOTP włączone, potwierdzanie e-maila i bezpieczna zmiana hasła, Data API tylko dla `public`, nowe tabele bez automatycznego dostępu.
- Migracja `0003_mfa_i_uprawnienia.sql`: restrykcyjne polityki `aal2` na wszystkich tabelach (obowiązkowe MFA wymuszone w bazie), odebranie domyślnych uprawnień dla nowych obiektów, automatyczny profil po utworzeniu konta.
- `0002_storage.sql`: wymóg `aal2` także dla plików w buckecie `dokumenty`.
- GitHub Actions: CI ze skanem sekretów (gitleaks, suma SHA-256), wdrażanie migracji (podgląd automatycznie, wdrożenie ręcznie słowem `ZASTOSUJ`), codzienna kopia bazy szyfrowana `age`. Akcje przypięte do pełnych SHA.
- `.github/dependabot.yml`, `.gitleaks.toml`, hook `scripts/git-hooks/pre-commit`.
- `scripts/ustaw-supabase.mjs` i `js/konfiguracja.js`: adres projektu i klucz publikowalny w konfiguracji i CSP jednym poleceniem; odrzuca klucz sekretny i `service_role`.
- `docs/konfiguracja.md`: instrukcja krok po kroku.
- Testy: 50 (w tym MFA `aal1`/`aal2`, polityki na każdej tabeli, uprawnienia domyślne, profil, skrypt konfiguracji).

### Zmieniono
- `0001_schemat.sql`: funkcja `ustaw_updated_at` ze stałym `search_path` (zalecenie Security Advisora). Migracje nie były jeszcze wdrożone, więc zmiana jest bezpieczna.

### Sprawdzono
- Migracje 0001–0003 na PostgreSQL 16 z atrapą Auth i Storage, wgrane przez `supabase db push`; zachowanie polityk Storage (własny folder, wymóg `aal2`).
- Workflowy zgodne ze schematem GitHub Actions (action-validator). Skan gitleaks nie był uruchamiany lokalnie; pierwszy raz uruchomi się w CI.

### Różnice wobec specyfikacji
- Secret scanning GitHub niedostępny dla prywatnych repozytoriów na koncie osobistym → gitleaks.
- Limity czasu sesji Supabase tylko w planie Pro → wylogowanie po nieaktywności zrobimy w aplikacji.
- Klucz `anon` wycofywany do końca 2026 r. → klucz publikowalny `sb_publishable_…`.

## 0.1.0-szkic (2026-11-23)

Pierwszy szkic aplikacji na podstawie specyfikacji v0.1. Dane wyłącznie lokalnie (IndexedDB), bez serwera.

### Dodano
- Szkielet PWA: `index.html`, manifest, ikony, Service Worker z precache generowanym skryptem (hash zamiast ręcznej wersji).
- Ekran **Dziś**: wpis dzienny (sen z godzin lub liczby godzin, jakość, wybudzenia, nastrój, energia, stres, znaczniki, notatka), wartości domyślne z poprzedniego dnia, edycja wstecz, przycisk „Zaczął się ból”, leki na dziś do odhaczenia, przyjęcia doraźne, lista dolegliwości.
- **Dolegliwości**: pełny formularz epizodu (rodzaj, czas, nasilenie 0–10, lokalizacja, objawy, objawy alarmowe, czynniki, leki, ulga po 2 h).
- **Czerwone flagi**: baner z numerem 112 (i numerami wsparcia przy myślach samobójczych) na podstawie zaznaczonych objawów, nasilenia 10/10 i słów kluczowych w notatkach z ostatnich 48 h.
- **Historia**: kalendarz miesiąca w kolorach nastroju z ikonami bólu, szczegóły dnia.
- **Wykresy**: 7/30/90 dni, sen (słupki), nastrój i energia (linie), ból (znaczniki z nasileniem), podsumowanie, zależności, raport do druku/PDF.
- **Zależności** (`js/korelacje.js`): Spearman, różnica odsetków, p permutacyjne, 95% CI bootstrap, korekta Benjaminiego-Hochberga, progi z sekcji 10.
- **Leki**: lista, harmonogram (codziennie o godzinach / doraźnie), rejestr przyjęć z 30 dni.
- **Badania**: zestawy (morfologia, lipidogram, TSH, witamina D, ferrytyna) bez norm, zakresy z wyniku laboratorium, walidacja i podgląd przed zapisem, wykres z pasmem zakresu.
- **Ustawienia**: profil, motyw jasny/ciemny/systemowy, znaczniki, eksport JSON i CSV, import JSON, dane przykładowe, usunięcie danych.
- Migracje Supabase `0001_schemat.sql` (tabele, CHECK, RLS) i `0002_storage.sql` (prywatny bucket).
- Testy: 41 testów (`node --test`), w tym RLS na PGlite; kontrola typów `tsc --checkJs` (0 błędów).

### Zmiany względem specyfikacji v0.1 (do zatwierdzenia)
- `updated_at` we wszystkich tabelach (w specyfikacji brakowało go w `medications`, `medication_intakes`, `documents`, `lab_results`, `profiles`, a sekcja 11 opiera na nim rozwiązywanie konfliktów).
- `medication_intakes.scheduled_time` — bez tego nie wiadomo, którą dawkę stałego leku odhaczono.
- Złożone klucze obce `(id, user_id)` — w wersji ze specyfikacji można było powiązać przyjęcie z cudzym lekiem lub epizodem (sprawdzenie FK omija RLS).
- Dodatkowe CHECK: kolejność dat snu i epizodu, `ref_low <= ref_high`, typy MIME dokumentów.
- Startowy zestaw znaczników dnia (otwarta decyzja z sekcji 17).

### Sprawdzone źródła
- Numery pomocy w banerze (23.11.2026): 800 70 2222 (Centrum Wsparcia, całodobowo), 116 123, 116 111, 112 — gov.pl/web/zdrowie/gdzie-uzyskac-pomoc-psychologiczna-i-psychiatryczna.

### Do zrobienia przed użyciem produkcyjnym
- Weryfikacja listy czerwonych flag z wiarygodnym źródłem medycznym (`js/flagi.js`, `ZWERYFIKOWANO = false`).
- Etap 0: Supabase (UE), logowanie z MFA, synchronizacja kolejki `outbox`, ESLint w CI.
