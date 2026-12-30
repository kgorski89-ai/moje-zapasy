# Aplikacja „Zakupy cykliczne” – specyfikacja

Pierwsza część pliku to ustalenia podjęte po przeczytaniu specyfikacji. Gdy różnią się od tekstu poniżej, obowiązują ustalenia.

## Ustalenia (28.12.2026)

1. **Architektura:** wariant A – PWA na GitHub Pages, dane w Arkuszu Google, zaplecze w Apps Script (`doPost`), dostęp przez tajny klucz.
2. **Wcześniejszy zakup produktu bez zapasu:** gdy kliknę „Kupione” przed przewidywanym końcem starego opakowania, nowe liczy się od tego przewidywanego końca, a nie od dnia zakupu. Taki skrócony cykl nie wpływa na naukę prognozy. Jeśli stare naprawdę się skończyło, wybieram „Stare już się skończyło”.
3. **Testy:** Node.js nie jest instalowany, więc testy z pkt 8 (Puppeteer, udawany aparat) nie są robione. Logikę i ekrany Claude sprawdza w przeglądarce, aparat i skaner testuję sam na telefonie.
4. **Dni do końca** liczą się razem z zapasem. Produkt z opakowaniem w zapasie nie jest „kup teraz”. Do maila trafia (zmiana z 29.12.2026), gdy cały zapas skończy się w ciągu 14 dni: mail jest raz w tygodniu, a puszka karmy starcza na 3 dni, więc przypomnienie przychodziło po czasie.
5. **Mail** obejmuje też produkty już skończone oraz te, które są w swoim oknie przypomnienia dłuższym niż 14 dni.
6. **Cena** jest za jedno opakowanie. Sumę liczy aplikacja.
7. **Zmiana dawki:** wcześniejsza historia jest przeliczana na nową dawkę.
8. **Automatyczne otwarcie bez potwierdzenia** nie jest samo w sobie danymi do nauki prognozy.
9. **Godzina maila:** wyzwalacz Apps Script ma dokładność ±15 minut, więc okno to 16:00–16:30.
10. **Klucze i hasła:** we właściwościach skryptu Google (odpowiednik zmiennych środowiskowych) i w pamięci telefonu, nigdy w repozytorium.
11. **Ceneo:** wyszukiwanie po samym kodzie EAN nie działa po stronie Ceneo (sprawdzone 28.12.2026: 12 kodów popularnych produktów, zawsze „Brak wyników”). Przycisk „Porównaj ceny” szuka więc po nazwie produktu. Nadal mają go tylko produkty z kodem.
12. **Zdjęcia** są zmniejszane do ok. 30 KB i trafiają do Arkusza jako tekst w jednej komórce, bez osobnego miejsca na pliki.
13. **Testy skanera** działają bez Node.js: w przeglądarce, na udawanym aparacie. Prawdziwy aparat testuję sam na telefonie.
14. **Format importu:** `data;produkt;ile;cena;sklep;opakowanie;kod`, jedna linia na zakup, wymagane tylko data i produkt. Linie od `#` to uwagi.
15. **Daty z historii:** sama data zakupu nie mówi, kiedy opakowanie otwarto. Dlatego otwarcie lub kolejny zakup krótko po niej (do połowy lub ćwierci zwykłego cyklu) nie zamyka cyklu.
16. **Podobny zakup w imporcie:** gdy w aplikacji jest już zakup z tego samego dnia albo do 4 dni obok, podgląd go odznacza, a ja mogę go zaznaczyć.
17. **Skaner:** czytnik wbudowany w Androida potrafi bez błędu odpowiadać „brak kodów”, gdy moduł Google nie jest gotowy. Dlatego po ok. 1 s zawsze dołącza ZXing, a żadna prośba do aparatu nie może wstrzymać czytania. Zapasowa droga to zdjęcie kodu.
18. **Dawka** może być dzienna, tygodniowa albo miesięczna (miesiąc = 365/12 dnia). Zmiana okresu to zmiana dawki, więc działa od wybranego dnia.
19. **„Nie wiem”:** produkt bez czasu i bez dawki jest dozwolony. Prognoza powstaje po pierwszym zakończonym cyklu.
20. **Zakup przy dodawaniu produktu** zapisuje się jak zwykłe „Kupione” (z ceną, więc wejdzie do wydatków). Data „od kiedy używasz” późniejsza niż zakup przesuwa początek zużycia i nie jest cyklem do nauki.
21. **Wyzwalacz maila** działa codziennie po 16:00, a skrypt wysyła mail tylko w sobotę. Dokładność 15 minut Google podaje dla wyzwalacza codziennego. Gdy sobotnia wysyłka zawiedzie, skrypt ponawia ją następnego dnia.
22. **Mail i aplikacja liczą to samo:** `google/Kod.gs` kończy się dokładną kopią `docs/js/prognoza.js`. Po zmianie prognozy trzeba odświeżyć kopię, pilnuje tego test.
23. **Linki z Arkusza:** kolumna „Link” w karcie „Produkty” jest jedyną, którą aplikacja czyta z Arkusza. Pusta komórka usuwa link. Gdy link zmieniono też w telefonie, wygrywa telefon.
24. **Wydatki** liczą się z zakupów z ceną, według daty zakupu. „Ostatnie 4 tygodnie” to 28 dni razem z dniem wysłania maila. Usunięty produkt znika też z wydatków.
25. **Plik Excela** robi sama aplikacja, bez dodatkowych bibliotek i bez internetu. Odtwarzanie czyta tylko ukrytą kartę „Kopia danych” (pełne dane, zdjęcia podzielone na kilka komórek). Klucz i adres skryptu nigdy do niego nie trafiają.
26. **Odtwarzanie niczego nie usuwa.** Bez zaznaczenia dopisuje tylko to, czego brakuje. Usunięte i zmienione po zrobieniu kopii wymagają osobnej zgody.
27. **Nazwa sklepu z linku (29.12.2026)** powstaje z samego adresu, bez internetu: `sklep.sfd.pl` to „SFD”. Gdy inny produkt ma link do tej samej strony, obowiązuje jego nazwa. Nazwy wpisanej ręcznie link nie zmienia.
28. **Ten sam sklep** rozpoznaje się bez wielkości liter, spacji, ogonków i końcówki adresu. Zapisuje się pisownia używana najczęściej, także przy imporcie.
29. **Sklep produktu** to ten z karty, a gdy go nie ma – z linku, na końcu z ostatniego zakupu. Zakup w innym sklepie nie zmienia karty.
30. **„Zamów razem”** jest w mailu i w aplikacji, pod „Kup teraz”. W mailu pojawia się dla sklepu, z którego coś jest na liście, a w aplikacji dla sklepu, z którego coś jest w „Kup teraz”. Dorzuca produkty kończące się w ciągu 6 tygodni (także te z zapasem) i wymienia te bez prognozy. Powód: w Zooart dostawa jest darmowa od 99 zł, więc drobiazgi opłaca się dokładać do karmy.
31. **Nazwa po kodzie (30.12.2026):** kolejność to lista leków, otwarte bazy, a na końcu przycisk „Szukaj w Google”. Powód: otwarte bazy znały 3 z 14 moich kodów, rejestr leków wszystkie leki, a Google wszystkie pozostałe produkty.
32. **Lista leków** to wyciąg z Rejestru Produktów Leczniczych (dane.gov.pl, zbiór 397, CC BY 4.0): kod, nazwa z mocą, opakowanie. Leży w `docs/leki`, bo rejestru nie da się pytać o pojedynczy kod z telefonu. Kod leku nie wychodzi więc z telefonu. Postać leku jest w nazwie tylko wtedy, gdy ta sama nazwa i moc ma ich kilka.
33. **Odrzucone źródła nazw (sprawdzone 30.12.2026):** Allegro (regulamin REST API, art. 2 i 4.1, dopuszcza tylko aplikacje wspierające transakcje na Allegro), katalog GS1 eProdukty (wymaga konta), UPCitemdb (nie zna polskich karm i suplementów, blokuje zapytania z obcych stron).

### Etapy

1. Produkty, „Kupione”, prognoza, ekran główny, zapis do Arkusza.
2. Skaner kodów, nazwy z otwartych baz, zdjęcia.
3. „Dodaj historię” i import tekstu.
4. Cotygodniowy mail i wydatki.
5. Eksport i import Excela, propozycja widżetu i powiadomień.

---

## Zadanie

Zbuduj dla mnie prywatną aplikację webową (PWA, interfejs po polsku), która pilnuje domowych zakupów cyklicznych. Aplikacja ma przewidywać, kiedy skończy się każdy produkt, przypominać mi o zakupie z wyprzedzeniem i raz w tygodniu wysyłać mi maila z listą rzeczy do kupienia.

Jestem jedynym użytkownikiem. Korzystam głównie z telefonu z Androidem (Chrome), czasem z komputera.

Nie jestem programistą. Każdą rzecz, którą muszę zrobić sam (założenie konta, skopiowanie klucza, wdrożenie, ustawienia), opisz krok po kroku, prostym językiem.

## Jak pracujemy

1. Najpierw przeczytaj całą specyfikację. Jeśli coś jest niejasne albo sprzeczne – zapytaj, zanim zaczniesz.
2. Zaproponuj architekturę w 2 wariantach, z rekomendacją i krótkim uzasadnieniem. Kryteria:
   - darmowe plany usług (lub koszt bliski zera),
   - jak najmniej kont i usług do założenia,
   - dane dostępne tylko dla mnie (logowanie),
   - łatwe utrzymanie przez osobę nietechniczną,
   - dobre działanie w Chrome na Androidzie (instalacja na ekranie głównym, aparat do skanowania kodów),
   - możliwość wysłania maila według harmonogramu.

   Mam już działający zestaw z mojej aplikacji „Biblioteczka” (skaner książek): PWA na GitHub Pages + Arkusz Google z Apps Script (`doPost`) jako zaplecze, dostęp przez tajny klucz zapisany w pamięci telefonu (z opcją „Zmień klucz dostępu”). Znam go, więc rozważ go jako pierwszy wariant – Apps Script może też wysyłać cotygodniowego maila. Jeśli wyzwalacz Apps Script nie gwarantuje dokładnej godziny (np. uruchamia się w oknie 16:00–17:00), napisz mi o tym. Drugi kierunek do porównania: PWA na darmowym hostingu + Supabase (baza, logowanie, zdjęcia, harmonogram) + usługa mailowa. Możesz zaproponować coś lepszego. Poczekaj na moją akceptację, zanim zaczniesz pisać kod.
3. Buduj etapami: najpierw wersja podstawowa (produkty, „Kupione”, prognoza, lista na ekranie głównym), potem reszta. Po każdym etapie napisz, jak to przetestować na telefonie.
4. Zapisz tę specyfikację w repozytorium jako `SPEC.md`. Prowadź `README.md` po polsku: jak uruchomić, wdrożyć, zrobić kopię zapasową.
5. Klucze i hasła trzymaj wyłącznie w zmiennych środowiskowych, nigdy w repozytorium.
6. Nie wykonuj operacji nieodwracalnych (usuwanie plików lub danych, czyszczenie bazy, nadpisywanie historii w git, force push) bez mojej wyraźnej zgody. Nie usuwaj żadnych plików.
7. Napisz testy jednostkowe dla logiki prognozy (scenariusze na końcu dokumentu).
8. Zanim oddasz mi wersję, przetestuj ją w przeglądarce end-to-end: Chrome bez ekranu (np. Puppeteer) z udawanym aparatem – plik wideo z kodem kreskowym (`--use-fake-device-for-media-stream`, `--use-file-for-fake-video-capture`) i podstawionymi możliwościami telefonu (zoom, tryby ostrości, latarka, kilka tylnych obiektywów, telefon bez zoomu i odmowa zgody na zoom). Tak testowaliśmy Biblioteczkę i to się sprawdziło.
9. Numeruj wersje. Przy każdej aktualizacji napisz, co się zmieniło i dlaczego, oraz które pliki mam podmienić – jeśli zmieniła się tylko część plików, wymień tylko je.
10. W tekstach po polsku używaj półpauzy (–), nigdy długiej pauzy (znak U+2014).

## Co kupuję (przykłady)

Karma dla psa, suplementy i leki dla psa, suplementy dla domowników, kreatyna i odżywki białkowe, filtr, tabletki i odkamieniacz do ekspresu, chemia do łazienki. Kupuję głównie przez internet, czasem w sklepach stacjonarnych. Gdzie kupić – wiem sam; aplikacja ma mi tylko przypomnieć.

## Funkcje

### 1. Produkty

Dodawanie z kodem kreskowym (EAN):

- skan aparatem telefonu (szczegóły w części „Skaner kodów” niżej); kod można też wpisać ręcznie,
- po zeskanowaniu spróbuj pobrać nazwę produktu z otwartych baz (np. Open Food Facts, Open Pet Food Facts, Open Beauty Facts, Open Products Facts – sprawdź, które API działają); jeśli nie ma wyniku, wpisuję nazwę ręcznie.

#### Skaner kodów – sprawdzone rozwiązania z Biblioteczki

W Biblioteczce skaner poprawialiśmy kilka razy. Problem był taki: z bliska aparat nie łapał ostrości, a z odległości, w której obraz jest ostry, kod był za mały; do tego pojedyncze odczyty z nieostrych klatek dawały błędne numery. Zastosuj od razu wszystko, co wtedy pomogło:

- **Rozdzielczość:** proś o 1920×1080 (nie 1280×720) – małe kody mają więcej szczegółów.
- **Przybliżenie:** otwieraj aparat z `zoom: true` w `getUserMedia`, żeby Chrome zapytał o zgodę na sterowanie przybliżeniem; gdy zgody nie ma albo telefon nie obsługuje zoomu – druga próba bez zoomu, aparat i tak ma się włączyć. Przyciski 1× / 1,5× / 2× / 3× w rogu podglądu (tylko poziomy, które telefon obsługuje, wg `getCapabilities().zoom`), domyślnie 2×, wybór zapamiętany. Wskazówka na ekranie: „Trzymaj telefon ok. 15–20 cm od produktu i przybliżaj przyciskiem, nie ręką”. Bez zoomu: przyciski ukryte, wskazówka o stuknięciu.
- **Ostrość:** domyślnie `focusMode: 'continuous'`. Stuknięcie w podgląd = wyostrzenie w tym punkcie (`pointsOfInterest` + `focusMode: 'single-shot'`, po ok. 2,5 s powrót do trybu ciągłego), z kółkiem w miejscu stuknięcia. Przelicz punkt stuknięcia na współrzędne klatki – podgląd jest kadrowany (`object-fit: cover`).
- **Wybór obiektywu:** jeśli telefon ma kilka tylnych aparatów (`enumerateDevices`), pokaż przycisk przełączania z komunikatem „Obiektyw 2 z 3 – zostaw ten, z którym kody czytają się najlepiej”. Zapamiętaj wybrany `deviceId`; gdy tego obiektywu już nie ma – wróć do zwykłego tylnego aparatu.
- **Latarka** – przycisk, gdy telefon ją obsługuje (`torch`).
- **Potwierdzenie odczytu:** kod jest przyjmowany dopiero po dwóch takich samych odczytach w ciągu ok. 1,5 s – pojedyncze błędne odczyty odpadają. Ten sam kod w kadrze przez kolejne ok. 4 s nie dodaje się ponownie.
- **Czytnik kodów** – do wyboru w ustawieniach:
  - „Automatycznie – wbudowany w telefon” (`BarcodeDetector`, gdy obsługuje potrzebne formaty),
  - „ZXing (WebAssembly) – spróbuj, gdy kody czytają się źle” (np. polyfill `barcode-detector` oparty na zxing-wasm); używany też automatycznie, gdy telefon nie ma wbudowanego czytnika,
  - przy starcie „rozgrzej” WebAssembly (próbny odczyt pustego obrazu), żeby pierwszy kod nie czekał,
  - komunikat, gdy czytnik się nie uruchomi (np. brak internetu przy pierwszym uruchomieniu): „Wpisz kod ręcznie”.
- **Pętla odczytu:** bez przerw, klatka po klatce (`requestVideoFrameCallback`, gdy dostępne), na przemian cała klatka i środek kadru (ramka z zapasem) w pełnej rozdzielczości aparatu – mały kod zajmuje wtedy większą część obrazu, który dostaje czytnik. Canvas z `willReadFrequently: true`.
- **Formaty:** w Biblioteczce wystarczał EAN-13 (ISBN). Tu produkty, więc obsłuż EAN-13, EAN-8, UPC-A i UPC-E i sprawdzaj cyfrę kontrolną.
- **Ręczne wpisanie kodu:** gdy wpiszę pełną liczbę cyfr i cyfra kontrolna się zgadza – kod przyjmuje się sam, bez przycisku; gdy się nie zgadza – pole lekko się trzęsie i pojawia się komunikat „Ostatnia cyfra się nie zgadza – sprawdź numer”.
- **Wygoda:** ekran nie gaśnie podczas skanowania (Wake Lock), opcjonalna wibracja i dźwięk po odczycie, aparat wyłącza się, gdy aplikacja idzie w tło, i wraca po powrocie.
- **Wskazówka w instrukcji:** przy foliowanych opakowaniach lekko przechyl produkt, żeby odblask nie padał na kod.

**Zapisy w tle:** w Biblioteczce zapis do arkusza blokował ekran – pomogła kolejka w tle (do 2 zapisów naraz, poprawki i usuwanie przed nowymi wpisami, ponawianie po błędzie sieci, kolejka zachowana po zamknięciu aplikacji). Zrób tak od początku: kliknięcie „Kupione” ma działać natychmiast, nawet przy słabym internecie.

Dodawanie bez kodu kreskowego:

- nazwa + opcjonalne zdjęcie zrobione telefonem,
- zdjęcie służy tylko do podglądu – bez rozpoznawania przez AI,
- taki produkt nie ma przycisku porównania cen.

Pola produktu:

- nazwa (wymagana), kategoria, zdjęcie (opcjonalnie), EAN (opcjonalnie),
- wielkość opakowania + jednostka,
- sklep (tekst, opcjonalnie) i link do produktu w ulubionym sklepie (opcjonalnie),
- „Przypomnij X dni przed końcem” – domyślnie 7, do zmiany przy każdym produkcie,
- przełącznik „Kupuję na zapas” (opis w pkt 3),
- tryb liczenia zużycia (pkt 2),
- „Zwykle starcza na…” – mój szacunek na start,
- notatka (wolny tekst).

Kategorie domyślne (edytowalne): Pies, Suplementy, Sport, Ekspres, Chemia, Inne. Jednostki: g, kg, ml, l, szt., tabletki, porcje (z przeliczaniem g↔kg i ml↔l).

### 2. Liczenie zużycia – dwa tryby, do wyboru przy każdym produkcie

- **Czas:** opakowanie starcza na N dni lub tygodni.
- **Dawka:** dzienne zużycie (np. 250 g dziennie) + wielkość opakowania → liczba dni = wielkość ÷ dawka. Zmiana dawki przelicza prognozę od dnia zmiany.

Skąd brać prognozę:

- na start – z pola „Zwykle starcza na…” albo z dawki,
- gdy są co najmniej 2 zakończone cykle – z historii (np. średnia z ostatnich 3–5 cykli, nowsze ważniejsze),
- przy produkcie pokaż źródło prognozy, np. „na podstawie 4 ostatnich cykli” albo „z Twojego szacunku”,
- opcja „Zawsze używaj mojego szacunku” (wyłącza uczenie z historii dla danego produktu).

### 3. Zdarzenia: Kupione / Otwarte / Skończyło się

Każdy zakup ma: datę (domyślnie dziś, z możliwością wpisania wcześniejszej), liczbę opakowań, cenę (opcjonalnie), sklep (opcjonalnie).

**Produkt bez zapasu** (przełącznik wyłączony, np. kreatyna, odkamieniacz):

- „Kupione” = od tego dnia liczy się zużycie nowego opakowania. Jedno kliknięcie.

**Produkt na zapas** (przełącznik włączony, np. karma):

- „Kupione” dopisuje opakowania do zapasu („w zapasie: 1”),
- zużycie liczy się od otwarcia,
- gdy minie przewidywany koniec otwartego opakowania, a w zapasie coś jest, aplikacja automatycznie przyjmuje, że otworzyłem następne w dniu przewidywanego końca, i pokazuje prośbę o potwierdzenie: „Otworzyłeś nowy worek karmy?” – mogę potwierdzić albo poprawić datę,
- mogę też ręcznie kliknąć „Otwarte” z wybraną datą.

**„Skończyło się”** – ręczne zamknięcie cyklu z prawdziwą datą (najlepsze dane do nauki prognozy).

**Kiedy przypominać o zakupie:** gdy zapas wynosi 0, a do przewidywanego końca otwartego opakowania zostało tyle dni, ile ustawiono w „Przypomnij X dni przed końcem”, albo mniej.

### 4. Dane historyczne

- Przy dodawaniu produktu i później w jego karcie – przycisk „Dodaj historię”:
  - pary dat „kupione/otwarte – skończyło się”,
  - albo same daty zakupów (wtedy cykl = odstęp między kolejnymi zakupami).
- Import tekstu z maili i historii zamówień w sklepach – bez API AI:
  - zdefiniuj prosty format tekstowy/CSV do importu historii,
  - dodaj przycisk „Skopiuj prompt dla Claude'a”, który kopiuje instrukcję: jak zamienić wklejony nieuporządkowany tekst (maile z potwierdzeniem, historia zamówień) na ten format,
  - wynik wklejam z powrotem do aplikacji; przed zapisaniem pokaż podgląd do akceptacji.

### 5. Ekran główny – „Kończy się”

- Lista produktów posortowana według liczby dni do końca.
- Statusy kolorem: czerwony – „kup teraz” (w oknie przypomnienia), żółty – „wkrótce” (do 14 dni), zielony – reszta.
- Na górze prośby o potwierdzenie otwarcia (pkt 3).
- Przy każdej pozycji duży przycisk „Kupione” (jedno kliknięcie; po rozwinięciu: liczba opakowań, cena, data, sklep).
- Przy produktach z EAN: przycisk „Porównaj ceny”, który otwiera wyszukiwanie w Ceneo po kodzie EAN (sprawdź poprawny format adresu), a obok ostatnia cena, np. „ostatnio 189 zł (12.11)”.
- Przy produktach z zapisanym linkiem: przycisk „Zamów”, który otwiera stronę produktu w sklepie.
- Ekran ma działać szybko i wygodnie jedną ręką na telefonie, jak widżet. Aplikacja ma się instalować na ekranie głównym Androida jako PWA (ikona, pełny ekran).

### 6. Wydatki

- Zapis ceny przy każdym zakupie (opcjonalny).
- Prosty widok: suma wydatków w miesiącu, w podziale na kategorie, z porównaniem do poprzednich miesięcy.

### 7. Cotygodniowy mail

- Każda sobota o 16:00 czasu polskiego (strefa Europe/Warsaw, z uwzględnieniem zmiany czasu).
- Na mój adres (ustawiany w konfiguracji).
- Treść:
  - produkty, które skończą się w ciągu 14 dni: nazwa, przewidywana data końca, ile dni zostało, ostatnia cena, link „Zamów” i link „Porównaj ceny” (jeśli są),
  - prośby o potwierdzenie otwarcia, które czekają,
  - na dole: suma wydatków z ostatnich 4 tygodni,
  - link do aplikacji.
- Jeśli nic się nie kończy – krótki mail „W tym tygodniu nic nie musisz kupować” (potwierdza, że system działa).

### 8. Eksport i kopia zapasowa

- Przycisk „Eksportuj do Excela” (.xlsx): produkty, zakupy, cykle zużycia, wydatki.
- Mile widziane: import z tego samego pliku (odtworzenie danych).

### 9. Prywatność i bezpieczeństwo

- Dostęp tylko dla mnie – logowanie albo tajny klucz jak w Biblioteczce (z możliwością zmiany klucza, która odcina stary).
- Zdjęcia kompresowane przed zapisaniem.
- Bez analityki, reklam i zewnętrznych trackerów.

## Poza zakresem wersji 1

- wielu użytkowników i współdzielenie,
- listy zakupów dla sklepów stacjonarnych,
- automatyczne śledzenie cen i pobieranie danych ze sklepów,
- rozpoznawanie zdjęć przez AI,
- natywny widżet Androida – ale na koniec zaproponuj, jak można go dodać później (np. opakowanie PWA w aplikację na Androida z widżetem) i ile to pracy; zaproponuj też, czy powiadomienia push byłyby prostszą alternatywą.

## Propozycja na później: widżet i powiadomienia

Stan wiedzy: 28.12.2026. Nic z tego nie jest zrobione.

| | Kalendarz Google | Powiadomienia push z aplikacji | Własna aplikacja z widżetem |
|---|---|---|---|
| Co widać | Powiadomienie i wpis w dniu, w którym trzeba zamówić | Powiadomienie, dotknięcie otwiera aplikację | Lista „Kończy się” na ekranie głównym |
| Widżet | Gotowy widżet Kalendarza | Nie | Tak, własny |
| Co dochodzi | Fragment `Kod.gs` i zgoda na kalendarz | Fragment aplikacji, `Kod.gs` i własny podpis kryptograficzny | Osobny program na Androida, klucz do podpisu, instalacja z pliku |
| Trudność | mała | średnia | duża |

- **Widżet z PWA na Androidzie nie jest możliwy.** Widżety aplikacji internetowych działają dziś tylko w Windows 11. Android potrzebuje osobnej aplikacji. Nie musi ona zawierać całej aplikacji: wystarczy widżet, który pyta skrypt o listę, a po dotknięciu otwiera PWA.
- **Aplikacja spoza Sklepu Play:** Google wprowadza weryfikację autorów aplikacji, poza pierwszymi krajami w 2027 roku. Dla użytku własnego jest bezpłatne konto do 50 urządzeń, bez dokumentu tożsamości.
- **Push:** wiadomość trzeba podpisać metodą ES256, której Apps Script nie ma, więc podpis musiałby liczyć dopisany kod. Budzenie aplikacji przez samą przeglądarkę (periodic background sync) nie ma gwarancji pory.
- **Zalecenie:** najpierw Kalendarz. Push dopiero wtedy, gdy Kalendarz nie wystarczy. Własny widżet tylko wtedy, gdy lista ma być stale widoczna na ekranie głównym.

## Scenariusze testowe dla logiki prognozy

1. **Karma – tryb dawki, na zapas.** Worek 12 kg, dawka 250 g dziennie (48 dni), przypomnienie 7 dni przed końcem. 1.12.2026 kupuję 2 worki i otwieram pierwszy.
   - Przewidywany koniec pierwszego: 18.01.2027.
   - 18.01.2027 aplikacja sama przyjmuje otwarcie drugiego i prosi o potwierdzenie.
   - Przewidywany koniec drugiego: 07.03.2027.
   - Przypomnienie o zakupie od 28.02.2027 (wcześniej nie, bo w zapasie był worek).
2. **Kreatyna – tryb czasu, bez zapasu.** Kupiona 10.12.2026, „zwykle starcza na” 8 tygodni.
   - Przewidywany koniec: 04.02.2027, przypomnienie od 28.01.2027.
3. **Odkamieniacz – historia.** Trzy zakupy co ok. 60 dni, wpisane w „Dodaj historię” jako same daty zakupów.
   - Prognoza liczona z historii (ok. 60 dni), z opisem „na podstawie 2 ostatnich cykli”.
4. **Zmiana dawki.** W trakcie cyklu karmy zmieniam dawkę z 250 g na 300 g – prognoza przelicza pozostałą ilość od dnia zmiany.
5. **Ręczne „Skończyło się”** wcześniej niż prognoza – cykl zamyka się prawdziwą datą i wpływa na kolejne prognozy.
6. **Mail w sobotę** – poprawna lista na 14 dni i suma wydatków z 4 tygodni; poprawna godzina przy przejściu czasu letniego/zimowego.
