// Testy całej aplikacji w przeglądarce: ekrany + zapis w telefonie + prawdziwy Kod.gs na udawanym arkuszu.
// UWAGA: czyszczą dane podglądu (tylko localhost). W konsoli podglądu wpisz:
//   (await import('/test/testy-aplikacji.js')).default()
import { udawanyGoogle } from '/test/udawany-google.js';
import { cz, czystyPodglad, dymek, dzien, idz, karta, klik, q, qa, wpisz, wyniki } from '/test/pomoc.js';

export default async function testy() {
  const D = await import('/js/dane.js'), Y = await import('/js/synchronizacja.js');
  const { S } = D, { w, ok } = wyniki();
  const dodaj = async dane => { await idz('#/nowy'); wpisz(q('#formularz'), dane); q('#formularz').requestSubmit(); await cz(100); return D.produkty().find(p => p.nazwa === dane.nazwa); };

  // Czysty podgląd
  await czystyPodglad(D, Y);
  const g = await udawanyGoogle();

  // ── Dodawanie produktów
  await dzien('2026-12-01');
  ok('pusty ekran zaprasza do dodania', Boolean(q('.pusto a[href="#/nowy"]')), true);
  await idz('#/nowy'); q('#formularz').requestSubmit(); await cz(30);
  ok('bez nazwy nie zapisze', q('#blad-formularza').textContent, 'Wpisz nazwę produktu.');
  const karma = await dodaj({ nazwa: 'Karma <b>sucha</b>', kategoria: 'pies', tryb: 'dawka', wielkosc: '12', jednostka: 'kg', dawka: '250', jednostkaDawki: 'g', naZapas: true, ean: '5900512300108', link: 'sklep.example/karma' });
  ok('formularz zapisuje parametry', [karma.parametry[0].wielkosc, karma.parametry[0].dawka, karma.parametry[0].naZapas, karma.link], [12, 250, true, 'https://sklep.example/karma']);
  ok('znaki specjalne w nazwie są bezpieczne', [q('.karta strong').textContent, q('.karta strong b')], ['Karma <b>sucha</b>', null]);
  ok('Ceneo i Zamów', qa('.karta-dol a').map(a => a.getAttribute('href')), ['https://sklep.example/karma', 'https://www.ceneo.pl/;szukaj-Karma+b+sucha+b']);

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

  // ── Nazwa z otwartych baz po wpisaniu kodu
  const B = await import('/js/bazy.js'), C = await import('/js/config.js');
  g.bazy = { 3182550402439: { brands: 'Royal Canin, RC', product_name: 'Medium Puppy', product_name_pl: 'Karma Medium Puppy', quantity: '15 kg', product_type: 'petfood' } };
  const form = () => q('#formularz').elements, wpiszKod = async (k, ms = 80) => { wpisz(q('#formularz'), { ean: k }); await cz(ms); };
  const infoKodu = () => q('#info-ean').textContent.replace(/\s+/g, ' ').trim(), google = () => q('#info-ean a')?.getAttribute('href') ?? null;
  await idz('#/nowy'); g.pytania.length = 0; g.leki = '';
  await wpiszKod('3182550402439');
  ok('pełny kod przyjmuje się sam', [form().nazwa.value, form().wielkosc.value, form().jednostka.value], ['Royal Canin Karma Medium Puppy', '15', 'kg']);
  ok('widać, z której bazy', q('#info-ean').textContent, 'Nazwa z bazy Open Pet Food Facts. Popraw ją, jeśli trzeba.');
  wpisz(q('#formularz'), { nazwa: 'Moja karma', wielkosc: '3' });
  await wpiszKod('4005900136268');
  ok('brak w bazach', [infoKodu(), google(), form().nazwa.value], ['Tego kodu nie ma w bazach. Wpisz nazwę ręcznie. Podpowie ją Google: Szukaj w Google', 'https://www.google.com/search?q=4005900136268', 'Moja karma']);
  await wpiszKod('3182550402439');
  ok('własna nazwa i wielkość zostają, przycisk Google znika', [form().nazwa.value, form().wielkosc.value, google()], ['Moja karma', '3', null]);
  g.bazySiec = false; await wpiszKod('5449000000996');
  ok('bazy nie działają', [infoKodu(), google()], ['Bazy produktów nie odpowiadają. Wpisz nazwę ręcznie. Podpowie ją Google: Szukaj w Google', 'https://www.google.com/search?q=5449000000996']); g.bazySiec = true;
  g.pytania.length = 0; await wpiszKod('96385074'); ok('8 cyfr: najpierw chwila na dopisanie', g.pytania.length, 0);
  await cz(1300); ok('8 cyfr: potem przyjęte', g.pytania, ['96385074']);
  await wpiszKod('5900512300108', 150);
  ok('kod, który już jest na liście', [q('#okno h2').textContent, q('#okno p').textContent], ['Masz już ten produkt', 'Ten kod ma na Twojej liście „Karma <b>sucha</b>”.']);
  await klik('#okno button[value=tak]', 150); ok('pokazuje ten produkt', location.hash, `#/produkt/${karma.id}`);
  ok('wielkości z baz', ['1,5 kg', '330 ml', '200g', '75 cl', '6 x 100 g', '80 pcs', ''].map(x => { const y = B.wielkosc(x); return y && `${y.ile} ${y.jednostka}`; }), ['1.5 kg', '330 ml', '200 g', '750 ml', null, null, null]);

  // ── Leki z listy, która leży w aplikacji
  await idz('#/nowy'); g.pytania.length = 0;
  g.leki = '5909990000012\tInny lek\t10 tabl.\n5909990000005\tLek Testowy 500 mg\t3 blistry 10 tabl.\n';
  await wpiszKod('5909990000005');
  ok('lek: nazwa, liczba tabletek i źródło', [form().nazwa.value, form().wielkosc.value, form().jednostka.value, infoKodu()], ['Lek Testowy 500 mg', '30', 'tabletki', 'Nazwa z bazy Rejestr Produktów Leczniczych. Popraw ją, jeśli trzeba.']);
  ok('kod leku nie wychodzi z telefonu', g.pytania, []);
  g.leki = null; await idz('#/nowy'); await wpiszKod('3182550402439');
  ok('bez listy leków dalej działają bazy', form().nazwa.value, 'Royal Canin Karma Medium Puppy');
  ok('opakowania leków', ['50 tabl. w blistrze', '2 x 14 tabl.', '30 tabl. (2 x 15)', '20 kaps.', '10 sasz.', '50 draż.', '1 butelka 100 ml', '1 tuba 30 g', '5 amp. 2 ml', '21 tabl. + 7 tabl.', '1 fiol. 500 mg', ''].map(x => { const y = B.opakowanieLeku(x); return y && `${y.ile} ${y.jednostka}`; }),
    ['50 tabletki', '28 tabletki', '30 tabletki', '20 szt.', '10 szt.', '50 tabletki', '100 ml', '30 g', null, null, null, null]);
  delete g.leki;
  const zle = []; let lekow = 0;
  await Promise.all(Array.from({ length: 100 }, async (_, i) => { const nr = String(i).padStart(2, '0'), l = (await (await fetch(`/leki/${nr}.txt`)).text()).trimEnd().split('\n'); lekow += l.length; zle.push(...l.filter(x => !/^\d{13}\t[^\t]+\t[^\t]*$/.test(x) || x.slice(10, 12) !== nr)); }));
  ok('prawdziwa lista leków jest cała i dobrze podzielona', [lekow > 60000, zle.slice(0, 3), /^20\d\d-\d\d-\d\d$/.test(C.LEKI_Z_DNIA)], [true, [], true]);
  const apap = await B.znajdzNazwe('5909990296057'); ok('prawdziwy lek z listy', [apap.nazwa, apap.wielkosc], ['Apap 500 mg', { ile: 50, jednostka: 'tabletki' }]);

  ok('adres Ceneo', C.adresCeneo('Żel do prania Ariel 1,5 l / kolor'), 'https://www.ceneo.pl/;szukaj-%C5%BBel+do+prania+Ariel+1+5+l+kolor');

  // ── Zdjęcia
  const plik = async (sz, wy, szum) => { const c = Object.assign(document.createElement('canvas'), { width: sz, height: wy }), x = c.getContext('2d');
    x.fillStyle = '#c33'; x.fillRect(0, 0, sz, wy);
    if (szum) for (let i = 0; i < 60000; i++) { x.fillStyle = `hsl(${Math.random() * 360} 80% 50%)`; x.fillRect(Math.random() * sz, Math.random() * wy, 14, 14); }
    return new File([await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92))], 'z.jpg', { type: 'image/jpeg' }); };
  const wybierz = async f => { const d = new DataTransfer(); d.items.add(f); const e = q('#plik-zdjecia'); e.files = d.files; e.dispatchEvent(new Event('change', { bubbles: true })); for (let i = 0; i < 100 && !q('#pole-zdjecia img'); i++) await cz(50); };
  const Z = await import('/js/zdjecia.js');
  await idz(`#/edytuj/${kreatyna.id}`); await wybierz(await plik(3000, 4000, true));
  const rozmiar = q('#formularz').zdjecie.length;
  ok('duże zdjęcie mieści się w komórce', [rozmiar <= 44000, rozmiar > 5000], [true, true]);
  ok('przed zapisem nic się nie zmienia', S.rek.has(Z.idZdjecia(kreatyna.id)), false);
  q('#formularz').requestSubmit(); await cz(120); await idz(`#/produkt/${kreatyna.id}`);
  await q('.zdjecie').decode(); ok('zdjęcie na karcie produktu', q('.zdjecie').naturalHeight > q('.zdjecie').naturalWidth, true);
  await idz('#/'); ok('miniatura na liście', [Boolean(karta('Kreatyna').querySelector('.miniatura')), qa('.miniatura').length], [true, 1]);
  await idz(`#/edytuj/${kreatyna.id}`); await klik('[data-a=usun-zdjecie]'); ok('usunięcie widać w formularzu', Boolean(q('#pole-zdjecia img')), false);
  q('#formularz').requestSubmit(); await cz(120); ok('zdjęcie usunięte', Z.adresZdjecia(kreatyna.id), null);
  await idz(`#/edytuj/${kreatyna.id}`); await wybierz(await plik(800, 600)); q('#formularz').requestSubmit(); await cz(120);
  ok('nowe zdjęcie po usuniętym', Boolean(Z.adresZdjecia(kreatyna.id)), true);

  // ── Połączenie z Arkuszem linkiem z maila (na początku ze starym skryptem, który nie zna zdjęć)
  g.staryskrypt = true;
  g.przygotuj(); g.doGet();
  ok('mail z linkiem', [g.maile.length, g.maile[0].to], [1, 'ja@example.com']);
  const link = g.maile[0].htmlBody.match(/href="[^"#]*(#[^"]+)"/)[1];
  location.hash = link; await cz(200);
  ok('pyta przed połączeniem', q('#okno').open && q('#okno p').textContent.includes('„Zakupy cykliczne”'), true);
  ok('klucz znika z adresu', location.hash, '#/ustawienia');
  await klik('#okno button[value=tak]', 400);
  ok('stary skrypt: zdjęcie czeka, reszta idzie', [[...S.kolejka], g.wiersze('Zdjęcia').length], [[Z.idZdjecia(kreatyna.id)], 0]);
  ok('informacja o nowym Kod.gs', q('#polaczono .uwaga').textContent.includes('(1)') && !q('#polaczono').textContent.includes('Czeka zmian'), true);
  g.staryskrypt = false; await Y.odRazu();
  ok('nowy skrypt: zdjęcie wysłane', [S.kolejka.size, g.wiersze('Zdjęcia').length, g.wiersze('Zdjęcia')[0][0], Boolean(q('#polaczono .uwaga'))], [0, 1, 'Kreatyna', false]);
  ok('wszystko w Arkuszu', [S.kolejka.size, g.wiersze('Produkty').length, g.wiersze('Zdarzenia').length], [0, 2, [...S.rek.values()].filter(r => r.typ === 'zdarzenie').length]);
  ok('czytelny wiersz zakupu', g.wiersze('Zdarzenia').find(x => x[4] === 189.5).slice(0, 7), ['2026-12-01', 'Karma <b>sucha</b>', 'Kupione', 2, 189.5, 379, 'Sklep']);
  ok('kod kreskowy jako tekst', g.wiersze('Produkty')[0][8], '5900512300108');

  // ── Zapis w chwili, gdy po powrocie do aplikacji dane wczytują się od nowa
  let zgubione = 0;
  for (let i = 0; i < 24; i++) {
    const wczytywanie = D.wczytaj(), t = performance.now();
    while (performance.now() - t < i / 2) await new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });
    const z = D.noweZdarzenie(kreatyna.id, 'zakup', '2019-01-01', { ile: 1, usun: 1 });
    D.zapisz(z); await wczytywanie; await cz(5);
    if (!S.rek.has(z.id)) zgubione++;
  }
  ok('zapis podczas wczytywania nie ginie', zgubione, 0);
  await Y.synchronizuj(); while (S.kolejka.size) await cz(50);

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
  ok('razem ze zdjęciem', r.rekordy.find(x => x.typ === 'zdjecie'), S.rek.get(Z.idZdjecia(kreatyna.id)));
  ok('znane zdjęcie nie wraca', post({ akcja: 'synchronizuj', od: r.rewizja, rekordy: [] }).rekordy.length, 0);
  D.zapisz({ ...S.rek.get(Z.idZdjecia(kreatyna.id)), usun: 1 }); await Y.synchronizuj();
  ok('zmiana zdjęcia nadpisuje wiersz', [g.wiersze('Zdjęcia').length, g.wiersze('Zdjęcia')[0][4]], [1, 'tak']);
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
