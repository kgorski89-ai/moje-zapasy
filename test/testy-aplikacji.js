// Testy całej aplikacji w przeglądarce: ekrany + zapis w telefonie + prawdziwy Kod.gs na udawanym arkuszu.
// UWAGA: czyszczą dane podglądu (tylko localhost). W konsoli podglądu wpisz:
//   (await import('/test/testy-aplikacji.js')).default()
import { udawanyGoogle } from '/test/udawany-google.js';

export default async function testy() {
  if (location.hostname !== 'localhost') throw new Error('Tylko na localhost');
  const D = await import('/js/dane.js'), Y = await import('/js/synchronizacja.js');
  const { S } = D;
  const w = [], cz = ms => new Promise(r => setTimeout(r, ms));
  const ok = (n, jest, ma) => { const z = JSON.stringify(jest) === JSON.stringify(ma); w.push(`${z ? 'OK  ' : 'BŁĄD'} ${n}${z ? '' : ` – jest ${JSON.stringify(jest)}, miało być ${JSON.stringify(ma)}`}`); };
  const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
  const klik = async (s, ms = 60) => { const e = typeof s === 'string' ? q(s) : s; if (!e) throw new Error(`Brak ${s}`);
    const zamkniecie = e.closest('#okno') && !e.dataset.krok ? new Promise((r, zle) => { q('#okno').addEventListener('close', r, { once: true }); setTimeout(() => zle(new Error('Okno się nie zamknęło')), 5000); }) : null;
    e.click(); await zamkniecie; await cz(ms); };
  const idz = async h => { location.hash = h; await cz(80); };
  const wpisz = (form, dane) => Object.entries(dane).forEach(([k, v]) => { const e = form.elements[k]; if (e.type === 'checkbox') e.checked = v; else e.value = v; form.dispatchEvent(new Event('x')); (e.length && !e.tagName ? e[0] : e).dispatchEvent(new Event('input', { bubbles: true })); });
  const dymek = t => { const b = qa('#dymek button').find(x => x.textContent === t); if (!b) throw new Error(`Brak w dymku: ${t}`); return b; };
  const karta = nazwa => qa('.karta').find(k => k.querySelector('strong')?.textContent === nazwa);
  const dodaj = async dane => { await idz('#/nowy'); wpisz(q('#formularz'), dane); q('#formularz').requestSubmit(); await cz(100); return D.produkty().find(p => p.nazwa === dane.nazwa); };
  const dzien = async d => { globalThis.__dzis = d; await idz('#/ustawienia'); await idz('#/'); };

  // Czysty podgląd
  await Y.rozlacz(); S.rek.clear(); S.kolejka.clear();
  await new Promise(r => { const o = indexedDB.open('zakupy-cykliczne'); o.onsuccess = () => { const t = o.result.transaction(['rekordy', 'kolejka'], 'readwrite'); t.objectStore('rekordy').clear(); t.objectStore('kolejka').clear(); t.oncomplete = r; }; });
  const g = await udawanyGoogle();

  // ── Dodawanie produktów
  await dzien('2026-12-01');
  ok('pusty ekran zaprasza do dodania', Boolean(q('.pusto a[href="#/nowy"]')), true);
  await idz('#/nowy'); q('#formularz').requestSubmit(); await cz(30);
  ok('bez nazwy nie zapisze', q('#blad-formularza').textContent, 'Wpisz nazwę produktu.');
  const karma = await dodaj({ nazwa: 'Karma <b>sucha</b>', kategoria: 'pies', tryb: 'dawka', wielkosc: '12', jednostka: 'kg', dawka: '250', jednostkaDawki: 'g', naZapas: true, ean: '5900512300108', link: 'sklep.example/karma' });
  ok('formularz zapisuje parametry', [karma.parametry[0].wielkosc, karma.parametry[0].dawka, karma.parametry[0].naZapas, karma.link], [12, 250, true, 'https://sklep.example/karma']);
  ok('znaki specjalne w nazwie są bezpieczne', [q('.karta strong').textContent, q('.karta strong b')], ['Karma <b>sucha</b>', null]);
  ok('Ceneo i Zamów', qa('.karta-dol a').map(a => a.getAttribute('href')), ['https://sklep.example/karma', 'https://www.ceneo.pl/;szukaj-5900512300108']);

  // ── Scenariusz 1 na ekranie
  await klik('[data-a="kupione-wiecej"]');
  await klik('#okno [data-krok="1"]');
  wpisz(q('#okno form'), { cena: '189,50', otwieram: true });
  await klik('#okno button[value=tak]', 150);
  let p = D.prognoza(karma);
  ok('2 worki, pierwszy otwarty', [p.zapas, p.koniecOtwartego, p.koniec], [1, '2027-01-18', '2027-03-07']);
  ok('ostatnia cena', q('.karta-dol .cena').textContent.replace(/\s/g, ' '), 'ostatnio 189,50 zł (1.12)');
  await dzien('2027-01-18');
  ok('18.01 pyta o otwarcie', q('.prosba h2').textContent, 'Karma <b>sucha</b>: otworzyłeś nowe opakowanie?');
  await klik('[data-a=trwa]'); ok('„Jeszcze nie”', [Boolean(q('.prosba')), D.prognoza(karma).zapas], [false, 1]);
  await klik(dymek('Cofnij')); ok('cofnięcie „Jeszcze nie”', Boolean(q('.prosba')), true);
  await klik('[data-a=potwierdz]'); ok('potwierdzenie', [Boolean(q('.prosba')), D.prognoza(karma).koniec], [false, '2027-03-07']);
  await dzien('2027-02-28'); ok('28.02 w „Kup teraz”', Boolean(q('.g-kup .karta')), true);

  // ── Bez zapasu: jedno kliknięcie i wcześniejszy zakup
  await dzien('2026-12-10');
  const kreatyna = await dodaj({ nazwa: 'Kreatyna', kategoria: 'sport', szacunek: '8', szacunekJedn: 'tyg', sklep: 'Sklep A' });
  ok('przed zakupem bez prognozy', Boolean(q('.g-nieznany .karta')), true);
  await klik(karta('Kreatyna').querySelector('.glowny'));
  await klik(karta('Kreatyna').querySelector('.glowny'));
  ok('podwójny dotyk to jeden zakup', D.zdarzenia(kreatyna.id).length, 1);
  await cz(1000);
  ok('koniec 4.02.2027', [D.prognoza(kreatyna).koniec, karta('Kreatyna').querySelector('.licznik b').textContent], ['2027-02-04', '56']);
  await dzien('2027-01-28');
  ok('28.01 kup teraz', Boolean(q('.g-kup .karta')), true);
  await klik(karta('Kreatyna').querySelector('.glowny'), 1000);
  ok('wcześniejszy zakup dolicza się na koniec', D.prognoza(kreatyna).koniec, '2027-04-01');
  await klik(dymek('Stare już się skończyło')); ok('stare już się skończyło', D.prognoza(kreatyna).koniec, '2027-03-25');
  await idz(`#/produkt/${kreatyna.id}`);
  await klik('.wpisy button'); await klik('#okno button[value=usun]', 100);
  ok('usunięcie zakupu', D.prognoza(kreatyna).koniec, '2027-02-04');
  await klik(dymek('Cofnij')); ok('cofnięcie usunięcia', D.prognoza(kreatyna).koniec, '2027-03-25');

  // ── Edycja: zmiana dawki w trakcie
  await dzien('2026-12-21');
  await idz(`#/edytuj/${karma.id}`);
  wpisz(q('#formularz'), { dawka: '300' });
  ok('pytanie, od kiedy nowa dawka', q('#dawka-od').hidden, false);
  q('#formularz').requestSubmit(); await cz(120);
  ok('dawka zmieniona od dziś', D.produkt(karma.id).parametry.map(x => [x.od, x.dawka]), [['', 250], ['2026-12-21', 300]]);
  ok('koniec otwartego po zmianie dawki', D.prognoza(D.produkt(karma.id)).koniecOtwartego, '2027-01-13');
  await idz(`#/edytuj/${karma.id}`);
  wpisz(q('#formularz'), { wielkosc: '15' }); q('#formularz').requestSubmit(); await cz(120);
  ok('nowa wielkość także dla obecnego', D.produkt(karma.id).parametry.map(x => x.wielkosc), [15, 15]);
  await idz('#/nowy'); wpisz(q('#formularz'), { ean: '5900512300109' });
  ok('zła cyfra kontrolna', [q('#blad-ean').textContent, q('#formularz').elements.ean.classList.contains('trzesie')], ['Ostatnia cyfra się nie zgadza – sprawdź numer.', true]);
  ok('kody EAN i UPC', ['5900512300108', '96385074', '036000291452', '04252614', '04252615', '123'].map(D.poprawnyKod), [true, true, true, true, false, false]);

  // ── Połączenie z Arkuszem linkiem z maila
  g.przygotuj(); g.doGet();
  ok('mail z linkiem', [g.maile.length, g.maile[0].to], [1, 'ja@example.com']);
  const link = g.maile[0].htmlBody.match(/href="[^"#]*(#[^"]+)"/)[1];
  location.hash = link; await cz(200);
  ok('pyta przed połączeniem', q('#okno').open && q('#okno p').textContent.includes('„Zakupy cykliczne”'), true);
  ok('klucz znika z adresu', location.hash, '#/ustawienia');
  await klik('#okno button[value=tak]', 400);
  ok('wszystko w Arkuszu', [S.kolejka.size, g.wiersze('Produkty').length, g.wiersze('Zdarzenia').length], [0, 2, [...S.rek.values()].filter(r => r.typ === 'zdarzenie').length]);
  ok('czytelny wiersz zakupu', g.wiersze('Zdarzenia').find(x => x[4] === 189.5).slice(0, 7), ['2026-12-01', 'Karma <b>sucha</b>', 'Kupione', 2, 189.5, 379, '']);
  ok('kod kreskowy jako tekst', g.wiersze('Produkty')[0][8], '5900512300108');

  // ── Brak internetu, zgubiona odpowiedź, powrót
  g.siec = false; await idz('#/');
  const przed = g.wiersze('Zdarzenia').length, start = performance.now();
  await klik(karta('Kreatyna').querySelector('.glowny'), 0);
  ok('klik działa od razu bez internetu', [performance.now() - start < 100, S.kolejka.size], [true, 1]);
  await cz(1200); ok('informacja o czekających zmianach', q('#wysylka').textContent.includes('1 zmiana czeka'), true);
  await D.wczytaj(); ok('kolejka przetrwa zamknięcie aplikacji', S.kolejka.size, 1);
  g.siec = true; g.zgubOdpowiedz = true; await Y.odRazu(); ok('odpowiedź zgubiona po drodze', S.kolejka.size, 1);
  await Y.odRazu(); ok('ponowienie bez duplikatu', [S.kolejka.size, g.wiersze('Zdarzenia').length - przed], [0, 1]);

  // ── Drugie urządzenie
  const post = d => JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ klucz: g.wl.get('klucz'), ...d }) } }));
  const zdalna = { ...D.produkt(kreatyna.id), nazwa: 'Kreatyna z komputera', zm: Date.now() + 5000 };
  const r = post({ akcja: 'synchronizuj', od: 0, rekordy: [zdalna] });
  ok('komputer dostaje całość poza tym, co wysłał', r.rekordy.length, S.rek.size - 1);
  await Y.odRazu(); await cz(50); ok('zmiana z komputera na telefonie', D.produkt(kreatyna.id).nazwa, 'Kreatyna z komputera');
  post({ akcja: 'synchronizuj', od: 0, rekordy: [{ ...zdalna, nazwa: 'Stara', zm: 5 }] });
  await Y.odRazu(); ok('starsza wersja nie nadpisuje nowszej', [D.produkt(kreatyna.id).nazwa, g.wiersze('Produkty').length], ['Kreatyna z komputera', 2]);

  // ── Dużo zmian naraz, przerwa w trakcie wysyłki
  g.opoznienie = 60;
  D.zapisz(...Array.from({ length: 400 }, (_, i) => D.noweZdarzenie(kreatyna.id, 'zakup', '2020-01-01', { ile: 1, usun: 1, sklep: `=${i}` })));
  await cz(300); await Y.synchronizuj(); while (S.kolejka.size) await cz(50);
  ok('400 zmian w paczkach', g.wiersze('Zdarzenia').filter(x => x[0] === '2020-01-01').length, 400);
  g.opoznienie = 0;

  // ── Zmiana klucza
  const stary = g.wl.get('klucz'); g.zmienKlucz();
  ok('stary klucz odcięty', post({ klucz: stary, akcja: 'stan' }).kod, 'KLUCZ');
  await Y.odRazu(); await idz('#/'); ok('telefon prosi o nowe połączenie', q('#wysylka').textContent, 'Klucz dostępu się zmienił. Połącz telefon ponownie');

  // ── Usuwanie produktu
  await idz(`#/edytuj/${kreatyna.id}`); await klik('[data-a=usun-produkt]'); await klik('#okno button[value=tak]', 120);
  ok('produkt usunięty z listy', D.produkty().length, 1);
  await klik(dymek('Cofnij')); ok('cofnięcie usunięcia produktu', D.produkty().length, 2);

  globalThis.__dzis = undefined;
  return w;
}
