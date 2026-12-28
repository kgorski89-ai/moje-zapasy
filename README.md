# Zakupy cykliczne

Prywatna aplikacja na telefon, która liczy, kiedy skończy się karma, kreatyna czy filtr do ekspresu, i pokazuje, co kupić.

Wersja 0.1 (etap 1). Pełna specyfikacja i ustalenia są w pliku `SPEC.md`.

- Aplikacja: <https://kgorski89-ai.github.io/moje-zapasy/> (zadziała po kroku 1)
- Dane: Twój Arkusz Google i pamięć telefonu
- Koszt: 0 zł

## Uruchomienie

Zrobisz to raz, najwygodniej na komputerze.

### Krok 1. Aplikacja na GitHubie

1. Zaloguj się na <https://github.com> i otwórz <https://github.com/new>.
2. W polu **Repository name** wpisz `moje-zapasy`.
3. Zostaw **Public**. Darmowe konto inaczej nie pokaże strony. Twoje dane i klucz do repozytorium nie trafiają.
4. Niczego więcej nie zaznaczaj i kliknij **Create repository**.
5. Napisz Claude'owi, że repozytorium jest gotowe. Claude wyśle do niego pliki.
6. W repozytorium wejdź w **Settings → Pages**. W części **Branch** wybierz `main`, obok folder `/docs`, i kliknij **Save**.
7. Po około 2 minutach otwórz adres aplikacji. Powinien pojawić się ekran „Kończy się”.

### Krok 2. Arkusz Google

1. Otwórz <https://sheets.new> i nazwij arkusz, na przykład „Zakupy cykliczne”.
2. Wybierz **Rozszerzenia → Apps Script**. Otworzy się edytor.
3. Usuń wszystko, co jest w edytorze.
4. Na komputerze otwórz w Notatniku plik `google/Kod.gs`. Naciśnij Ctrl+A, potem Ctrl+C.
5. Wróć do edytora, naciśnij Ctrl+V, a potem Ctrl+S.
6. Wróć do karty z arkuszem i odśwież ją (F5). Po kilku sekundach w menu u góry pojawi się **Zakupy cykliczne**.
7. Wybierz **Zakupy cykliczne → 1. Przygotuj arkusz**. Google poprosi o zgodę:
   - wybierz swoje konto,
   - przy ostrzeżeniu, że aplikacja jest niezweryfikowana, kliknij **Zaawansowane**, a potem **Otwórz** (to Twój prywatny skrypt),
   - kliknij **Zezwól**.
8. Jeśli po zgodzie nic się nie stało, wybierz **1. Przygotuj arkusz** jeszcze raz. Zobaczysz komunikat „Gotowe”.

### Krok 3. Połączenie z telefonem

1. W edytorze Apps Script kliknij **Wdróż → Nowe wdrożenie**.
2. Kliknij koło zębate i wybierz **Aplikacja internetowa**.
3. Ustaw **Wykonaj jako: Ja** oraz **Kto ma dostęp: Wszyscy**.
   „Wszyscy” oznacza tylko, że telefon może zapukać do skryptu. Bez tajnego klucza skrypt nic nie pokaże ani nie zapisze.
4. Kliknij **Wdróż** i otwórz adres, który kończy się na `/exec`.
5. Skrypt wyśle Ci maila „Zakupy cykliczne: połącz telefon”. Otwórz go **na telefonie** i dotknij **Połącz telefon**.
6. Aplikacja zapyta, czy połączyć się z arkuszem. Sprawdź nazwę i dotknij **Połącz**.

Nikomu nie przesyłaj tego maila, bo daje dostęp do Twoich danych.

### Krok 4. Ikona na ekranie telefonu

W Chrome na telefonie otwórz aplikację, potem **⋮ → Dodaj do ekranu głównego → Zainstaluj**.

## Jak używać

- **Kupione** – jedno dotknięcie, gdy kupisz. Strzałka obok pozwala wpisać liczbę opakowań, cenę, datę i sklep.
- **Stare już się skończyło** – gdy kupujesz przed końcem starego opakowania, nowe liczy się od końca starego. Dotknij tego przycisku, jeśli stare jest już puste.
- **Skończyło się** – na karcie produktu. Najbardziej poprawia prognozę.
- **Kupuję na zapas** – dla produktów, które leżą i czekają, jak karma. Zużycie liczy się wtedy od otwarcia.
- **Cofnij** – pojawia się na dole po każdej zmianie. Każdy wpis możesz też poprawić w historii produktu.

Wszystko działa bez internetu. Zmiany czekają w telefonie i wysyłają się same, gdy wróci zasięg.

## Kopia zapasowa

Dane są w dwóch miejscach: w telefonie i w Arkuszu. Dodatkową kopię zrobisz w Arkuszu:

- **Plik → Utwórz kopię** – druga wersja na Dysku Google,
- **Plik → Pobierz → Microsoft Excel** – plik na komputerze,
- **Plik → Historia zmian** – powrót do wcześniejszego stanu.

Nie zmieniaj danych w Arkuszu ręcznie, bo aplikacja tych zmian nie odczyta. Poprawiaj je w aplikacji.

**Nowy telefon:** otwórz na nim ten sam mail z linkiem. Aplikacja pobierze wszystko z Arkusza. Gdy nie masz już maila, wybierz w Arkuszu **Zakupy cykliczne → 2. Wyślij mi link do telefonu**.

## Zmiana klucza dostępu

Zrób to, gdy zgubisz telefon albo ktoś zobaczy maila z linkiem.

1. W Arkuszu wybierz **Zakupy cykliczne → Zmień klucz dostępu**. Stary klucz od razu przestaje działać.
2. Wybierz **2. Wyślij mi link do telefonu** i otwórz nowy link na telefonie.

## Aktualizacje

- **Pliki w folderze `docs`** – Claude wysyła je na GitHub, a telefon pobiera nową wersję sam. Zamknij i otwórz aplikację. Numer wersji jest na dole Ustawień.
- **Plik `google/Kod.gs`** – wklejasz go ręcznie:
  1. W edytorze Apps Script zamień całą zawartość na nową i naciśnij Ctrl+S.
  2. Wybierz **Wdróż → Zarządzaj wdrożeniami**, kliknij ołówek, w polu **Wersja** wybierz **Nowa wersja** i kliknij **Wdróż**.
  3. Nie wybieraj „Nowe wdrożenie”, bo zmieni się adres i telefon trzeba będzie łączyć od nowa.

## Gdy coś nie działa

| Co widzisz | Co zrobić |
|---|---|
| „Dane są tylko w tym telefonie” | Telefon nie jest połączony. Zrób krok 3. |
| „Klucz dostępu się zmienił” | W Ustawieniach odłącz telefon i otwórz nowy link z maila. |
| „Arkusz nie odpowiada” | Nic, aplikacja spróbuje ponownie. Zmiany czekają w telefonie. |
| „Skrypt zwrócił nieoczekiwaną odpowiedź” | Sprawdź we wdrożeniu, czy **Kto ma dostęp** to **Wszyscy**. |
| Mail z linkiem nie przyszedł | Sprawdź spam, a po 2 minutach odśwież adres `/exec`. |

## Dla ciekawych: co jest w folderze

- `docs` – aplikacja. Prognozę liczy `docs/js/prognoza.js`.
- `google/Kod.gs` – skrypt w Arkuszu.
- `test` – testy. Uruchom `python test/serwer.py` i otwórz <http://localhost:8766/test/>.

## Historia wersji

### 0.1 – 28.12.2026

Pierwsza wersja: produkty, „Kupione”, „Otwarte”, „Skończyło się”, prognoza, ekran główny, ręczny kod kreskowy, linki „Zamów” i „Porównaj ceny”, zapis w Arkuszu, praca bez internetu.
