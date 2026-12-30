# Zakupy cykliczne

Prywatna aplikacja na telefon, która liczy, kiedy skończy się karma, kreatyna czy filtr do ekspresu, i pokazuje, co kupić.

Wersja 0.5 (etap 5). Pełna specyfikacja i ustalenia są w pliku `SPEC.md`.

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
   - przy ostrzeżeniu, że aplikacja jest niezweryfikowana, sprawdź nazwę i kliknij **Otwórz aplikację Zakupy cykliczne** (to Twój prywatny skrypt),
   - zaznacz wszystkie uprawnienia (arkusze, wysyłanie e-maili, działanie pod Twoją nieobecność) i kliknij **Dalej**.
   - Jeśli zamiast nazwy widzisz „Projekt bez nazwy”, nie zatwierdzaj. Kliknij tytuł projektu w edytorze skryptu, wpisz „Zakupy cykliczne”, a w arkuszu wybierz **Plik → Utwórz kopię**. Dalej używaj tej kopii. Sama zmiana tytułu nie wystarcza, bo Google pamięta pierwszą nazwę.
8. Jeśli po zgodzie nic się nie stało, wybierz **1. Przygotuj arkusz** jeszcze raz. Zobaczysz komunikat „Gotowe”.

### Krok 3. Połączenie z telefonem

1. W edytorze Apps Script kliknij **Wdróż → Nowe wdrożenie**.
2. Kliknij koło zębate i wybierz **Aplikacja internetowa**.
3. Ustaw **Wykonaj jako: Ja** oraz **Kto ma dostęp: Każdy** (dawniej „Wszyscy”).
   „Każdy” oznacza tylko, że telefon może zapukać do skryptu. Bez tajnego klucza skrypt nic nie pokaże ani nie zapisze.
4. Kliknij **Wdróż**. Jeśli Google znów poprosi o zgodę, kliknij **Udziel dostępu** i zaznacz wszystkie uprawnienia. Potem otwórz adres, który kończy się na `/exec`.
5. Skrypt wyśle Ci maila „Zakupy cykliczne: połącz telefon”. Otwórz go **na telefonie** i dotknij **Połącz telefon**.
6. Aplikacja zapyta, czy połączyć się z arkuszem. Sprawdź nazwę i dotknij **Połącz**.

Nikomu nie przesyłaj tego maila, bo daje dostęp do Twoich danych.

### Krok 4. Ikona na ekranie telefonu

W Chrome na telefonie otwórz aplikację, potem **⋮ → Dodaj do ekranu głównego → Zainstaluj**.

## Jak używać

- **Kupione** – jedno dotknięcie, gdy kupisz. Strzałka obok pozwala wpisać liczbę opakowań, cenę, datę i sklep.
- **Stare już się skończyło** – gdy kupujesz przed końcem starego opakowania, nowe liczy się od końca starego. Dotknij tego przycisku, jeśli stare jest już puste.
- **Zamów razem** – pod „Kup teraz”. Pokazuje, co jeszcze zamówić w tym samym sklepie: to, co skończy się w ciągu 6 tygodni, i to, co nie ma prognozy.
- **Skończyło się** – na karcie produktu. Najbardziej poprawia prognozę.
- **Kupuję na zapas** – dla produktów, które leżą i czekają, jak karma. Zużycie liczy się wtedy od otwarcia.
- **Porównaj ceny** – otwiera Ceneo z wynikami dla nazwy produktu. Przycisk mają produkty z kodem kreskowym. Im dokładniejsza nazwa (marka, wielkość), tym trafniejsze wyniki.
- **Cofnij** – pojawia się na dole po każdej zmianie. Każdy wpis możesz też poprawić w historii produktu.

Wszystko działa bez internetu. Zmiany czekają w telefonie i wysyłają się same, gdy wróci zasięg.

## Dodawanie produktu

**Na ile starcza** – wybierz jedno z trzech:

- **Znam czas** – na przykład „8 tygodni”.
- **Znam dawkę** – wielkość opakowania i zużycie: dziennie, tygodniowo albo miesięcznie. Przykład: 100 tabletek, 2 tabletki tygodniowo.
- **Nie wiem** – na przykład kawa. Produkt trafia do „Bez prognozy”. Gdy opakowanie się skończy, kliknij „Skończyło się”. Od tej pory aplikacja sama liczy, na ile starcza.

**Co masz teraz** – wpisz, ile opakowań kupiłeś ostatnio, kiedy i za ile. Jeśli używasz opakowania od innego dnia niż dzień zakupu, podaj też tę datę. Pod spodem od razu widać, do kiedy starczy.

Przy produkcie, który już jest na liście, kolejne zakupy wpisujesz strzałką obok **Kupione**.

**Sklep** – po wklejeniu linku nazwa wpisuje się sama, na przykład `zooart.com.pl` to „Zooart”. Możesz ją zmienić, wpisać inną albo dotknąć jednego ze sklepów pod polem. Ta sama nazwa wpisana inaczej („zooart”, „zooart.pl”) zapisze się tak jak dotychczas. Przy „Kupione” podstawia się sklep z karty produktu, a gdy go nie ma – ten z ostatniego zakupu.

Gdy kupujesz kilka opakowań produktu, którego zużycia nie znasz, włącz **Kupuję na zapas**. Wtedy każde opakowanie liczy się osobno. Bez tego „Skończyło się” oznacza, że skończyły się wszystkie.

## Skaner kodów

Wybierz **Dodaj → Skanuj**. Przy pierwszym razie Chrome zapyta o zgodę na aparat i na przybliżanie. Zgódź się na oba.

- Trzymaj telefon 15–20 cm od produktu i przybliżaj przyciskiem **1× / 1,5× / 2× / 3×**, nie ręką.
- Stuknij obraz, żeby wyostrzyć w tym miejscu.
- Opakowanie z folii lekko przechyl, żeby odblask nie padał na kod.
- Jest ciemno? Włącz latarkę w prawym górnym rogu.
- W ramce musi zmieścić się cały kod, razem z białym marginesem. Przy dużym kodzie wybierz **1×** albo odsuń telefon. Po 4 sekundach aplikacja sama spróbuje z 1×.
- Kod się nie czyta? Dotknij **Zdjęcie kodu** i zrób zwykłe zdjęcie. Aplikacja odczyta kod ze zdjęcia, a samego zdjęcia nie zapisze.
- Możesz też dotknąć **Zmień obiektyw** i zostawić ten, z którym idzie najlepiej.
- Dalej nie działa? Zaraz po próbie wybierz **Ustawienia → Skaner kodów → Skopiuj raport** i wyślij go Claude'owi. Są w nim tylko dane o aparacie i przeglądarce.
- Kod możesz też wpisać ręcznie. Gdy jest pełny i poprawny, przyjmie się sam.

Po odczycie aplikacja szuka nazwy i wielkości opakowania:

1. Najpierw na liście leków z państwowego Rejestru Produktów Leczniczych, też weterynaryjnych. Lista jest częścią aplikacji, więc kod leku nigdzie nie jest wysyłany.
2. Potem w otwartych bazach: Open Food Facts, Open Pet Food Facts, Open Beauty Facts i Open Products Facts. Dostają tylko kod kreskowy.
3. Gdy nikt nie zna kodu, pojawia się przycisk **Szukaj w Google**. Otwiera wyniki dla tego kodu. Skopiuj z nich nazwę, wróć do aplikacji i wklej ją. Tak znajdziesz większość karm i suplementów.

Lista leków jest z dnia podanego na dole Ustawień. Gdy nowego leku na niej nie ma, poproś Claude'a o jej odświeżenie. Gdy produkt z tym kodem jest już na liście, aplikacja to powie.

## Zdjęcia

W formularzu produktu dotknij **Zrób zdjęcie** albo **Z galerii**. Zdjęcie jest tylko do podglądu. Aplikacja mocno je zmniejsza i usuwa ukryte dane, na przykład miejsce zrobienia.

Zdjęcia trafiają do Arkusza (karta „Zdjęcia”) dopiero ze skryptem `google/Kod.gs` w wersji 0.2. Ze starszym zostają w telefonie i czekają.

## Cotygodniowy mail

W każdą sobotę między 16:00 a 16:30 dostaniesz listę produktów, które się kończą: datę końca, ostatnią cenę i linki „Zamów” oraz „Porównaj ceny”. Są w nim też pytania „Otworzyłeś nowe?” i suma wydatków z ostatnich 4 tygodni. Gdy nic się nie kończy, przyjdzie krótka wiadomość, że nic nie musisz kupować.

Włączasz go raz, na komputerze:

1. W Arkuszu wybierz **Zakupy cykliczne → 3. Włącz cotygodniowy mail**.
2. Google poprosi o nową zgodę, bo skrypt ma działać sam w sobotę. Zaznacz wszystkie uprawnienia i zatwierdź.
3. Jeśli po zgodzie nic się nie stało, wybierz to polecenie jeszcze raz.
4. Kliknij **OK** albo wpisz inny adres. Od razu przyjdzie próbny mail.

- **Wyślij mi ją teraz** – w Ustawieniach aplikacji. To samo robi w Arkuszu polecenie „Wyślij cotygodniowy mail teraz”.
- **Wyłączenie** – w Arkuszu **Zakupy cykliczne → Wyłącz cotygodniowy mail**.
- Mail zna tylko to, co dotarło do Arkusza. Zmiany zrobione bez internetu dołączą, gdy telefon je wyśle.
- Lista obejmuje to samo, co „Kup teraz” i „Wkrótce” w aplikacji. Produkt z zapasem trafia do niej, gdy cały zapas skończy się w ciągu 2 tygodni.
- **Zamów razem** – gdy coś z listy kupujesz w sklepie, w którym masz też inne produkty, mail podpowie, co zamówić przy okazji: to, co skończy się w ciągu 6 tygodni (także produkty z zapasem), oraz to, co nie ma prognozy.
- Gdy w sobotę coś się nie uda, mail przyjdzie następnego dnia.

## Linki wpisane w Arkuszu

Link do sklepu możesz wkleić na komputerze, w karcie **Produkty**, w kolumnie **Link**. Aplikacja wczyta go, gdy ją otworzysz. Wyczyszczenie komórki usuwa link.

- Wklejaj cały adres strony, na przykład `https://sklep.pl/karma`. Zwykły tekst aplikacja pominie.
- To jedyna kolumna, którą aplikacja czyta z Arkusza. Resztę zmieniaj w aplikacji.
- Jeśli ten sam link zmienisz też w telefonie, wygra ten z telefonu.

## Wydatki

Zakładka **Wydatki** pokazuje sumę z miesiąca, kategorie i porównanie z poprzednimi miesiącami. Dotknij słupka, żeby zobaczyć inny miesiąc.

Liczą się tylko zakupy z ceną. Pod kategoriami jest lista zakupów z miesiąca. Dotknij zakupu, żeby dopisać albo poprawić cenę. Usunięcie produktu usuwa też jego wydatki.

## Dodaj historię

Gdy pamiętasz daty wcześniejszych zakupów, wpisz je. Prognoza od razu będzie dokładniejsza. Przycisk **Dodaj historię** jest przy dodawaniu produktu i na jego karcie, obok nagłówka „Historia”.

- **Daty zakupów** – wpisz kolejne daty, razem z ostatnią. Aplikacja liczy odstępy między nimi.
- **Od – do** – wpisz, kiedy opakowanie było otwarte i kiedy się skończyło. Przy tym, którego używasz teraz, drugą datę zostaw pustą.

Daty, które już są w historii, nie dopiszą się drugi raz.

## Import z maili i sklepów

Zamiast przepisywać daty, możesz użyć maili z potwierdzeniem zamówienia albo historii zamówień ze sklepu.

1. Wybierz **Ustawienia → Import historii** i dotknij **Skopiuj prompt dla Claude'a**.
2. Otwórz Claude'a, wklej prompt, a pod nim maile lub historię zamówień. Wyślij.
3. Skopiuj odpowiedź, wróć do aplikacji, wklej ją i dotknij **Pokaż podgląd**.
4. Sprawdź listę. Przy każdym produkcie wybierz, czy to nowy produkt, czy jeden z Twoich. Odznacz zakupy, których nie chcesz.
5. Dotknij **Zapisz**. Dopiero wtedy dane trafiają do aplikacji. Pomyłkę cofniesz przyciskiem **Cofnij** na dole.

Aplikacja sama odznacza zakupy, które wyglądają na już zapisane: z tego samego dnia albo różniące się najwyżej o 4 dni (data zamówienia i data dostawy). Jeśli to jednak osobny zakup, zaznacz go.

Prompt zawiera nazwy Twoich produktów, żeby zakupy od razu do nich pasowały.

### Format importu

Listę możesz też napisać sam. Jedna linia to jeden zakup, pola oddziela średnik:

```
data;produkt;ile;cena;sklep;opakowanie;kod
2026-08-01;Kreatyna OstroVit;1;49,90;Allegro;500 g;
2026-09-29;Karma Brit Care Medium Adult;2;189,50;Zooplus;12 kg;
```

Wymagane są tylko data i produkt. Cena jest za jedno opakowanie. Linie zaczynające się od `#` to uwagi, aplikacja je pokaże, ale nie zapisze.

## Excel i kopia zapasowa

Dane są w dwóch miejscach: w telefonie i w Arkuszu. Trzecią kopią jest plik Excela.

### Eksport

Wybierz **Ustawienia → Excel i kopia danych → Eksportuj do Excela**. Plik `zakupy-cykliczne-RRRR-MM-DD.xlsx` trafi do folderu Pobrane w telefonie. Ma cztery karty:

- **Produkty** – zużycie, prognoza, zapas, ostatnia cena, link i notatka,
- **Zakupy** – data, liczba opakowań, ceny i sklep,
- **Cykle zużycia** – od kiedy do kiedy starczyło opakowanie. „Potwierdzony” koniec jest z Twoich kliknięć, „z prognozy” wyliczyła aplikacja,
- **Wydatki** – kwoty w miesiącach i kategoriach.

Piąta karta, „Kopia danych”, jest ukryta. Aplikacja odtwarza z niej dane razem ze zdjęciami, więc jej nie usuwaj. W pliku nie ma klucza dostępu ani adresu skryptu.

### Odtworzenie danych

1. Wybierz **Ustawienia → Excel i kopia danych → Odtwórz z pliku** i wskaż plik.
2. Aplikacja pokaże, czego brakuje w telefonie, co zostało w nim usunięte i co się różni.
3. Zaznacz, co przywrócić, i dotknij **Przywróć zaznaczone**. Pomyłkę cofniesz przyciskiem „Cofnij”.

- To, czego brakuje, jest zaznaczone od razu. Usunięte i różniące się zaznaczasz samodzielnie.
- Produkty dodane po zrobieniu kopii zostają.
- Zmiany w czterech widocznych kartach nie wracają do aplikacji. Liczy się tylko ukryta karta.
- Tak samo wczytasz plik pobrany z Arkusza: **Plik → Pobierz → Microsoft Excel**.

### Kopie w Arkuszu

- **Plik → Utwórz kopię** – druga wersja na Dysku Google,
- **Plik → Historia zmian** – powrót do wcześniejszego stanu.

Nie zmieniaj danych w Arkuszu ręcznie, bo aplikacja tych zmian nie odczyta. Poprawiaj je w aplikacji. Wyjątkiem jest kolumna **Link** w karcie „Produkty”.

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
| „Skrypt zwrócił nieoczekiwaną odpowiedź” | Sprawdź we wdrożeniu, czy **Kto ma dostęp** to **Każdy**. |
| „Zdjęcia są na razie tylko w telefonie” | Wklej w Arkuszu nowy `Kod.gs` (część „Aktualizacje”). |
| „Brak zgody na aparat” | W Chrome stuknij ikonę obok adresu strony → **Uprawnienia** → włącz aparat. W zainstalowanej aplikacji przytrzymaj jej ikonę → **Informacje → Uprawnienia**. |
| „Czytnik kodów się nie uruchomił” | Sprawdź internet i spróbuj ponownie albo wpisz kod ręcznie. |
| „Tych linii nie umiem odczytać” | Reszta zapisze się normalnie. Poprawisz te linie po dotknięciu **Wróć do wklejonego tekstu**. |
| „Za mało dat na prognozę” | Potrzebne są co najmniej 2 zakupy. Zapisz, a potem wpisz w produkcie, na ile zwykle starcza. |
| Cotygodniowy mail nie przyszedł | Sprawdź spam. W Ustawieniach aplikacji zobacz, czy mail jest włączony, i dotknij **Wyślij mi ją teraz**. Jeśli to nie pomoże, w Arkuszu wybierz **3. Włącz cotygodniowy mail** jeszcze raz. |
| „W tym pliku nie ma kopii danych” | Wybierz plik z przycisku „Eksportuj do Excela” albo Arkusz pobrany jako Excel. Ukryta karta „Kopia danych” musi zostać w pliku. |
| Link wpisany w Arkuszu nie pojawia się w aplikacji | Otwórz aplikację ponownie. Sprawdź, czy to pełny adres i czy w Arkuszu jest `Kod.gs` w wersji 0.4 lub nowszej, wdrożony jako **Nowa wersja**. |
| Mail z linkiem nie przyszedł | Sprawdź spam, a po 2 minutach odśwież adres `/exec`. |

## Widżet i powiadomienia: co można dodać później

Teraz ich nie ma. Porównanie możliwości jest w `SPEC.md`, w części „Propozycja na później”.

## Dla ciekawych: co jest w folderze

- `docs` – aplikacja. Prognozę liczy `docs/js/prognoza.js`.
- `docs/js/zxing` – zapasowy czytnik kodów ZXing (gotowa biblioteka, licencje w `LICENCJE.txt`).
- `google/Kod.gs` – skrypt w Arkuszu. Na jego końcu jest kopia `prognoza.js`, żeby mail liczył to samo co aplikacja. Testy sprawdzają, czy kopia jest aktualna.
- `test` – testy. Uruchom `python test/serwer.py` i otwórz <http://localhost:8766/test/>. Testy aplikacji, historii, kopii, maila i skanera włącza się w konsoli, opis jest na początku plików `testy-aplikacji.js`, `testy-historii.js`, `testy-maila.js`, `testy-sklepow.js` i `testy-skanera.js`.

## Historia wersji

### 0.8 – 30.12.2026

- Nazwa, moc i liczba tabletek leku po zeskanowaniu kodu, z Rejestru Produktów Leczniczych.
- Przycisk „Szukaj w Google”, gdy żadna baza nie zna kodu.
- `Kod.gs` bez zmian, zostaje wersja 0.5.

### 0.7 – 29.12.2026

- „Zamów razem” także w aplikacji, pod „Kup teraz”.
- `Kod.gs` bez zmian, zostaje wersja 0.5.

### 0.6 – 29.12.2026

- Sklep wybierasz z listy użytych albo wpisujesz nowy. Nazwa podpowiada się z linku.
- Produkty, które mają link, a nie mają sklepu, dostają go same przy pierwszym otwarciu (z „Cofnij”).
- Mail podpowiada, co zamówić razem w jednym sklepie.
- Mail obejmuje też produkty z zapasem, który skończy się w ciągu 2 tygodni. Wcześniej przypomnienie mogło przyjść po czasie.
- Do wklejenia: `google/Kod.gs` (wersja 0.5). Bez tego mail przychodzi jak dotąd, tylko bez podpowiedzi i bez kończących się zapasów.

### 0.5 – 28.12.2026

- Eksport do Excela: produkty, zakupy, cykle zużycia i wydatki.
- Odtwarzanie danych z tego pliku albo z Arkusza pobranego jako Excel, z podglądem i cofnięciem.
- `Kod.gs` bez zmian, zostaje wersja 0.4.

### 0.4 – 28.12.2026

- Cotygodniowy mail w soboty po 16:00: co się kończy, pytania o otwarcie i wydatki z 4 tygodni.
- Zakładka „Wydatki”: miesiące, kategorie i zakupy bez ceny do uzupełnienia.
- Linki do sklepów można wpisywać w Arkuszu, w kolumnie „Link”.
- Do wklejenia: `google/Kod.gs`. Bez tego nie działa mail ani linki z Arkusza. Reszta działa.

### 0.3.2 – 28.12.2026

- Nowy produkt: liczba kupionych opakowań, cena i data zakupu, z podglądem, do kiedy starczą.
- Zużycie dziennie, tygodniowo albo miesięcznie.
- Opcja „Nie wiem”, gdy nie znasz ani czasu, ani dawki.
- Opakowanie w tabletkach od razu ustawia dawkę w tabletkach.
- Zniknęło pole „Ile nieotwartych leży w zapasie”. Zapas wynika teraz z liczby kupionych opakowań, a poprawisz go przyciskiem „Popraw zapas”.
- Do wklejenia: `google/Kod.gs`. Bez tego kolumna „Zużycie” w Arkuszu pokaże „dziennie” także przy dawce tygodniowej. Prognoza w aplikacji jest poprawna i bez tego.

### 0.3.1 – 28.12.2026

- Skaner: gdy czytnik wbudowany w telefon nic nie znajduje albo nie odpowiada, po chwili pomaga mu ZXing. Wcześniej skaner mógł tak czekać bez końca.
- Skaner nie czeka już na ustawienie ostrości, przybliżenia ani blokady ekranu, bo część telefonów na to nie odpowiada.
- Nowy przycisk „Zdjęcie kodu”, podpowiedzi, gdy kod się nie czyta, i komunikat, gdy w ramce jest inny rodzaj kodu, np. QR.
- Lepszy odczyt kodów trzymanych krzywo.
- „Skopiuj raport” w Ustawieniach, gdyby skaner nadal sprawiał kłopot.
- Plik `google/Kod.gs` się nie zmienił.

### 0.3 – 28.12.2026

- „Dodaj historię” przy nowym produkcie i na jego karcie: daty zakupów albo pary „od – do”.
- Import zakupów z maili i historii zamówień: prompt dla Claude'a, podgląd i zapis po Twojej zgodzie.
- Prognoza lepiej rozumie daty z historii. Otwarcie kilka dni po zakupie nie liczy się jako bardzo krótki cykl.
- Plik `google/Kod.gs` się nie zmienił.

### 0.2 – 28.12.2026

- Skaner kodów EAN-13, EAN-8, UPC-A i UPC-E.
- Nazwa i wielkość opakowania z czterech otwartych baz.
- Zdjęcia produktów.
- „Porównaj ceny” szuka w Ceneo po nazwie, bo po samym kodzie Ceneo niczego nie znajduje.
- Poprawka: wpis zrobiony tuż po powrocie do aplikacji mógł zniknąć z ekranu do następnego otwarcia.
- Do wklejenia: `google/Kod.gs` (zdjęcia w Arkuszu). Bez tego reszta też działa.

### 0.1 – 28.12.2026

Pierwsza wersja: produkty, „Kupione”, „Otwarte”, „Skończyło się”, prognoza, ekran główny, ręczny kod kreskowy, linki „Zamów” i „Porównaj ceny”, zapis w Arkuszu, praca bez internetu.
