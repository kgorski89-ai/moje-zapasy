/**
 * ZAKUPY CYKLICZNE – część w Arkuszu Google (wersja 0.5)
 *
 * Wklej ten plik w: Arkusz → Rozszerzenia → Apps Script (plik Kod.gs). Instrukcja krok po kroku: README.md.
 *
 * Co robi: przyjmuje zmiany z telefonu, zapisuje je w arkuszach „Produkty”, „Zdarzenia”, „Ustawienia” i „Zdjęcia”
 * i oddaje te, których telefon jeszcze nie zna. Wczytuje linki wpisane w arkuszu „Produkty” w kolumnie „Link”.
 * W soboty wysyła mail z listą zakupów. Niczego nie kasuje: usunięte wpisy mają znacznik „tak” w kolumnie „Usunięte”.
 * Klucz dostępu jest we właściwościach skryptu, a nie w tym pliku.
 */
const WERSJA = '0.5';
const ADRES_APLIKACJI = 'https://kgorski89-ai.github.io/moje-zapasy/';
const STREFA = 'Europe/Warsaw';

/** Kolumny techniczne są zawsze na końcu. Aplikacja czyta je i kolumnę „Link”, reszta jest do przeglądania. */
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
    .addItem('3. Włącz cotygodniowy mail', 'wlaczMail')
    .addSeparator()
    .addItem('Wyślij cotygodniowy mail teraz', 'mailTeraz')
    .addItem('Wyłącz cotygodniowy mail', 'wylaczMail')
    .addItem('Zmień klucz dostępu', 'zmienKlucz')
    .addToUi();
}

function przygotuj() {
  wlasciwosci_().setProperty('arkusz', SpreadsheetApp.getActiveSpreadsheet().getId());
  klucz_();
  Object.keys(ARKUSZE).forEach(arkusz_);
  otworzLinki_();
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
    const akcje = { stan: stan_, synchronizuj: synchronizuj_, mail: mail_ };
    if (!akcje[d.akcja]) throw blad_('AKCJA', 'Skrypt nie zna tego polecenia. Wklej nowszą wersję Kod.gs.');
    wynik = Object.assign({ ok: true, wersja: WERSJA, mail: wlasciwosci_().getProperty('mail') || '' }, akcje[d.akcja](d));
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
    const zArkusza = dolaczLinki_(nowe, dane.produkt);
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
    const zwrot = zArkusza.slice();
    Object.keys(dane).forEach(t => dane[t].rekordy.forEach(r => {
      if (przyjete[r.id]) return;
      if (dane[t].rewizje[r.id] > od || (wyslane[r.id] && r.zm > wyslane[r.id])) zwrot.push(ARKUSZE[t].duze ? duzyRekord_(dane[t], r.id) : r);
    }));
    return { rewizja: rewizja, rekordy: zwrot };
  } finally { blokada.releaseLock(); }
}

// ───────── Cotygodniowy mail ─────────

const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const dzis_ = () => Utilities.formatDate(new Date(), STREFA, 'yyyy-MM-dd');
const mojAdres_ = () => wlasciwosci_().getProperty('mail') || Session.getEffectiveUser().getEmail();

function wlaczMail() {
  const ui = SpreadsheetApp.getUi(), w = wlasciwosci_();
  const o = ui.prompt('Cotygodniowy mail', 'Lista zakupów będzie przychodzić w soboty między 16:00 a 16:30 na adres ' + mojAdres_() + '. Kliknij OK albo najpierw wpisz inny adres.', ui.ButtonSet.OK_CANCEL);
  if (o.getSelectedButton() !== ui.Button.OK) return;
  const adres = o.getResponseText().trim() || mojAdres_();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(adres)) {
    ui.alert('Sprawdź adres', '„' + adres + '” nie wygląda na adres e-mail. Wybierz to polecenie jeszcze raz.', ui.ButtonSet.OK);
    return;
  }
  usunWyzwalacze_();
  ScriptApp.newTrigger('cotygodniowyMail').timeBased().everyDays(1).atHour(16).nearMinute(15).inTimezone(STREFA).create();
  w.setProperties({ mail: adres, mailOstatni: Prognoza.dodaj(dzis_(), -1) });
  try { otworzLinki_(); } catch (x) { /* to tylko wygoda, mail działa i bez tego */ }
  wyslijMail_();
  ui.alert('Włączone', 'Próbny mail jest już w skrzynce ' + adres + '. Następne przyjdą w soboty między 16:00 a 16:30.', ui.ButtonSet.OK);
}

function wylaczMail() {
  const ui = SpreadsheetApp.getUi();
  usunWyzwalacze_();
  wlasciwosci_().setProperty('mail', '');
  ui.alert('Wyłączone', 'Cotygodniowy mail nie będzie już przychodził.', ui.ButtonSet.OK);
}

function mailTeraz() {
  const ui = SpreadsheetApp.getUi();
  ui.alert('Wysłane', 'Mail jest w skrzynce ' + wyslijMail_() + '.', ui.ButtonSet.OK);
}

function usunWyzwalacze_() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'cotygodniowyMail').forEach(t => ScriptApp.deleteTrigger(t));
}

/**
 * Uruchamia się codziennie po 16:00, bo przy takim wyzwalaczu Google podaje dokładność 15 minut.
 * Wysyła tylko w sobotę. Gdy w sobotę coś zawiodło, nadrabia to następnego dnia.
 */
function cotygodniowyMail() {
  const w = wlasciwosci_(), dzis = dzis_();
  const sobota = Prognoza.dodaj(dzis, -((new Date(dzis + 'T12:00:00Z').getUTCDay() + 1) % 7));
  if (!w.getProperty('mail') || (w.getProperty('mailOstatni') || '') >= sobota) return;
  wyslijMail_();
  w.setProperty('mailOstatni', dzis);
}

function wyslijMail_() {
  const blokada = LockService.getScriptLock(), adres = mojAdres_();
  blokada.waitLock(30000);
  let m;
  try { m = trescMaila_(dzis_()); } finally { blokada.releaseLock(); }
  MailApp.sendEmail({ to: adres, subject: m.temat, body: m.tekst, htmlBody: m.html, name: 'Zakupy cykliczne' });
  return adres;
}

const mail_ = () => ({ adres: wyslijMail_() });

const esc_ = t => String(t === null || t === undefined ? '' : t).replace(/[&<>"']/g, z => '&#' + z.charCodeAt(0) + ';');
const data_ = (d, dzis) => Number(d.slice(8)) + ' ' + MIESIACE[Number(d.slice(5, 7)) - 1] + (d.slice(0, 4) === dzis.slice(0, 4) ? '' : ' ' + d.slice(0, 4));
const zl_ = n => n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0zł';
const ileDni_ = x => (x.w.dni === null ? 1e9 : x.w.dni);
const dni_ = n => n + (n === 1 ? ' dzień' : ' dni');
const ceneo_ = nazwa => 'https://www.ceneo.pl/;szukaj-' + nazwa.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map(encodeURIComponent).join('+');

function kiedyKoniec_(w, dzis) {
  if (w.skonczone) return 'Skończyło się ' + (w.dni === 0 ? 'dziś' : data_(w.koniec, dzis));
  if (w.dni < 0) return 'Miało się skończyć ' + data_(w.koniec, dzis);
  if (w.dni < 2) return w.dni ? 'Kończy się jutro' : 'Kończy się dziś';
  return 'Do ' + data_(w.koniec, dzis) + ', zostało ' + dni_(w.dni);
}

// Podpowiedzi, co zamówić razem w jednym sklepie. Co do nich trafia, ustala Prognoza.razem().
const RAZEM = 'Zamów razem', DORZUC = 'Możesz dorzucić, bo skończy się w ciągu 6 tygodni:', SPRAWDZ = 'Bez prognozy, sprawdź, ile zostało: ';
const nazwy_ = l => l.map(x => x.p.nazwa).join(', ');
const zamow_ = x => (/^https?:\/\//i.test(x.link || '') ? x.link : '');

function razemTekst_(s, dzis) {
  return ['– ' + s.sklep + ', z tej listy: ' + nazwy_(s.lista)]
    .concat(s.dorzuc.length ? ['  ' + DORZUC] : [], s.dorzuc.map(x => '  · ' + x.p.nazwa + '. ' + kiedyKoniec_(x.w, dzis) + (zamow_(x) ? '\n    Zamów: ' + zamow_(x) : '')))
    .concat(s.sprawdz.length ? ['  ' + SPRAWDZ + nazwy_(s.sprawdz)] : []).join('\n');
}

function razemHtml_(s, dzis, nazwa, guzik) {
  const akapit = t => '<p style="margin:10px 0 0">' + t + '</p>';
  return '<div style="padding:12px 0;border-top:1px solid #d3d7de"><b style="font-size:17px">' + esc_(s.sklep) + '</b><br>Z tej listy: ' + esc_(nazwy_(s.lista)) +
    (s.dorzuc.length ? akapit(DORZUC) + s.dorzuc.map(x => akapit(nazwa(x.p) + '<br>' + esc_(kiedyKoniec_(x.w, dzis)) + (zamow_(x) ? '<br>' + guzik('Zamów', zamow_(x)) : ''))).join('') : '') +
    (s.sprawdz.length ? akapit(SPRAWDZ + s.sprawdz.map(x => nazwa(x.p)).join(', ')) : '') + '</div>';
}

/** Treść maila na dany dzień. Niczego nie zapisuje. */
function trescMaila_(dzis) {
  const dane = wczytaj_('produkt'), linki = linkiZArkusza_(dane), zdarzenia = {}, sumowane = [];
  wczytaj_('zdarzenie').rekordy.forEach(z => { if (!z.usun) (zdarzenia[z.pid] = zdarzenia[z.pid] || []).push(z); });
  const produkty = dane.rekordy.filter(p => !p.usun).map(p => (p.id in linki ? Object.assign({}, p, { link: linki[p.id] }) : p));
  const pozycje = produkty.map(p => {
    const z = zdarzenia[p.id] || [];
    sumowane.push.apply(sumowane, z);
    return { p: p, w: Prognoza.policz(p, z, dzis), link: p.link, cena: Prognoza.ostatniaCena(z), sklep: Prognoza.sklepProduktu(p, z, produkty) };
  }).sort((a, b) => ileDni_(a) - ileDni_(b) || (a.p.nazwa < b.p.nazwa ? -1 : 1));
  const grupy = [['Kup teraz', 'kup', '#fbdcd7', '#8f1d13'], ['Wkrótce', 'wkrotce', '#fce9b8', '#6b4500']]
    .map(g => ({ tytul: g[0], tlo: g[2], kolor: g[3], lista: pozycje.filter(x => x.w.status === g[1] && Prognoza.doMaila(x.w)) })).filter(g => g.lista.length);
  const lista = grupy.reduce((l, g) => l.concat(g.lista), []), prosby = pozycje.filter(x => x.w.prosba), razem = Prognoza.razem(pozycje);
  const wydane = Prognoza.suma(sumowane, Prognoza.dodaj(dzis, -27), dzis);

  const nic = 'W tym tygodniu nic nie musisz kupować', krotko = n => { const t = n.replace(/\s+/g, ' '); return t.length > 40 ? t.slice(0, 39).trim() + '…' : t; };
  const temat = lista.length ? 'Kończy się: ' + lista.slice(0, 3).map(x => krotko(x.p.nazwa)).join(', ') + (lista.length > 3 ? ' i jeszcze ' + (lista.length - 3) : '') : nic;
  const wydatki = 'Wydatki z ostatnich 4 tygodni: ' + zl_(wydane);
  const adres = p => ADRES_APLIKACJI + '#/produkt/' + encodeURIComponent(p.id);
  const pytanie = x => 'Poprzednie opakowanie miało się skończyć ' + data_(x.w.prosba.data, dzis) + '. Otworzyłeś nowe?';
  const cena = x => (x.cena ? 'Ostatnio ' + zl_(x.cena.cena) + ' (' + data_(x.cena.data, dzis) + ')' : '');
  const przyciski = x => [/^https?:\/\//i.test(x.link || '') && ['Zamów', x.link], x.p.ean && ['Porównaj ceny', ceneo_(x.p.nazwa)]].filter(Boolean);

  const tekst = (lista.length ? grupy.map(g => g.tytul.toUpperCase() + '\n' + g.lista.map(x => ['– ' + x.p.nazwa, kiedyKoniec_(x.w, dzis), cena(x)].concat(przyciski(x).map(b => b[0] + ': ' + b[1])).filter(Boolean).join('\n  ')).join('\n')) : [nic + '.'])
    .concat(razem.length ? [RAZEM.toUpperCase() + '\n' + razem.map(s => razemTekst_(s, dzis)).join('\n')] : [])
    .concat(prosby.length ? ['DO POTWIERDZENIA\n' + prosby.map(x => '– ' + x.p.nazwa + '\n  ' + pytanie(x) + '\n  ' + adres(x.p)).join('\n')] : [])
    .concat([wydatki, 'Aplikacja: ' + ADRES_APLIKACJI]).join('\n\n');

  const h2 = t => '<h2 style="font-size:17px;line-height:1.3;margin:26px 0 4px">' + t + '</h2>';
  const guzik = (t, u) => '<a href="' + esc_(u) + '" style="display:inline-block;margin:8px 8px 0 0;padding:9px 14px;border-radius:10px;background:#e2e5ea;color:#16191d;font-weight:bold;text-decoration:none">' + esc_(t) + '</a>';
  const nazwa = p => '<a href="' + esc_(adres(p)) + '" style="color:#16191d;font-size:17px;font-weight:bold;text-decoration:none">' + esc_(p.nazwa) + '</a>';
  const wiersz = (x, g) => '<tr><td style="width:58px;padding:12px 14px 12px 0;border-top:1px solid #d3d7de;vertical-align:top"><div style="width:58px;padding:9px 0;border-radius:10px;background:' + g.tlo + ';color:' + g.kolor + ';text-align:center;font-size:13px;line-height:1.2"><b style="font-size:22px">' + Math.max(0, x.w.dni) + '</b><br>' + (x.w.dni === 1 ? 'dzień' : 'dni') + '</div></td>' +
    '<td style="padding:12px 0;border-top:1px solid #d3d7de;vertical-align:top">' + nazwa(x.p) + '<br>' + esc_(kiedyKoniec_(x.w, dzis)) + (x.cena ? '<br><span style="color:#565d67">' + esc_(cena(x)) + '</span>' : '') +
    (przyciski(x).length ? '<br>' + przyciski(x).map(b => guzik(b[0], b[1])).join('') : '') + '</td></tr>';
  const html = '<div style="max-width:560px;margin:0 auto;padding:8px;font-family:Roboto,Arial,sans-serif;font-size:16px;line-height:1.45;color:#16191d">' +
    (lista.length ? grupy.map(g => h2(g.tytul) + '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:16px;line-height:1.45">' + g.lista.map(x => wiersz(x, g)).join('') + '</table>').join('') : '<p style="font-size:19px;font-weight:bold;margin:16px 0">' + nic + '.</p>') +
    (razem.length ? h2(RAZEM) + razem.map(s => razemHtml_(s, dzis, nazwa, guzik)).join('') : '') +
    (prosby.length ? h2('Do potwierdzenia') + prosby.map(x => '<p style="margin:0;padding:12px 0;border-top:1px solid #d3d7de">' + nazwa(x.p) + '<br>' + esc_(pytanie(x)) + '<br>' + guzik('Odpowiedz w aplikacji', adres(x.p)) + '</p>').join('') : '') +
    '<p style="margin:26px 0 0;padding-top:14px;border-top:1px solid #d3d7de">' + esc_(wydatki) + '</p>' +
    '<p style="margin:14px 0"><a href="' + ADRES_APLIKACJI + '" style="color:#1f3bb3;font-weight:bold">Otwórz aplikację</a></p></div>';
  return { temat: temat, tekst: tekst, html: html };
}

// ───────── Linki wpisane w Arkuszu ─────────

/** Adres sklepu w takiej postaci, w jakiej trzyma go aplikacja. Coś, co nie jest adresem, daje null. */
function link_(t) {
  let u = String(t || '').trim();
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
  return /^https?:\/\/[^\s"<>\/:]+\.[^\s"<>\/:]{2,}([\/?#:][^\s"<>]*)?$/i.test(u) ? u : null;
}

/** Produkty, przy których kolumna „Link” różni się od tego, co zapisała aplikacja: { id: nowy link }. */
function linkiZArkusza_(dane) {
  const n = dane.ostatni - 1, k = ARKUSZE.produkt.kolumny.indexOf('Link') + 1, zmiany = {};
  if (n < 1) return zmiany;
  const nazwy = dane.arkusz.getRange(2, 1, n, 1).getValues(), komorki = dane.arkusz.getRange(2, k, n, 1), linki = komorki.getValues();
  let bogate = null;
  dane.rekordy.forEach(p => {
    const i = dane.wiersze[p.id] - 2, wpisane = String(linki[i][0]).trim();
    // Inna nazwa w wierszu oznacza, że ktoś posortował tylko część kolumn. Link trafiłby wtedy do złego produktu.
    if (p.usun || wpisane === (p.link || '') || String(nazwy[i][0]) !== String(p.nazwa)) return;
    if (!wpisane) { zmiany[p.id] = ''; return; }
    let nowy = link_(wpisane);
    if (!nowy) { // tekst z ukrytym linkiem, na przykład wklejony ze strony sklepu
      bogate = bogate || komorki.getRichTextValues();
      nowy = link_(bogate[i][0] && bogate[i][0].getLinkUrl());
    }
    if (nowy && nowy !== p.link) zmiany[p.id] = nowy;
  });
  return zmiany;
}

/** Dopisuje linki z Arkusza do zmian z telefonu. Zwraca rekordy, które telefon ma dostać z powrotem. */
function dolaczLinki_(nowe, dane) {
  const linki = linkiZArkusza_(dane), zwrot = [];
  Object.keys(linki).forEach(id => {
    const stary = dane.wgId[id], i = nowe.findIndex(r => r.id === id), baza = i < 0 ? stary : nowe[i];
    if (i >= 0 && (baza.usun || (baza.link || '') !== (stary.link || ''))) return; // link zmieniono też w telefonie
    const r = Object.assign({}, baza, { link: linki[id], zm: Math.max(Date.now(), baza.zm + 1) });
    if (i < 0) nowe.push(r); else nowe[i] = r;
    zwrot.push(r);
  });
  return zwrot;
}

/** Zdejmuje ostrzeżenie z kolumny „Link”, bo ją wolno zmieniać w Arkuszu. */
function otworzLinki_() {
  const a = arkusz_('produkt'), k = ARKUSZE.produkt.kolumny.indexOf('Link') + 1;
  a.getRange(1, k).setNote('Tu możesz wkleić link do produktu w sklepie. Aplikacja wczyta go przy następnym otwarciu. Pozostałe kolumny zmieniaj w aplikacji.');
  const o = a.getProtections(SpreadsheetApp.ProtectionType.SHEET)[0];
  if (o) o.setDescription('Zmieniaj dane w aplikacji. Z tej karty trafia do niej tylko kolumna „Link”.').setUnprotectedRanges([a.getRange(2, k, a.getMaxRows() - 1, 1)]);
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

// ═════════ PROGNOZA: dokładna kopia pliku docs/js/prognoza.js. Zmieniaj tylko tam. ═════════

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
