// Testy cotygodniowego maila, linków wpisanych w Arkuszu i ekranu wydatków. Prawdziwy Kod.gs, udawany Google.
// UWAGA: czyszczą dane podglądu (tylko localhost). W konsoli podglądu wpisz:
//   (await import('/test/testy-maila.js')).default()
import { udawanyGoogle } from '/test/udawany-google.js';
import { cz, czystyPodglad, dzien, idz, karta, klik, q, qa, wpisz, wyniki } from '/test/pomoc.js';

export default async function testy() {
  const D = await import('/js/dane.js'), Y = await import('/js/synchronizacja.js'), C = await import('/js/config.js');
  const P = globalThis.Prognoza, { S } = D, { w, ok } = wyniki(), b = t => t.replace(/\u00a0/g, ' ');
  await czystyPodglad(D, Y);
  const g = await udawanyGoogle();

  // ── Mail liczy dokładnie to samo co aplikacja
  const pobierz = async u => (await fetch(u)).text();
  const kod = await pobierz('/google/Kod.gs'), prognoza = await pobierz('/js/prognoza.js');
  ok('Kod.gs ma aktualną kopię prognozy', kod.endsWith(prognoza), true);
  ok('wersja skryptu', kod.match(/const WERSJA = '(.+?)'/)[1], '0.5');

  // ── Produkty: scenariusz 6, sobota 27.02.2027
  let nr = 0;
  const prod = (id, nazwa, reszta = {}, par = {}) => ({ id, typ: 'produkt', nazwa, kategoria: 'inne', przypomnij: 7, dodano: '2026-01-01', sklep: '', link: '', ean: '', notatka: '', ...reszta, parametry: [{ od: '', tryb: 'czas', szacunek: 30, naZapas: false, ...par }] });
  const zd = (pid, rodzaj, data, reszta = {}) => ({ id: `z${++nr}`, typ: 'zdarzenie', pid, rodzaj, data, utw: nr, ...reszta });
  const SOB = '2027-02-27';
  D.zapisz(
    prod('karma', 'Karma', { kategoria: 'pies', link: 'https://sklep.example/karma?a=1&b=2', ean: '5900512300108' }, { tryb: 'dawka', wielkosc: 12, jednostka: 'kg', dawka: 250, jednostkaDawki: 'g', naZapas: true }),
    zd('karma', 'zakup', '2026-12-01', { ile: 2, cena: 189.5 }), zd('karma', 'otwarte', '2026-12-01'), zd('karma', 'otwarte', '2027-01-18', { potwierdza: true }),
    prod('kreatyna', 'Kreatyna <b>', { kategoria: 'sport' }, { szacunek: 28 }), zd('kreatyna', 'zakup', '2027-02-01', { cena: 49.9 }), zd('kreatyna', 'koniec', '2027-02-25'),
    prod('filtr', 'Filtr', { kategoria: 'ekspres', ean: '96385074' }, { szacunek: 40 }), zd('filtr', 'zakup', '2027-01-31', { ile: 1, cena: 20 }),
    prod('leki', 'Leki psa', { kategoria: 'pies', przypomnij: 30 }, { szacunek: 60 }), zd('leki', 'zakup', '2027-01-20', { cena: 1100 }),
    prod('zel', 'Żel', { kategoria: 'chemia' }, { szacunek: 5, naZapas: true }), zd('zel', 'stan', '2027-02-26', { zapas: 2 }), zd('zel', 'otwarte', '2027-02-26'),
    prod('kawa', 'Kawa', {}, { szacunek: null }), zd('kawa', 'zakup', '2027-02-20', { cena: 89 }),
    prod('woda', 'Woda', {}, { szacunek: 100 }), zd('woda', 'zakup', '2027-02-20', { ile: 3 }),
    prod('tab', 'Tabletki', {}, { szacunek: 30, naZapas: true }), zd('tab', 'zakup', '2027-01-20', { ile: 2 }), zd('tab', 'otwarte', '2027-01-20'),
    prod('stary', 'Usunięty', { usun: 1 }, { szacunek: 3 }), zd('stary', 'zakup', '2027-02-20', { cena: 500 }),
  );
  g.przygotuj();
  await Y.polacz(`${location.origin}/exec`, g.wl.get('klucz'), { nazwa: 'A', url: 'https://docs.google.com/x', wersja: '0.4', mail: '' });
  ok('dane w Arkuszu', S.kolejka.size, 0);
  const m = g.trescMaila_(SOB), okno = document.createElement('div'); okno.innerHTML = m.html;
  ok('temat', m.temat, 'Kończy się: Kreatyna <b>, Leki psa, Karma i jeszcze 2');
  ok('tekst maila', b(m.tekst), `KUP TERAZ
– Kreatyna <b>
  Skończyło się 25 lutego
  Ostatnio 49,90 zł (1 lutego)
– Leki psa
  Do 21 marca, zostało 22 dni
  Ostatnio 1 100,00 zł (20 stycznia)

WKRÓTCE
– Karma
  Do 7 marca, zostało 8 dni
  Ostatnio 189,50 zł (1 grudnia 2026)
  Zamów: https://sklep.example/karma?a=1&b=2
  Porównaj ceny: https://www.ceneo.pl/;szukaj-Karma
– Żel
  Do 8 marca, zostało 9 dni
– Filtr
  Do 12 marca, zostało 13 dni
  Ostatnio 20,00 zł (31 stycznia)
  Porównaj ceny: https://www.ceneo.pl/;szukaj-Filtr

DO POTWIERDZENIA
– Tabletki
  Poprzednie opakowanie miało się skończyć 19 lutego. Otworzyłeś nowe?
  https://kgorski89-ai.github.io/moje-zapasy/#/produkt/tab

Wydatki z ostatnich 4 tygodni: 158,90 zł

Aplikacja: https://kgorski89-ai.github.io/moje-zapasy/`);
  ok('dni w ramkach', [...okno.querySelectorAll('tr')].map(x => [x.querySelector('a').textContent, x.querySelector('b').textContent]), [['Kreatyna <b>', '0'], ['Leki psa', '22'], ['Karma', '8'], ['Żel', '9'], ['Filtr', '13']]);
  ok('link „Zamów” bez zmian', [...okno.querySelectorAll('a')].find(x => x.textContent === 'Zamów').href, 'https://sklep.example/karma?a=1&b=2');
  await dzien(SOB);
  const naEkranie = s => qa(`.g-${s} .karta strong`).map(x => x.textContent).toSorted();
  ok('to samo „Kup teraz” co w aplikacji', naEkranie('kup'), ['Kreatyna <b>', 'Leki psa']);
  ok('„Wkrótce” takie jak w aplikacji, także z zapasem', [naEkranie('wkrotce'), D.prognoza(D.produkt('zel')).zapas], [['Filtr', 'Karma', 'Żel'], 1]);
  ok('adres Ceneo jak w aplikacji', b(m.tekst).includes(C.adresCeneo('Karma')), true);

  // ── Tydzień bez zakupów i pusta lista
  const cisza = g.trescMaila_('2026-12-05');
  ok('nic się nie kończy', [cisza.temat, b(cisza.tekst).split('\n\n')], ['W tym tygodniu nic nie musisz kupować', ['W tym tygodniu nic nie musisz kupować.', 'Wydatki z ostatnich 4 tygodni: 379,00 zł', 'Aplikacja: https://kgorski89-ai.github.io/moje-zapasy/']]);

  // ── Włączenie, sobota 16:00, zmiana czasu, awaria
  g.teraz = new Date('2026-12-30T10:00:00Z'); g.maile.length = 0;
  g.odpowiedz = { tekst: 'zły adres' }; g.wlaczMail(); ok('zły adres nie włącza', [g.wyzwalacze.length, g.maile.length, g.okna.at(-1).startsWith('Sprawdź adres')], [0, 0, true]);
  g.odpowiedz = { guzik: 'CANCEL' }; g.wlaczMail(); ok('anulowanie nic nie robi', g.wyzwalacze.length, 0);
  g.odpowiedz = {}; g.wlaczMail(); g.wlaczMail();
  const wyz = g.wyzwalacze[0];
  ok('jeden wyzwalacz po 16:00 w Warszawie', [g.wyzwalacze.length, wyz.funkcja, wyz.everyDays, wyz.atHour, wyz.nearMinute, wyz.inTimezone], [1, 'cotygodniowyMail', 1, 16, 15, 'Europe/Warsaw']);
  ok('próbny mail od razu', [g.maile.length, g.maile[0].to, g.maile[0].name], [2, 'ja@example.com', 'Zakupy cykliczne']);
  const wyslane = d => { const n = g.maile.length; g.teraz = new Date(d); try { g.cotygodniowyMail(); } catch { return 'błąd'; } return g.maile.length - n; };
  const tydzien = od => Array.from({ length: 8 }, (_, i) => wyslane(new Date(Date.parse(od) + i * 864e5)));
  ok('tylko w sobotę 2.01', tydzien('2026-12-31T15:15:00Z'), [0, 0, 1, 0, 0, 0, 0, 0]);
  ok('dwa uruchomienia w sobotę to jeden mail', [wyslane('2027-01-09T15:01:00Z'), wyslane('2027-01-09T15:20:00Z')], [1, 0]);
  ok('zmiana czasu: 27.03 i 3.04, 30.10 i 6.11', ['2027-03-27T15:10:00Z', '2027-03-28T14:10:00Z', '2027-04-03T14:10:00Z', '2027-10-30T14:10:00Z', '2027-10-31T15:10:00Z', '2027-11-06T15:10:00Z'].map(wyslane), [1, 0, 1, 1, 0, 1]);
  const wysylka = g.karty.get('Produkty'); g.karty.delete('Produkty'); g.karty.set('Produkty', { getLastRow() { throw new Error('Awaria'); } });
  ok('awaria w sobotę, mail w niedzielę', [wyslane('2027-11-13T15:10:00Z'), (g.karty.set('Produkty', wysylka), wyslane('2027-11-14T15:10:00Z')), wyslane('2027-11-15T15:10:00Z')], ['błąd', 1, 0]);
  ok('włączony w sobotę rano przyjdzie po południu', (g.teraz = new Date('2027-11-20T08:00:00Z'), g.wlaczMail(), wyslane('2027-11-20T15:10:00Z')), 1);

  // ── Ustawienia w aplikacji
  await Y.odRazu(); await idz('#/ustawienia');
  ok('ustawienia pokazują adres', q('#o-mailu p').textContent, 'Lista zakupów przychodzi w soboty między 16:00 a 16:30 na adres ja@example.com.');
  const ile = g.maile.length; await klik('[data-a=mail]', 300);
  ok('„Wyślij mi ją teraz”', [g.maile.length - ile, q('#dymek span').textContent, q('[data-a=mail]').disabled], [1, 'Mail poszedł na adres ja@example.com.', false]);
  g.wylaczMail(); await Y.odRazu(); await cz(50);
  ok('po wyłączeniu', [g.wyzwalacze.length, q('#o-mailu p').textContent.startsWith('Wyłączony.'), wyslane('2027-11-27T15:10:00Z')], [0, true, 0]);
  g.staryskrypt = true; await Y.odRazu(); await cz(50); ok('stary skrypt: najpierw nowy Kod.gs', q('#o-mailu p').textContent.startsWith('Najpierw wklej'), true); g.staryskrypt = false; await Y.odRazu();

  // ── Linki wpisane w Arkuszu
  ok('co jest linkiem', ['sklep.pl/x', ' https://a.pl/b?c=d#e ', 'http://a.pl', 'kupić w Rossmannie', 'Rossmann', 'javascript:alert(1)', 'https://a.pl/"onclick', ''].map(g.link_), ['https://sklep.pl/x', 'https://a.pl/b?c=d#e', 'http://a.pl', null, null, null, null, null]);
  const kP = g.karty.get('Produkty'), wiersz = id => kP.dane.findIndex(x => x?.[11] === id), LINK = 8, link = id => D.produkt(id).link;
  const wpiszLink = (id, v) => { kP.dane[wiersz(id)][LINK] = v; };
  ok('kolumna „Link” bez ostrzeżenia', [kP.ochrona.wolne[0].k, kP.notatka.startsWith('Tu możesz wkleić link')], [LINK, true]);
  const rew = () => +g.wl.get('rewizja'), r0 = rew(); await Y.odRazu(); ok('bez zmian w Arkuszu nic się nie zapisuje', rew(), r0);
  wpiszLink('kawa', 'palarnia.example/kawa'); await Y.odRazu(); await cz(50);
  ok('link z Arkusza w aplikacji', [link('kawa'), kP.dane[wiersz('kawa')][LINK], S.kolejka.size, rew() - r0], ['https://palarnia.example/kawa', 'https://palarnia.example/kawa', 0, 1]);
  await Y.odRazu(); ok('wczytany raz', rew() - r0, 1);
  await dzien(SOB); ok('przycisk „Zamów”', karta('Kawa').querySelector('.pigulka').getAttribute('href'), 'https://palarnia.example/kawa');
  wpiszLink('woda', 'gdzieś w sklepie'); await Y.odRazu(); ok('zwykły tekst nie jest linkiem', [link('woda'), kP.dane[wiersz('woda')][LINK]], ['', 'gdzieś w sklepie']);
  kP.ukryte = { [`${wiersz('woda')}/${LINK}`]: 'https://woda.example/1' }; await Y.odRazu(); ok('link ukryty pod tekstem', link('woda'), 'https://woda.example/1');
  wpiszLink('filtr', 'https://filtr.example'); ok('mail zna link sprzed synchronizacji', g.trescMaila_(SOB).tekst.includes('Zamów: https://filtr.example'), true);
  g.siec = false; D.zapisz({ ...D.produkt('filtr'), notatka: 'z telefonu' }); await cz(20); g.siec = true; await Y.odRazu();
  ok('zmiana w telefonie i link z Arkusza naraz', [D.produkt('filtr').notatka, link('filtr'), kP.dane[wiersz('filtr')][10], S.kolejka.size], ['z telefonu', 'https://filtr.example', 'z telefonu', 0]);
  wpiszLink('filtr', 'https://arkusz.example'); D.zapisz({ ...D.produkt('filtr'), link: 'https://telefon.example' }); await Y.odRazu(); while (S.kolejka.size) await cz(20);
  ok('ten sam link zmieniony w obu miejscach: wygrywa telefon', [link('filtr'), kP.dane[wiersz('filtr')][LINK]], ['https://telefon.example', 'https://telefon.example']);
  wpiszLink('karma', ''); await Y.odRazu(); ok('wyczyszczona komórka usuwa link', link('karma'), '');
  const [w1, w2] = [wiersz('karma'), wiersz('kawa')]; for (let k = 1; k <= 10; k++) [kP.dane[w1][k], kP.dane[w2][k]] = [kP.dane[w2][k], kP.dane[w1][k]];
  await Y.odRazu(); ok('posortowane same widoczne kolumny nie mieszają linków', [link('karma'), link('kawa')], ['', 'https://palarnia.example/kawa']);
  for (let k = 1; k <= 10; k++) [kP.dane[w1][k], kP.dane[w2][k]] = [kP.dane[w2][k], kP.dane[w1][k]];
  g.teraz = null;

  // ── Wydatki
  await dzien(SOB); await idz('#/wydatki');
  const kwota = () => b(q('.kwota').textContent), slupki = () => qa('.slupki button').map(x => b(x.getAttribute('aria-label')));
  ok('luty', [q('.miesiac h2').textContent, kwota(), b(q('.porownanie').textContent)], ['luty 2027', '138,90 zł', 'styczeń: 1120 zł · średnio miesięcznie: 750 zł']);
  ok('słupki', slupki(), ['grudzień 2026: 379 zł', 'styczeń 2027: 1120 zł', 'luty 2027: 138,90 zł']);
  ok('kategorie z porównaniem', qa('.kategorie-kwoty li').map(x => [x.querySelector('b').textContent, b(x.querySelector('strong').textContent), b(x.querySelector('small').textContent)]),
    [['Inne', '89 zł', 'styczeń: 0 zł'], ['Sport', '49,90 zł', 'styczeń: 0 zł'], ['Pies', '0 zł', 'styczeń: 1100 zł'], ['Ekspres', '0 zł', 'styczeń: 20 zł']]);
  ok('zakupy bez ceny są widoczne', [qa('.wpisy:not(.proste) li').length, qa('.wpisy em').length, qa('.cicho')[0].textContent], [3, 1, '1 zakup bez ceny, nie jest wliczony. Dotknij, żeby ją dopisać.']);
  await klik('.miesiac-gora [data-a=miesiac]'); ok('poprzedni miesiąc', [q('.miesiac h2').textContent, kwota(), q('.slupki [aria-pressed=true]').dataset.m], ['styczeń 2027', '1120 zł', '2027-01']);
  await klik('.slupki button'); ok('miesiąc ze słupka', [q('.miesiac h2').textContent, kwota(), Boolean(q('.porownanie')), qa('.miesiac-gora button').length], ['grudzień 2026', '379 zł', false, 1]);
  await klik('.slupki [data-m="2027-02"]');
  await klik(q('.wpisy em').closest('button')); wpisz(q('#okno form'), { cena: '3,33' }); await klik('#okno button[value=tak]', 120);
  ok('dopisana cena od razu się liczy', [kwota(), qa('.wpisy em').length], ['148,89 zł', 0]);
  ok('mail liczy tak samo', b(g.trescMaila_(SOB).tekst).includes('4 tygodni: 158,90 zł'), true); // przed wysłaniem do Arkusza
  await Y.odRazu(); ok('po wysłaniu także', b(g.trescMaila_(SOB).tekst).includes('4 tygodni: 168,89 zł'), true);
  D.zapisz(...D.produkty().flatMap(x => D.zdarzenia(x.id)).map(r => ({ ...r, usun: 1 }))); await idz('#/'); await idz('#/wydatki');
  ok('bez zakupów', [kwota(), qa('.slupki').length, qa('.cicho').length], ['0 zł', 0, 2]);

  globalThis.__mail = m; globalThis.__dzis = undefined;
  return w;
}
