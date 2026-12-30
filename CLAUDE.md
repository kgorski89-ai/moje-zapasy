# Zakupy cykliczne – mapa kodu i zasady

Prywatna PWA na telefon z Androidem: liczy, kiedy skończy się produkt, i przypomina o zakupie. Folder i repozytorium nazywają się `moje-zapasy`. Czysty JavaScript (moduły ES), bez frameworka, kroku budowania i AI. Dane są w telefonie i w Arkuszu Google.

Ustalenia i zakres: `SPEC.md` (początek pliku ma pierwszeństwo przed resztą). Instrukcja dla Karola: `README.md`.

## Jak pracujemy

Skrót z `../ZASADY_APLIKACJI.md`. Cały plik przeczytaj przed nową funkcją albo przebudową, przy drobiazgu wystarczy ten skrót.

1. **Karol nie jest programistą.** Pisz po polsku i prosto, a czynności po jego stronie opisuj krok po kroku. Na komputerze nie ma Node.js, nie proponuj instalacji.
2. **Najpierw zrozum.** Gdy prośbę da się odczytać na dwa sposoby, zadaj wszystkie pytania naraz. Przy błędzie potrzebujesz wiedzieć: jaka wersja, co Karol robi, co widzi i co powinno być.
3. **Rób tylko to, o co prosi.** Własne pomysły zaproponuj na końcu. Brak odpowiedzi to nie zgoda.
4. **Sprawdź podobne miejsca** (dodawanie i edycja, telefon i Arkusz, aplikacja i mail). Jeśli zmiana może dotyczyć też ich, zapytaj od razu, nie po publikacji.
5. **Trzymaj podział plików.** Logika nie zna ekranu ani sieci, widoki nie zmieniają danych, kolory są zmiennymi w CSS. Zmiana działania i porządki to osobne zapisy w Gicie.
6. **Po dwóch nieudanych poprawkach tego samego błędu przestań.** Zapisz, co już sprawdzono, i zaproponuj nową sesję.
7. **Publikuj tylko, gdy w poleceniu jest „opublikuj”.** W innym razie zapytaj raz, na końcu.
8. **Na koniec** uaktualnij ten plik (najwyżej 100 linii), nowe ustalenia zapisz w `SPEC.md` i podaj najwyżej 5 rzeczy do sprawdzenia na telefonie.
9. **Oszczędzaj tokeny.** Czytaj fragmenty, nie całe pliki. Wyniki poleceń ogranicz do około 100 linii, zrzut ekranu rób tylko do oceny wyglądu. Po skończonej paczce zmian zaproponuj nową sesję.

## Gdzie co jest

Najpierw znajdź miejsce wyszukiwaniem, potem czytaj tylko ten fragment. Pliki `app.js`, `widoki.js` i `Kod.gs` są podzielone nagłówkami `// ───────── Nazwa ─────────`.

| Plik | Co w nim jest | Kiedy tu zajrzeć |
|---|---|---|
| `docs/js/config.js` | numer wersji, kategorie, jednostki, okresy dawki, adres Ceneo | nowa wersja, listy |
| `docs/js/prognoza.js` | czysta logika prognozy, nazw sklepów i „Zamów razem”, dostępna jako `globalThis.Prognoza` | kiedy coś się skończy, sklepy |
| `docs/js/dane.js` | IndexedDB: rekordy, kolejka, ustawienia (`S`), lista użytych sklepów | zapis i odczyt, nowe pole |
| `docs/js/synchronizacja.js` | wysyłka do Arkusza w tle, ponawianie, klucz | połączenie z Arkuszem |
| `docs/js/widoki.js` | HTML ekranów i okien (`widok…`, `okno…`), nie zmienia danych | treść i układ ekranu |
| `docs/js/app.js` | nawigacja, formularz, reakcje na dotknięcia, dymek z „Cofnij” | działanie przycisków |
| `docs/js/skaner.js`, `docs/js/zxing/` | aparat, czytnik telefonu i zapasowy ZXing | skanowanie |
| `docs/js/bazy.js`, `docs/js/zdjecia.js` | nazwa produktu po kodzie (leki, potem otwarte bazy), zmniejszanie zdjęć | dodawanie produktu |
| `docs/leki/`, `narzedzia/leki.py` | lista leków (100 plików, nie czytaj ich) i skrypt, który ją odświeża | nowe leki |
| `docs/js/historia.js` | wpisywanie historii i import tekstu | import |
| `docs/js/wydatki.js` | sumy wydatków | ekran Wydatki |
| `docs/js/kopia.js`, `docs/js/xlsx.js` | eksport do Excela i odtwarzanie | kopia danych |
| `docs/js/html.js` | bezpieczne wstawianie tekstu, ikony | nowa ikona |
| `docs/css/app.css` | wygląd; kolory jasne i ciemne są zmiennymi na początku | styl |
| `docs/sw.js` | praca bez internetu | nowy plik w `docs/` |
| `google/Kod.gs` | skrypt Arkusza: menu, klucz, zapis, cotygodniowy mail z „Zamów razem” | Arkusz i mail |
| `test/` | testy, udawany aparat i Google, `serwer.py` | po każdej zmianie |

## Testy

Uruchom `python test/serwer.py 8766`, otwórz `http://localhost:8766` i wykonaj w konsoli strony:

```js
const r = [];
for (const t of ['prognozy', 'aplikacji', 'historii', 'maila', 'kopii', 'sklepow', 'skanera']) {
  const w = await (await import(`/test/testy-${t}.js`)).default(), b = w.filter(x => !x.startsWith('OK'));
  r.push(`${t}: ${w.length - b.length} z ${w.length}`, ...b);
}
r
```

Testy czyszczą dane podglądu, tylko na localhost. Nowa funkcja i naprawiony błąd dostają test. Prawdziwy aparat i konto Google sprawdza Karol.

Testy skanera zależą od czasu, więc karta musi być widoczna. W zasłoniętym podglądzie potrafią nie przejść mimo sprawnej aplikacji: powtórz je w widocznym oknie albo w Chrome uruchomionym z `--headless=new`. To samo dotyczy testów historii i kopii (okna).

## Publikacja

1. Podbij wersję w `docs/js/config.js` (`WERSJA`) i w `docs/sw.js` (`PAMIEC`).
2. Lista leków starsza niż 3 miesiące? Uruchom `python narzedzia/leki.py` i opublikuj ją razem ze zmianami.
3. Zapis w Gicie i `git push` na `main`. GitHub Pages publikuje folder `docs/`.
4. Porównaj pliki na stronie z lokalnymi, potem napisz Karolowi, co sprawdzić na telefonie.
5. Gdy zmienia się `google/Kod.gs`: podbij `WERSJA` w nim i oczekiwaną wersję w `test/testy-maila.js`. Karol wkleja plik ręcznie. Wdrożenie: Zarządzaj wdrożeniami → Nowa wersja, nigdy „Nowe wdrożenie”.

## Pułapki

- **`Kod.gs` kończy się dokładną kopią `prognoza.js`.** Zmieniaj tylko `docs/js/prognoza.js`, potem odśwież kopię. Pilnuje tego test maila.
- **Telefon ma działać ze starszym skryptem.** Funkcje wymagające nowszego sprawdzają go przez `skryptOd()` w `synchronizacja.js`.
- **Nowy adres w internecie** dopisz do `connect-src` w `docs/index.html`, inaczej przeglądarka go zablokuje.
- **Nowy plik w `docs/js/`** dopisz do `PLIKI` w `docs/sw.js`, inaczej aplikacja nie otworzy się bez internetu.
- **Repozytorium jest publiczne.** Klucz jest w telefonie i we właściwościach skryptu. Adresów Arkusza i skryptu nie wpisuj do plików.
- **Wspólny adres z innymi aplikacjami.** Baza nazywa się `zakupy-cykliczne`, pamięci `zakupy-…`. `sw.js` usuwa tylko własne.
- **Produkty Karola są prywatne.** Ich nazw i kodów, zwłaszcza leków, nie wpisuj do testów, opisów ani zapisów w Gicie.
- **Nic nie znika naprawdę:** usunięcie to znacznik `usun: 1`. Nowe pola są opcjonalne, nazw zapisanych pól nie zmieniaj.
- **Skaner nie może zawiesić się po cichu:** każde czekanie ma limit czasu, a zapasową drogą jest zdjęcie kodu.
- **`policz()` w `prognoza.js` ma ponad 200 linii.** Zmieniaj ją małymi krokami i po każdym uruchom testy prognozy.
- Interfejs i rozmowa po polsku, w tekstach półpauza (–), nigdy długa pauza.
