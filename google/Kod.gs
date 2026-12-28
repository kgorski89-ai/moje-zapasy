/**
 * ZAKUPY CYKLICZNE – część w Arkuszu Google (wersja 0.3.2)
 *
 * Wklej ten plik w: Arkusz → Rozszerzenia → Apps Script (plik Kod.gs). Instrukcja krok po kroku: README.md.
 *
 * Co robi: przyjmuje zmiany z telefonu, zapisuje je w arkuszach „Produkty”, „Zdarzenia”, „Ustawienia” i „Zdjęcia”
 * i oddaje te, których telefon jeszcze nie zna. Niczego nie kasuje: usunięte wpisy mają znacznik „tak” w kolumnie „Usunięte”.
 * Klucz dostępu jest we właściwościach skryptu, a nie w tym pliku.
 */
const WERSJA = '0.3.2';
const ADRES_APLIKACJI = 'https://kgorski89-ai.github.io/moje-zapasy/';
const STREFA = 'Europe/Warsaw';

/** Kolumny techniczne są zawsze na końcu. Aplikacja czyta tylko je, reszta jest do przeglądania. */
const TECHNICZNE = ['ID', 'Zmieniono', 'Usunięte', 'Rewizja', 'Dane'];
const ARKUSZE = {
  produkt: { nazwa: 'Produkty', kolumny: ['Nazwa', 'Kategoria', 'Opakowanie', 'Zużycie', 'Na zapas', 'Przypomnij (dni przed)', 'Sklep', 'Link', 'Kod kreskowy', 'Notatka'], wiersz: wierszProduktu_ },
  zdarzenie: { nazwa: 'Zdarzenia', kolumny: ['Data', 'Produkt', 'Co', 'Ile', 'Cena za opakowanie', 'Razem', 'Sklep'], wiersz: wierszZdarzenia_ },
  ustawienia: { nazwa: 'Ustawienia', kolumny: ['Nazwa', 'Wartość'], wiersz: r => [r.id === 'kategorie' ? 'Kategorie' : r.id, r.lista ? r.lista.map(k => k.nazwa).join(', ') : ''] },
  // Zdjęcia zajmują dużo miejsca, dlatego ich treść (kolumna „Dane”) jest czytana tylko wtedy, gdy telefon jej potrzebuje.
  zdjecie: { nazwa: 'Zdjęcia', kolumny: ['Produkt', 'Znacznik czasu'], wiersz: (z, k) => [k.nazwy[z.pid] || '', z.zm], duze: true },
};
const CO = { zakup: 'Kupione', otwarte: 'Otwarte', koniec: 'Skończyło się', trwa: 'Jeszcze nie otwarte', stan: 'Poprawiony zapas', cykl: 'Cykl z historii' };

const wlasciwosci_ = () => PropertiesService.getScriptProperties();

// ───────── Menu w Arkuszu ─────────

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Zakupy cykliczne')
    .addItem('1. Przygotuj arkusz', 'przygotuj')
    .addItem('2. Wyślij mi link do telefonu', 'wyslijLink')
    .addSeparator()
    .addItem('Zmień klucz dostępu', 'zmienKlucz')
    .addToUi();
}

function przygotuj() {
  wlasciwosci_().setProperty('arkusz', SpreadsheetApp.getActiveSpreadsheet().getId());
  klucz_();
  Object.keys(ARKUSZE).forEach(arkusz_);
  SpreadsheetApp.getUi().alert('Gotowe', 'Arkusz jest przygotowany. Teraz w edytorze Apps Script wybierz: Wdróż → Nowe wdrożenie → Aplikacja internetowa. Dalej prowadzi README.', SpreadsheetApp.getUi().ButtonSet.OK);
}

function wyslijLink() {
  const ui = SpreadsheetApp.getUi(), adres = wlasciwosci_().getProperty('adres');
  if (!adres) {
    ui.alert('Najpierw wdrożenie', 'W edytorze Apps Script wybierz: Wdróż → Nowe wdrożenie → Aplikacja internetowa, a potem otwórz adres, który się pokaże. Mail z linkiem przyjdzie sam.', ui.ButtonSet.OK);
    return;
  }
  mailZLinkiem_(adres);
  ui.alert('Wysłane', 'Mail z linkiem jest w Twojej skrzynce. Otwórz go na telefonie.', ui.ButtonSet.OK);
}

function zmienKlucz() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Zmienić klucz dostępu?', 'Telefony i komputery połączone starym kluczem stracą dostęp. Dane zostają bez zmian. Potem wybierz „2. Wyślij mi link do telefonu”.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  wlasciwosci_().setProperty('klucz', nowyKlucz_());
  ui.alert('Klucz zmieniony', 'Stary klucz już nie działa. Wyślij sobie nowy link do telefonu.', ui.ButtonSet.OK);
}

const nowyKlucz_ = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');

function klucz_() {
  const w = wlasciwosci_();
  if (!w.getProperty('klucz')) w.setProperty('klucz', nowyKlucz_());
  return w.getProperty('klucz');
}

function mailZLinkiem_(adres) {
  const klucz = klucz_();
  const link = ADRES_APLIKACJI + '#/polacz/' + Utilities.base64EncodeWebSafe(JSON.stringify({ u: adres, k: klucz })).replace(/=+$/, '');
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: 'Zakupy cykliczne: połącz telefon',
    htmlBody: '<p>Otwórz ten link na telefonie, a aplikacja połączy się z Twoim Arkuszem:</p>' +
      '<p><a href="' + link + '">Połącz telefon</a></p>' +
      '<p>Możesz też wpisać dane ręcznie w ustawieniach aplikacji.<br>Adres skryptu: ' + adres + '<br>Klucz dostępu: ' + klucz + '</p>' +
      '<p>Nie przesyłaj tej wiadomości nikomu, bo daje dostęp do Twoich danych.</p>',
  });
}

// ───────── Połączenie z telefonem ─────────

/** Otwarcie adresu skryptu wysyła właścicielowi mail z linkiem. Klucza nie widać na stronie. */
function doGet() {
  const w = wlasciwosci_(), adres = ScriptApp.getService().getUrl();
  let tekst = 'Wysłałem maila z linkiem do połączenia telefonu. Sprawdź swoją skrzynkę.';
  if (!w.getProperty('arkusz')) tekst = 'Najpierw w Arkuszu wybierz menu: Zakupy cykliczne → 1. Przygotuj arkusz.';
  else if (Date.now() - Number(w.getProperty('mailKiedy') || 0) < 2 * 60 * 1000) tekst = 'Mail z linkiem poszedł przed chwilą. Jeśli go nie ma, sprawdź spam i odśwież tę stronę za 2 minuty.';
  else {
    w.setProperties({ mailKiedy: String(Date.now()), adres: adres });
    mailZLinkiem_(adres);
  }
  return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width"><p style="font:18px sans-serif;padding:24px">' + tekst + '</p>');
}

function doPost(e) {
  let wynik;
  try {
    const d = JSON.parse(e.postData.contents);
    if (!d.klucz || d.klucz !== wlasciwosci_().getProperty('klucz')) throw blad_('KLUCZ', 'Ten klucz dostępu nie działa. Połącz telefon ponownie.');
    const akcje = { stan: stan_, synchronizuj: synchronizuj_ };
    if (!akcje[d.akcja]) throw blad_('AKCJA', 'Skrypt nie zna tego polecenia. Wklej nowszą wersję Kod.gs.');
    wynik = Object.assign({ ok: true, wersja: WERSJA }, akcje[d.akcja](d));
  } catch (x) {
    wynik = { ok: false, kod: x.kod || 'BLAD', blad: x.kod ? x.message : 'Błąd skryptu: ' + x.message };
  }
  return ContentService.createTextOutput(JSON.stringify(wynik)).setMimeType(ContentService.MimeType.JSON);
}

function blad_(kod, tekst) { const e = new Error(tekst); e.kod = kod; return e; }

function stan_() {
  const s = skoroszyt_();
  return { nazwa: s.getName(), url: s.getUrl(), produktow: wczytaj_('produkt').rekordy.filter(r => !r.usun).length };
}

/**
 * Zapisuje zmiany z telefonu i oddaje te, które przyszły skądinąd od rewizji d.od.
 * Przy dwóch wersjach tego samego wpisu wygrywa nowsza, więc powtórna wysyłka nic nie psuje.
 */
function synchronizuj_(d) {
  const blokada = LockService.getScriptLock();
  blokada.waitLock(30000);
  try {
    const w = wlasciwosci_(), dane = {}, przyjete = {};
    Object.keys(ARKUSZE).forEach(t => { dane[t] = wczytaj_(t); });
    const nowe = (d.rekordy || []).filter(r => {
      if (!r || !r.id || !r.zm || !dane[r.typ]) return false;
      const jest = dane[r.typ].wgId[r.id];
      return !jest || jest.zm < r.zm;
    });
    let rewizja = Number(w.getProperty('rewizja') || 0);
    if (nowe.length) {
      rewizja++;
      const nazwy = {};
      dane.produkt.rekordy.concat(nowe.filter(r => r.typ === 'produkt')).forEach(p => { nazwy[p.id] = p.nazwa; });
      const kategorie = nowe.concat(dane.ustawienia.rekordy).filter(r => r.id === 'kategorie')[0];
      const kontekst = { nazwy: nazwy, kategorie: kategorie ? kategorie.lista : null };
      // Rewizja najpierw: gdyby zapis się urwał, telefon wyśle wszystko jeszcze raz.
      w.setProperty('rewizja', String(rewizja));
      Object.keys(ARKUSZE).forEach(t => zapisz_(t, nowe.filter(r => r.typ === t), dane[t], rewizja, kontekst));
      SpreadsheetApp.flush();
      nowe.forEach(r => { przyjete[r.id] = true; });
    }
    const od = Number(d.od || 0), wyslane = {};
    (d.rekordy || []).forEach(r => { wyslane[r.id] = r.zm; });
    const zwrot = [];
    Object.keys(dane).forEach(t => dane[t].rekordy.forEach(r => {
      if (przyjete[r.id]) return;
      if (dane[t].rewizje[r.id] > od || (wyslane[r.id] && r.zm > wyslane[r.id])) zwrot.push(ARKUSZE[t].duze ? duzyRekord_(dane[t], r.id) : r);
    }));
    return { rewizja: rewizja, rekordy: zwrot };
  } finally { blokada.releaseLock(); }
}

// ───────── Arkusze ─────────

function skoroszyt_() {
  const id = wlasciwosci_().getProperty('arkusz');
  if (!id) throw blad_('ARKUSZ', 'Arkusz nie jest przygotowany. Wybierz w nim menu: Zakupy cykliczne → 1. Przygotuj arkusz.');
  return SpreadsheetApp.openById(id);
}

function arkusz_(typ) {
  const o = ARKUSZE[typ], s = skoroszyt_(), naglowki = o.kolumny.concat(TECHNICZNE);
  let a = s.getSheetByName(o.nazwa);
  if (a) return a;
  a = s.insertSheet(o.nazwa);
  a.getRange(1, 1, a.getMaxRows(), naglowki.length).setNumberFormat('@'); // tekst, żeby kody nie traciły zer
  ['Ile', 'Cena za opakowanie', 'Razem', 'Przypomnij (dni przed)'].forEach(n => {
    const k = naglowki.indexOf(n) + 1;
    if (k) a.getRange(2, k, a.getMaxRows() - 1, 1).setNumberFormat(n === 'Cena za opakowanie' || n === 'Razem' ? '0.00' : '0');
  });
  a.getRange(1, 1, 1, naglowki.length).setValues([naglowki]).setFontWeight('bold');
  a.setFrozenRows(1);
  a.hideColumns(o.kolumny.length + 1, TECHNICZNE.length);
  a.protect().setDescription('Zmieniaj dane w aplikacji. Poprawki wpisane tutaj do niej nie trafią.').setWarningOnly(true);
  return a;
}

function wczytaj_(typ) {
  const a = arkusz_(typ), n = a.getLastRow() - 1, szer = ARKUSZE[typ].kolumny.length;
  const wynik = { arkusz: a, rekordy: [], wgId: {}, rewizje: {}, wiersze: {}, ostatni: n + 1 };
  if (n < 1) return wynik;
  if (ARKUSZE[typ].duze) {
    a.getRange(2, szer, n, 5).getValues().forEach((w, i) => { // Znacznik czasu, ID, Zmieniono, Usunięte, Rewizja
      if (!w[1]) return;
      const r = { id: w[1], typ: typ, zm: Number(w[0]) };
      wynik.rekordy.push(r);
      wynik.wgId[r.id] = r;
      wynik.rewizje[r.id] = Number(w[4]);
      wynik.wiersze[r.id] = i + 2;
    });
    return wynik;
  }
  a.getRange(2, szer + 1, n, TECHNICZNE.length).getValues().forEach((w, i) => {
    if (!w[0] || !w[4]) return;
    const r = JSON.parse(w[4]);
    wynik.rekordy.push(r);
    wynik.wgId[r.id] = r;
    wynik.rewizje[r.id] = Number(w[3]);
    wynik.wiersze[r.id] = i + 2;
  });
  return wynik;
}

function duzyRekord_(dane, id) {
  return JSON.parse(dane.arkusz.getRange(dane.wiersze[id], ARKUSZE.zdjecie.kolumny.length + TECHNICZNE.length, 1, 1).getValues()[0][0]);
}

function zapisz_(typ, rekordy, dane, rewizja, kontekst) {
  if (!rekordy.length) return;
  const o = ARKUSZE[typ], a = dane.arkusz, dopisz = [];
  rekordy.forEach(r => {
    const w = o.wiersz(r, kontekst).concat([r.id, Utilities.formatDate(new Date(r.zm), STREFA, 'yyyy-MM-dd HH:mm:ss'), r.usun ? 'tak' : '', rewizja, JSON.stringify(r)]).map(czysty_);
    if (dane.wiersze[r.id]) a.getRange(dane.wiersze[r.id], 1, 1, w.length).setValues([w]);
    else dopisz.push(w);
  });
  if (!dopisz.length) return;
  const od = dane.ostatni + 1, brakuje = od + dopisz.length - 1 - a.getMaxRows();
  if (brakuje > 0) a.insertRowsAfter(a.getMaxRows(), brakuje + 200);
  a.getRange(od, 1, dopisz.length, dopisz[0].length).setValues(dopisz);
}

/** Apostrof chroni przed odczytaniem tekstu jako formuły. */
function czysty_(v) {
  if (v === null || v === undefined) return '';
  return typeof v === 'string' && /^[=+\-@']/.test(v) ? "'" + v : v;
}

function wierszProduktu_(p, k) {
  const x = p.parametry[p.parametry.length - 1], kat = (k.kategorie || []).filter(c => c.id === p.kategoria)[0];
  const zuzycie = x.tryb === 'dawka' ? x.dawka + ' ' + x.jednostkaDawki + ({ tydzien: ' tygodniowo', miesiac: ' miesięcznie' }[x.okres] || ' dziennie') : x.szacunek ? 'starcza na ' + x.szacunek + ' dni' : '';
  return [p.nazwa, kat ? kat.nazwa : p.kategoria, x.wielkosc ? x.wielkosc + ' ' + x.jednostka : '', zuzycie, x.naZapas ? 'tak' : '', p.przypomnij, p.sklep, p.link, p.ean, p.notatka];
}

function wierszZdarzenia_(z, k) {
  const ile = z.rodzaj === 'zakup' ? z.ile || 1 : z.rodzaj === 'stan' ? z.zapas : '';
  return [z.data, k.nazwy[z.pid] || '', CO[z.rodzaj] || z.rodzaj, ile, z.cena || '', z.cena ? z.cena * (z.ile || 1) : '', z.sklep || ''];
}
