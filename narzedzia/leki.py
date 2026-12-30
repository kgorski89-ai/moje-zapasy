"""Odświeża listę leków w docs/leki. Uruchom w folderze aplikacji: python narzedzia/leki.py

Źródło: Rejestr Produktów Leczniczych z dane.gov.pl (zbiór 397, licencja CC BY 4.0, nowy plik codziennie).
Wynik: 100 małych plików, żeby telefon pobierał tylko jeden. Numer pliku to dwie cyfry kodu przed ostatnią.
Wiersz: kod (13 cyfr), nazwa z mocą, opis opakowania, rozdzielone tabulatorem. Datę listy skrypt wpisuje do config.js.
"""
import collections, csv, io, json, re, sys, urllib.request
from pathlib import Path

R = Path(__file__).resolve().parent.parent
ZASOB = "https://api.dane.gov.pl/1.4/resources/65520"  # „Wykaz produktów leczniczych. Plik w formacie csv.”
NAJMNIEJ = 60000  # mniej kodów oznacza zły albo ucięty plik, wtedy niczego nie zmieniamy

pobierz = lambda adres: urllib.request.urlopen(adres, timeout=60).read()
czysto = lambda t: " ".join(t.split())
scisle = lambda t: t.replace(" ", "").lower()


def nazwa_z_moca(nazwa, moc):
    """Moc dopisujemy, gdy nie ma jej w nazwie. Bardzo długie opisy mocy (szczepionki) pomijamy."""
    return nazwa if moc in ("", "-") or len(moc) > 40 or scisle(moc) in scisle(nazwa) else f"{nazwa} {moc}"


def leki(tekst):
    csv.field_size_limit(10**8)
    wiersze = csv.DictReader(io.StringIO(tekst), delimiter=";" if tekst.split("\n", 1)[0].count(";") > 5 else "|")
    lista = [(nazwa_z_moca(czysto(w["Nazwa Produktu Leczniczego"]), czysto(w["Moc"])), czysto(w["Postać farmaceutyczna"]).lower(), w["Opakowanie"]) for w in wiersze]
    postacie = collections.defaultdict(set)
    for nazwa, postac, _ in lista: postacie[nazwa.lower()].add(postac)
    wynik, wycofane = {}, {}
    for nazwa, postac, opakowania in lista:
        # Ta sama nazwa i moc w kilku postaciach (tabletki i krople) nie wystarcza, żeby rozpoznać lek.
        pelna = f"{nazwa}, {postac}" if len(postacie[nazwa.lower()]) > 1 and postac else nazwa
        linie = [czysto(x) for x in opakowania.split("\n")]
        for i, linia in enumerate(linie):
            kod = re.match(r"0?(\d{13})(?!\d)", linia)
            if not kod: continue
            nastepna = linie[i + 1] if i + 1 < len(linie) else ""
            opis = "" if re.match(r"\d{13}", nastepna) else nastepna[:40]
            (wycofane if "Skasowane" in linia else wynik)[kod[1]] = (pelna[:120], opis)
    return {**wycofane, **wynik}  # wycofane opakowania bywają jeszcze w domu, ale przy tym samym kodzie wygrywa obecne


def main():
    opis = json.loads(pobierz(ZASOB))["data"]["attributes"]
    lista = leki(pobierz(opis["file_url"]).decode("utf-8-sig"))
    if len(lista) < NAJMNIEJ: sys.exit(f"Tylko {len(lista)} kodów, coś jest nie tak z plikiem. Niczego nie zmieniam.")
    pliki = {f"{i:02}": [] for i in range(100)}
    for kod, (nazwa, opakowanie) in sorted(lista.items()): pliki[kod[-3:-1]].append(f"{kod}\t{nazwa}\t{opakowanie}\n")
    folder = R / "docs/leki"
    folder.mkdir(exist_ok=True)
    for nr, linie in pliki.items(): (folder / f"{nr}.txt").write_text("".join(linie), "utf-8", newline="\n")
    config = R / "docs/js/config.js"
    tresc, ile = re.subn(r"(LEKI_Z_DNIA = ')[^']*'", rf"\g<1>{opis['data_date']}'", config.read_text("utf-8"))
    if ile != 1: sys.exit("Lista gotowa, ale w config.js nie ma LEKI_Z_DNIA. Wpisz datę ręcznie: " + opis["data_date"])
    config.write_text(tresc, "utf-8", newline="\n")
    print(f"Kodów: {len(lista)}, stan na {opis['data_date']}, największy plik: {max(f.stat().st_size for f in folder.glob('*.txt')) // 1024} KB")


if __name__ == "__main__": main()
