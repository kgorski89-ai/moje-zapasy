/**
 * Logika prognozy: kiedy co się skończy i kiedy przypomnieć o zakupie.
 *
 * Zwykły skrypt (nie moduł), bo ten sam plik ma działać i w aplikacji, i w skrypcie Google,
 * który wysyła maila. Dzięki temu ekran i mail zawsze pokazują to samo.
 *
 * Nic tu nie jest zapisywane. Stan produktu powstaje za każdym razem od nowa,
 * przez odtworzenie jego zdarzeń po kolei. Dlatego poprawka starej daty przelicza wszystko sama.
 *
 * Zdarzenia: { rodzaj, data, utw, ... }
 *   zakup   { ile, stareKoniec, hist }  stareKoniec – „stare już się skończyło”; hist – sama data z historii (cykl = odstęp do następnego zakupu)
 *   otwarte { potwierdza, obecne }      potwierdza – odpowiedź na pytanie „Otworzyłeś nowe opakowanie?”; obecne – „od kiedy używasz” przy dodawaniu produktu
 *   koniec  {}                          „Skończyło się”
 *   trwa    {}                          „Jeszcze nie” – stare opakowanie nadal starcza
 *   stan    { zapas }                   ręczna poprawka liczby opakowań w zapasie
 *   cykl    { od }                      zakończony cykl z historii (data = koniec)
 *
 * Parametry produktu mają daty, od których obowiązują: parametry: [{ od, tryb, ... }]
 *   tryb 'czas' | 'dawka', szacunek (dni), wielkosc, jednostka, dawka, jednostkaDawki, okres, naZapas, tylkoSzacunek
 *   okres: na jaki czas jest dawka – brak = dzień, 'tydzien', 'miesiac'
 */
var Prognoza = (function () {
  'use strict';

  var DZIEN = 864e5;
  var WKROTCE = 14;       // żółty status: tyle dni lub mniej
  var ILE_CYKLI = 5;      // z tylu ostatnich cykli liczymy średnią
  var DOPYTAJ_ZA = 3;     // po „Jeszcze nie” pytamy znowu za tyle dni
  var DORZUC = 42;        // do zamówienia w tym samym sklepie dorzucamy to, co skończy się w ciągu tylu dni
  var MIARY = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], 'szt.': ['szt.', 1], tabletki: ['tabletki', 1], porcje: ['porcje', 1] };
  var OKRESY = { tydzien: 7, miesiac: 365 / 12 };

  // ───────── Daty jako tekst RRRR-MM-DD, liczone w UTC, więc zmiana czasu niczego nie przesuwa ─────────

  function numer(d) { var c = d.split('-'); return Math.round(Date.UTC(+c[0], c[1] - 1, +c[2]) / DZIEN); }
  function dodaj(d, n) { return new Date((numer(d) + n) * DZIEN).toISOString().slice(0, 10); }
  function roznica(od, doDnia) { return numer(doDnia) - numer(od); }
  function pozniejsza(a, b) { return a > b ? a : b; }
  // Niepełny ostatni dzień się nie liczy: zapas na 43,3 dnia kończy się w ciągu 44. dnia.
  function pelneDni(x) { return Math.max(1, Math.floor(x + 1e-6)); }

  function bazowa(ile, jednostka) {
    var m = MIARY[jednostka];
    return ile > 0 && m ? { typ: m[0], ile: ile * m[1] } : null;
  }

  // Dawka w przeliczeniu na jeden dzień: 2 tabletki tygodniowo to 2/7 tabletki dziennie.
  function dzienna(x) { return bazowa(x.dawka / (OKRESY[x.okres] || 1), x.jednostkaDawki); }

  // ───────── Parametry obowiązujące w danym dniu ─────────

  function znaneDo(lista, d) {
    var l = lista.filter(function (x) { return x.od <= d; });
    return l.length ? l : [lista[0]];
  }

  // Gdy pole uzupełniono później, bierzemy pierwszą późniejszą wartość.
  function wartosc(lista, d, wez) {
    var w = wez(znaneDo(lista, d).slice(-1)[0]);
    if (w) return w;
    for (var i = 0; i < lista.length; i++) if (lista[i].od > d && (w = wez(lista[i]))) return w;
    return null;
  }
  function opakowanie(lista, d) { return wartosc(lista, d, function (x) { return bazowa(x.wielkosc, x.jednostka); }); }
  function dawka(lista, d) { return wartosc(lista, d, dzienna); }

  // Odcinki czasu o stałej dawce: [[od, dni | null, dawka], ...]
  function odcinki(lista, od, doDnia) {
    var ciecia = [od], wynik = [];
    lista.forEach(function (x) { if (x.od > od && (!doDnia || x.od < doDnia)) ciecia.push(x.od); });
    ciecia.forEach(function (c, i) {
      var kon = ciecia[i + 1] || doDnia;
      wynik.push([c, kon ? roznica(c, kon) : null, dawka(lista, c)]);
    });
    return wynik;
  }

  // Ile ubyłoby według wpisanej dawki.
  function zuzycie(lista, od, doDnia, typ) {
    var suma = 0, o = odcinki(lista, od, doDnia);
    for (var i = 0; i < o.length; i++) {
      if (!o[i][2] || o[i][2].typ !== typ) return null;
      suma += o[i][1] * o[i][2].ile;
    }
    return suma;
  }

  // ───────── Średnia z historii ─────────

  function wazona(w) {
    var s = 0, wagi = 0;
    w.forEach(function (x, i) { s += x * (i + 1); wagi += i + 1; });
    return s / wagi;
  }

  /**
   * Na ile starcza jedno opakowanie.
   *  tryb czasu: { dni }  tryb dawki: { mnoznik } – ile razy dłużej niż wynika z samej dawki
   */
  function norma(lista, d, nauka) {
    var p = znaneDo(lista, d).slice(-1)[0], op = opakowanie(lista, d), da = dawka(lista, d);
    var zDawki = p.tryb === 'dawka' && op && da && op.typ === da.typ;
    var wartosci = [];
    if (!p.tylkoSzacunek) {
      nauka.forEach(function (c) {
        if (zDawki) {
          if (!c.ilosc || c.ilosc.typ !== op.typ) return;
          wartosci.push((c.zuzycie || da.ile * c.dni) / c.ilosc.ile);
        } else if (c.ilosc && op && c.ilosc.typ === op.typ) wartosci.push(c.dni / c.ilosc.ile * op.ile);
        else wartosci.push(c.dni / c.sztuk);
      });
      wartosci = wartosci.slice(-ILE_CYKLI);
    }
    var maSzacunek = zDawki || p.szacunek > 0;
    if (wartosci.length >= (maSzacunek ? 2 : 1)) {
      var s = wazona(wartosci);
      return zDawki ? { mnoznik: s, zrodlo: 'historia', cykli: wartosci.length } : { dni: s, zrodlo: 'historia', cykli: wartosci.length };
    }
    if (zDawki) return { mnoznik: 1, zrodlo: 'dawka' };
    return { dni: p.szacunek > 0 ? p.szacunek : null, zrodlo: p.szacunek > 0 ? 'szacunek' : null };
  }

  /** Na ile dni starczy opakowanie otwarte w dniu od, według tego, co było wiadomo w dniu d. */
  function naIle(lista, d, od, sztuk, nauka) {
    var n = norma(lista, d, nauka);
    if (n.mnoznik === undefined) return n.dni === null ? null : pelneDni(n.dni * sztuk);
    var zostalo = opakowanie(lista, od).ile * sztuk, dni = 0, o = odcinki(znaneDo(lista, d), od, null);
    for (var i = 0; i < o.length; i++) {
      var dziennie = o[i][2].ile / n.mnoznik;
      if (o[i][1] === null || dziennie * o[i][1] >= zostalo) return pelneDni(dni + zostalo / dziennie);
      zostalo -= dziennie * o[i][1];
      dni += o[i][1];
    }
    return null;
  }

  // ───────── Odtworzenie zdarzeń ─────────

  function policz(produkt, zdarzenia, dzis) {
    var lista = znaneDo(produkt.parametry.slice().sort(function (a, b) { return a.od < b.od ? -1 : a.od > b.od ? 1 : 0; }), dzis);
    var otw = null;        // otwarte opakowanie: { od, sztuk, auto, trwaDo, przed }
    var lancuch = null;    // opakowania od ostatniej pewnej daty: { od, sztuk, ilosc }
    var kolejka = [];      // nieotwarte: zapas albo zakup zrobiony przed końcem starego
    var kolejkaOd = '';
    var nauka = [], cykle = [], ostatniKoniec = null;

    function jestNaZapas(d) { return Boolean(znaneDo(lista, d).slice(-1)[0].naZapas); }

    function ilosc(od, sztuk) { var o = opakowanie(lista, od); return o ? { typ: o.typ, ile: o.ile * sztuk } : null; }
    function razem(a, b) { return a && b && a.typ === b.typ ? { typ: a.typ, ile: a.ile + b.ile } : null; }

    function otworz(d, sztuk, auto) {
      otw = { od: d, sztuk: sztuk, auto: Boolean(auto), trwaDo: null, przed: null };
      lancuch = { od: d, sztuk: sztuk, ilosc: ilosc(d, sztuk) };
    }

    function naucz(od, doDnia, sztuk, il) {
      if (doDnia <= od) return;
      nauka.push({ od: od, do: doDnia, dni: roznica(od, doDnia), sztuk: sztuk, ilosc: il, zuzycie: il ? zuzycie(lista, od, doDnia, il.typ) : null });
    }

    // Przewidywany koniec otwartego opakowania według wiedzy z dnia d.
    function koniecOtwartego(d) {
      var n = naIle(lista, pozniejsza(d, otw.od), otw.od, otw.sztuk, nauka);
      if (n === null) return otw.trwaDo;
      var k = dodaj(otw.od, n);
      return otw.trwaDo ? pozniejsza(k, otw.trwaDo) : k;
    }

    // Kiedy ruszyło następne z kolejki. Zmiany parametrów po tym dniu już na to nie wpływają.
    function dzienNastepnego() {
      var k = koniecOtwartego(otw.od);
      for (var i = 0; i < lista.length; i++) {
        if (lista[i].od <= otw.od) continue;
        if (k !== null && lista[i].od >= pozniejsza(k, kolejkaOd)) break;
        k = koniecOtwartego(lista[i].od);
      }
      return k;
    }

    function przewin(doDnia) {
      while (otw && kolejka.length) {
        var k = dzienNastepnego();
        if (k === null) return;
        var start = pozniejsza(k, kolejkaOd);
        if (start > doDnia) return;
        var stare = otw, stary = lancuch, sztuk = kolejka.shift();
        cykle.push({ od: stare.od, do: k, sztuk: stare.sztuk, pewny: false });
        otworz(start, sztuk, true);
        otw.przed = { otw: stare, lancuch: stary };
        // Dni między pewnymi datami dzielimy później przez wszystkie zużyte opakowania.
        if (start === k) lancuch = { od: stary.od, sztuk: stary.sztuk + sztuk, ilosc: razem(stary.ilosc, ilosc(start, sztuk)) };
      }
    }

    function zamknij(d) {
      naucz(lancuch.od, d, lancuch.sztuk, lancuch.ilosc);
      cykle.push({ od: otw.od, do: d, sztuk: otw.sztuk, pewny: true });
      ostatniKoniec = d;
      otw = lancuch = null;
    }

    // Prawdziwa data otwarcia zamiast przyjętej automatycznie.
    function potwierdz(d) {
      var sztuk = otw.sztuk, wczesniej = otw.przed && lancuch.sztuk > sztuk ? otw.przed.lancuch : null;
      if (wczesniej) {
        naucz(wczesniej.od, d, wczesniej.sztuk, wczesniej.ilosc);
        var c = cykle[cykle.length - 1];
        c.do = d; c.pewny = true;
      }
      otworz(d, sztuk, false);
    }

    function doKolejki(d, paczki) {
      if (!kolejka.length) kolejkaOd = d;
      kolejka = kolejka.concat(paczki);
    }

    // ───── Daty z historii: wiadomo, kiedy kupione, ale nie wiadomo, kiedy otwarte ─────

    // Kilka sztuk z jednego zakupu: przy produkcie na zapas jedna jest otwarta, a reszta leży.
    function rozlozHistorie(d) {
      if (!otw || !otw.hist || otw.sztuk < 2 || !jestNaZapas(d)) return;
      var reszta = otw.sztuk - 1;
      otw.sztuk = 1;
      lancuch = { od: otw.od, sztuk: 1, ilosc: ilosc(otw.od, 1) };
      doKolejki(otw.od, pojedynczo(reszta));
    }

    // Czy w dniu d minęła dopiero podana część czasu, na jaki starcza jedno opakowanie.
    function minelaNajwyzej(czesc, d) {
      var n = naIle(lista, d, otw.od, 1, nauka);
      return n !== null && roznica(otw.od, d) < n * czesc;
    }

    // Prawdziwa data otwarcia zamiast daty zakupu z historii. To nie jest koniec cyklu, więc niczego nie uczy.
    function poprawOtwarcie(d) {
      var n = naIle(lista, d, otw.od, 1, nauka);
      otworz(d, otw.sztuk - (n ? Math.min(otw.sztuk - 1, Math.round(roznica(otw.od, d) / n)) : 0));
    }

    // Zakup z historii zrobiony w dniu otwarcia albo zaraz po nim nie zaczyna nowego cyklu.
    function dokupione(d, ile) {
      if (!otw.hist) { doKolejki(d, jestNaZapas(d) ? pojedynczo(ile) : [ile]); return; }
      otw.sztuk += ile;
      lancuch = { od: lancuch.od, sztuk: lancuch.sztuk + ile, ilosc: razem(lancuch.ilosc, ilosc(d, ile)) };
    }

    function pojedynczo(n) { var w = []; for (var i = 0; i < n; i++) w.push(1); return w; }

    var obsluga = {
      cykl: function (z) { naucz(z.od, z.data, z.sztuk || 1, ilosc(z.od, z.sztuk || 1)); },

      zakup: function (z) {
        var d = z.data, ile = z.ile || 1;
        przewin(d);
        if (z.hist && otw && (otw.od === d || minelaNajwyzej(1 / 4, d))) { dokupione(d, ile); return; }
        if (jestNaZapas(d) && !z.hist) {
          doKolejki(d, pojedynczo(ile));
          przewin(d);
          return;
        }
        if (!otw) { otworz(d, ile); otw.hist = z.hist; return; }
        var k = koniecOtwartego(d), tegoSamegoDnia = d === otw.od && !z.stareKoniec;
        if (tegoSamegoDnia && k === null) {
          otw.sztuk += ile;
          lancuch = { od: lancuch.od, sztuk: lancuch.sztuk + ile, ilosc: razem(lancuch.ilosc, ilosc(d, ile)) };
        } else if (!tegoSamegoDnia && (z.hist || z.stareKoniec || k === null || d >= k)) {
          zamknij(d);
          doKolejki(d, [ile]);
          otworz(d, kolejka.shift());
          otw.hist = z.hist;
        } else doKolejki(d, [ile]);   // kupione wcześniej: ruszy, gdy skończy się stare
      },

      otwarte: function (z) {
        var d = z.data;
        przewin(dodaj(d, -1));
        if (otw && otw.auto && (z.potwierdza || otw.od === d || minelaNajwyzej(1 / 2, d))) { potwierdz(d); return; }
        if (otw && otw.od === d) return;
        if (otw && otw.hist && (!kolejka.length || minelaNajwyzej(1 / 2, d))) { poprawOtwarcie(d); return; }
        if (otw && !otw.hist && z.obecne) { poprawOtwarcie(d); return; }
        if (otw) zamknij(d);
        otworz(d, kolejka.length ? kolejka.shift() : 1);
      },

      koniec: function (z) {
        var d = z.data;
        przewin(dodaj(d, -1));
        if (!otw) { ostatniKoniec = d; return; }
        if (otw.auto && otw.od === d) { potwierdz(d); return; }
        zamknij(d);
        if (kolejka.length) otworz(d, kolejka.shift(), jestNaZapas(d));
      },

      trwa: function (z) {
        var d = z.data;
        przewin(d);
        if (!otw) return;
        if (otw.auto) {
          if (!kolejka.length) kolejkaOd = '';
          kolejka.unshift(otw.sztuk);
          // Stare już się skończyło, a nowe jeszcze zamknięte: czekamy na „Otwarte”.
          if (!otw.przed) { otw = lancuch = null; return; }
          lancuch = otw.przed.lancuch;
          otw = otw.przed.otw;
          cykle.pop();
        }
        otw.trwaDo = dodaj(d, DOPYTAJ_ZA);
      },

      stan: function (z) {
        przewin(z.data);
        kolejka = [];
        if (z.zapas > 0) doKolejki(z.data, pojedynczo(z.zapas));
        przewin(z.data);
      },
    };

    var wazne = zdarzenia.filter(function (z) { return !z.usun && z.data <= dzis && obsluga[z.rodzaj]; });
    // Zakup z historii dopisany później stoi przed otwarciem z tego samego dnia, bo najpierw się kupuje.
    function kolej(z) {
      return wazne.reduce(function (m, x) { return z.hist && x.rodzaj === 'otwarte' && x.data === z.data ? Math.min(m, x.utw - 0.5) : m; }, z.utw || 0);
    }
    wazne.map(function (z) { return { z: z, kolej: kolej(z) }; })
      .sort(function (a, b) { return a.z.data < b.z.data ? -1 : a.z.data > b.z.data ? 1 : a.kolej - b.kolej; })
      .forEach(function (x) {
        var z = x.z;
        if (!z.hist && z.rodzaj !== 'cykl') rozlozHistorie(z.data);
        obsluga[z.rodzaj](z);
      });
    rozlozHistorie(dzis);
    przewin(dzis);

    // ───────── Podsumowanie na dziś ─────────

    var naZapas = jestNaZapas(dzis);
    var zapas = kolejka.reduce(function (s, n) { return s + n; }, 0);
    var koniecTego = otw ? koniecOtwartego(dzis) : null;
    var start = otw ? otw.od : null, koniec = otw ? koniecTego : null;
    kolejka.forEach(function (sztuk, i) {
      if (koniec === null && (otw || i)) return;
      start = koniec === null ? dzis : pozniejsza(koniec, dzis);
      var n = naIle(lista, dzis, start, sztuk, nauka);
      koniec = n === null ? null : dodaj(start, n);
    });
    if (!otw && !kolejka.length && ostatniKoniec) koniec = ostatniKoniec;

    var przypomnijOd = null;
    if (koniec !== null) {
      przypomnijOd = dodaj(koniec, -(produkt.przypomnij === undefined || produkt.przypomnij === null ? 7 : produkt.przypomnij));
      // Dopóki coś leży w zapasie, nie przypominamy.
      if (naZapas && zapas && start > przypomnijOd) przypomnijOd = start;
      if (!otw && kolejka.length) przypomnijOd = pozniejsza(przypomnijOd, dodaj(dzis, 1));
    }
    var dni = koniec === null ? null : roznica(dzis, koniec);
    var status = koniec === null ? 'nieznany' : dzis >= przypomnijOd ? 'kup' : dni <= WKROTCE ? 'wkrotce' : 'ok';

    var n = norma(lista, dzis, nauka);
    return {
      status: status, dni: dni, koniec: koniec, przypomnijOd: przypomnijOd,
      naZapas: naZapas, zapas: zapas,
      otwarteOd: otw ? otw.od : null, koniecOtwartego: koniecTego, przyjete: Boolean(otw && otw.auto),
      zostalo: otw && koniecTego ? Math.min(1, Math.max(0, roznica(dzis, koniecTego) / roznica(otw.od, koniecTego))) : null,
      skonczone: !otw && !kolejka.length && Boolean(ostatniKoniec),
      prosba: naZapas && otw && otw.auto ? { data: otw.od } : null,
      naIle: naIle(lista, dzis, dzis, 1, nauka), zrodlo: n.zrodlo, cykli: n.cykli || 0,
      cykle: cykle, nauka: nauka,
    };
  }

  function opisZrodla(w) {
    if (w.zrodlo === 'historia') return w.cykli === 1 ? 'na podstawie 1 cyklu' : 'na podstawie ' + w.cykli + ' ostatnich cykli';
    return w.zrodlo === 'dawka' ? 'z dawki' : w.zrodlo === 'szacunek' ? 'z Twojego szacunku' : '';
  }

  // ───────── Pieniądze i mail: te same reguły w aplikacji i w skrypcie Google ─────────

  function kwota(z) { return z.rodzaj === 'zakup' && z.cena > 0 ? z.cena * (z.ile || 1) : 0; }

  /** Wydatki od dnia do dnia, razem z oboma. */
  function suma(zdarzenia, od, doDnia) {
    return Math.round(zdarzenia.reduce(function (s, z) { return !z.usun && z.data >= od && z.data <= doDnia ? s + kwota(z) : s; }, 0) * 100) / 100;
  }

  function ostatniaCena(zdarzenia) {
    return zdarzenia.reduce(function (m, z) {
      return !kwota(z) || z.usun || (m && (m.data > z.data || (m.data === z.data && (m.utw || 0) > (z.utw || 0)))) ? m : z;
    }, null);
  }

  // Do maila idzie to, co widać w „Kup teraz” i „Wkrótce”, także z zapasem. Mail jest raz w tygodniu, a ostatnie
  // opakowanie z zapasu może starczyć na 3 dni, więc czekanie, aż zapas się skończy, dawało przypomnienie po czasie.
  function doMaila(w) { return w.status === 'kup' || w.status === 'wkrotce'; }

  // ───────── Sklepy: te same reguły w aplikacji i w skrypcie Google ─────────

  /** Najważniejsza część adresu: „https://sklep.sfd.pl/x” to „sfd”, „zooart.com.pl” to „zooart”. */
  function domena(link) {
    var m = /^(?:https?:\/\/)?((?:[^\/?#:@\s.]+\.)+[a-z][a-z0-9-]+)(?:[\/?#:]|$)/i.exec(String(link || '').trim());
    if (!m) return '';
    var c = m[1].toLowerCase().split('.'), n = c.length;
    var dwuczlonowa = n > 2 && c[n - 1].length === 2 && /^(com|co|net|org|edu|gov|info|biz|sklep|shop|waw)$/.test(c[n - 2]);
    return c[n - (dwuczlonowa ? 3 : 2)];
  }

  /** Nazwy porównujemy bez wielkości liter, spacji, ogonków i końcówki adresu: „zooart.pl” to ten sam sklep co „Zooart”. */
  function kluczSklepu(nazwa) {
    var t = String(nazwa || '').trim().toLowerCase();
    if (/^\S+\.(pl|com|eu|net|org|shop|store|de|cz|uk)(\/\S*)?$/.test(t)) t = domena(t) || t;
    return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^\p{L}\p{N}]+/gu, '') || t;
  }

  function wielkaLitera(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /** Nazwa sklepu z adresu. Gdy inny produkt ma już link do tej strony, bierzemy nazwę, którą ma tam wpisaną. */
  function sklepZLinku(link, produkty) {
    var d = domena(link), ile = Object.create(null), znana = '';
    if (!d || d.indexOf('xn--') === 0) return '';
    (produkty || []).forEach(function (p) {
      if (p.usun || !p.sklep || domena(p.link) !== d) return;
      ile[p.sklep] = (ile[p.sklep] || 0) + 1;
      if (!znana || ile[p.sklep] > ile[znana]) znana = p.sklep;
    });
    if (znana) return znana;
    if (d.length < 4 && d.indexOf('-') < 0) return d.toUpperCase();
    var slowa = d.split('-');
    return slowa.every(function (s) { return s.length > 2; }) ? slowa.map(wielkaLitera).join(' ') : wielkaLitera(d);
  }

  /** Gdzie kupuję ten produkt: sklep z karty, a gdy go nie ma – z linku, na końcu z ostatniego zakupu. */
  function sklepProduktu(p, zdarzenia, produkty) {
    var ostatni = zdarzenia.reduce(function (m, z) {
      return z.usun || z.rodzaj !== 'zakup' || !z.sklep || (m && (m.data > z.data || (m.data === z.data && (m.utw || 0) > (z.utw || 0)))) ? m : z;
    }, null);
    return p.sklep || sklepZLinku(p.link, produkty) || (ostatni ? ostatni.sklep : '');
  }

  /**
   * Co zamówić razem. Pozycje: [{ w: prognoza, sklep, ... }]. Zwraca tylko sklepy, w których i tak trzeba coś kupić:
   *   lista – to, co jest w mailu;  dorzuc – skończy się w ciągu 6 tygodni;  sprawdz – bez prognozy
   */
  function razem(pozycje) {
    var sklepy = [], wg = Object.create(null);
    pozycje.forEach(function (x) {
      var k = kluczSklepu(x.sklep), s = wg[k];
      if (!k) return;
      if (!s) sklepy.push(s = wg[k] = { sklep: x.sklep, lista: [], dorzuc: [], sprawdz: [] });
      if (doMaila(x.w)) s.lista.push(x);
      else if (x.w.dni === null) s.sprawdz.push(x);
      else if (x.w.dni <= DORZUC) s.dorzuc.push(x);
    });
    return sklepy.filter(function (s) { return s.lista.length && s.lista.length + s.dorzuc.length + s.sprawdz.length > 1; });
  }

  return { domena: domena, kluczSklepu: kluczSklepu, sklepZLinku: sklepZLinku, sklepProduktu: sklepProduktu, razem: razem,
    policz: policz, kwota: kwota, suma: suma, ostatniaCena: ostatniaCena, doMaila: doMaila, opisZrodla: opisZrodla, dodaj: dodaj, roznica: roznica, bazowa: bazowa, dzienna: dzienna, MIARY: MIARY, WKROTCE: WKROTCE };
})();
