// Testy „Dodaj historię” i importu tekstu. UWAGA: czyszczą dane podglądu (tylko localhost). W konsoli podglądu wpisz:
//   (await import('/test/testy-historii.js')).default()
import { udawanyGoogle } from '/test/udawany-google.js';
import { cz, czystyPodglad, dymek, dzien, idz, karta, klik, q, qa, wpisz, wyniki } from '/test/pomoc.js';

export default async function testy() {
  const D = await import('/js/dane.js'), Y = await import('/js/synchronizacja.js'), H = await import('/js/historia.js');
  const { S } = D, { w, ok } = wyniki();
  await czystyPodglad(D, Y);
  const g = await udawanyGoogle();
  g.przygotuj(); g.doGet();
  await dzien('2026-12-28');

  const daty = (...pary) => { while (qa('#daty .para-dat').length < pary.length) q('[data-dodaj-date]').click(); qa('#daty .para-dat').forEach((r, i) => { const [od = '', d = ''] = [].concat(pary[i] ?? []); r.querySelector('[name=od]').value = od; r.querySelector('[name=do]').value = d; }); };
  const tryb = async t => { q(`#okno [name=tryb][value=${t}]`).click(); await cz(20); };
  const blad = async () => { q('#okno button[value=tak]').click(); await cz(40); return q('#okno .blad').textContent; };
  const tekstDymka = () => q('#dymek span').textContent;
  const nowy = async dane => { await idz('#/nowy'); wpisz(q('#formularz'), dane); };
  const zapisz = async () => { q('#formularz').requestSubmit(); await cz(120); };
  const znajdz = n => D.produkty().find(p => p.nazwa === n);

  // ── Scenariusz 3 przy dodawaniu produktu
  await nowy({ nazwa: 'Odkamieniacz', szacunek: '90' });
  await klik('[data-a=historia-nowego]'); daty('2026-09-29', '2026-08-01', '2026-11-29'); await klik('#okno button[value=tak]');
  ok('formularz pamięta historię', q('#info-historii').textContent, 'Wpisane z historii: 3. Zapiszą się razem z produktem.');
  ok('przed zapisem nic nie ma', D.produkty().length, 0);
  await klik('[data-a=historia-nowego]'); ok('ponowne otwarcie pokazuje daty', qa('#okno [name=od]').map(e => e.value), ['2026-09-29', '2026-08-01', '2026-11-29']); await klik('#okno [value=""]');
  await zapisz();
  const odk = znajdz('Odkamieniacz'); let p = D.prognoza(odk);
  ok('scenariusz 3', [p.naIle, p.cykli, p.zrodlo, p.koniec], [60, 2, 'historia', '2027-01-28']);

  // ── W karcie produktu
  await idz(`#/produkt/${odk.id}`);
  ok('opis prognozy', q('.dane dd').textContent, 'ok. 60 dni, na podstawie 2 ostatnich cykli');
  await klik('[data-a=historia]');
  ok('pusta historia', await blad(), 'Wpisz przynajmniej jedną datę.');
  daty('2027-01-05'); ok('data z przyszłości', await blad(), 'Data nie może być z przyszłości.');
  daty('2026-08-01', '2026-06-02'); await klik('#okno button[value=tak]', 120);
  ok('ta sama data się nie dubluje', [D.zdarzenia(odk.id).length, tekstDymka()], [4, 'Dopisane wpisy: 1. Pominięte, bo już są: 1. Starcza na ok. 60 dni, na podstawie 3 ostatnich cykli.']);
  await klik(dymek('Cofnij')); ok('cofnięcie historii', D.zdarzenia(odk.id).length, 3);
  await klik('.wpisy button'); ok('poprawianie wpisu z historii', [q('#okno h2').textContent, Boolean(q('#okno [name=stareKoniec]'))], ['Popraw zakup', false]); await klik('#okno [value=""]');

  // ── Pary „od – do”
  await nowy({ nazwa: 'Kreatyna' }); await zapisz();
  const kre = znajdz('Kreatyna'); await idz(`#/produkt/${kre.id}`);
  await klik('[data-a=historia]'); await tryb('pary');
  ok('drugie pole widać tylko w parach', getComputedStyle(q('#okno [name=do]')).display !== 'none', true);
  daty(['2026-08-01', '2026-07-01']); ok('koniec przed początkiem', await blad(), 'Data końca musi być późniejsza niż data otwarcia.');
  daty(['2026-08-01'], ['2026-10-01', '2026-11-20']); ok('brak końca w środku', await blad(), 'Datę końca może pominąć tylko ostatnie opakowanie.');
  daty(['2026-08-01', '2026-10-05'], ['2026-10-01', '2026-11-20']); ok('nakładające się okresy', await blad(), 'Dwa okresy zachodzą na siebie. Sprawdź daty.');
  daty(['2026-08-01', '2026-09-20'], ['2026-10-01', '2026-11-20'], ['2026-12-01']); await klik('#okno button[value=tak]', 120);
  p = D.prognoza(kre); ok('pary uczą, a ostatnie jest otwarte', [p.naIle, p.cykli, p.otwarteOd, p.koniec], [50, 2, '2026-12-01', '2027-01-20']);

  // ── Czytanie tekstu
  const cz1 = H.czytajTekst('Oto lista:\n```csv\ndata;produkt;ile;cena;sklep;opakowanie;kod\n2026-08-01;Karma X;2;189,50;Zooplus;12 kg;3182550402439\n2026-13-01;Zła data;1;;;;\n# Brak daty: szampon\n```\nDaj znać, czy pasuje!');
  ok('blok kodu, uwagi i błędy', [cz1.grupy.length, cz1.uwagi, cz1.bledy.map(b => b.powod)], [1, ['Brak daty: szampon'], ['Nie rozumiem daty.']]);
  ok('pola zakupu', [cz1.grupy[0].wiersze[0], cz1.grupy[0].kod], [{ data: '2026-08-01', ile: 2, cena: 189.5, sklep: 'Zooplus', opakowanie: { ile: 12, jednostka: 'kg' }, wybor: null }, '3182550402439']);
  ok('bez nagłówka, minimum pól', H.czytajTekst('1.08.2026;Kawa\n5.09.2026;kawa').grupy.map(x => x.wiersze.map(y => y.data)), [['2026-08-01', '2026-09-05']]);
  ok('tabela i inna kolejność kolumn', H.czytajTekst('| Produkt | Data | Cena |\n|---|---|---|\n| Kawa | 2026-08-01 | 59,99 zł |').grupy.map(x => [x.nazwa, x.wiersze[0].cena]), [['Kawa', 59.99]]);
  ok('przecinki z cudzysłowem', H.czytajTekst('data,produkt,ile,cena\n2026-08-01,"Kawa, ziarnista",1,"59,99"').grupy.map(x => [x.nazwa, x.wiersze[0].cena]), [['Kawa, ziarnista', 59.99]]);
  ok('zwykły tekst to nie zakupy', H.czytajTekst('Dziękujemy za zamówienie.\nPozdrawiamy').grupy.length, 0);
  ok('ceny', ['189,50 zł', '1 234,50', '1.234,50', '49.9', '', 'gratis'].map(H.naCene), [189.5, 1234.5, 1234.5, 49.9, null, null]);
  ok('daty', ['2026-02-29', '31.12.2025', '2026/8/1', '1-8-2026', 'wczoraj'].map(H.naDate), [null, '2025-12-31', '2026-08-01', '2026-08-01', null]);
  ok('prompt zna format, datę i produkty', ['data;produkt;ile;cena;sklep;opakowanie;kod', '2026-12-28', '- Kreatyna', '- Odkamieniacz'].map(t => H.promptDlaClaude().includes(t)), [true, true, true, true]);
  ok('przykład z promptu da się wczytać', [H.czytajTekst(H.PRZYKLAD).grupy.length, H.czytajTekst(H.PRZYKLAD).bledy.length], [2, 0]);

  // ── Podgląd i zapis
  await idz('#/import'); await klik('[data-a=podglad-importu]');
  ok('pusty tekst', q('#blad-importu').textContent, "Najpierw wklej odpowiedź Claude'a.");
  const pole = q('#tekst-importu');
  pole.value = `data;produkt;ile;cena;sklep;opakowanie;kod
2026-06-01;Karma Brit Care;1;180;Zooplus;12 kg;
2026-07-20;Karma Brit Care;1;185;Zooplus;12 kg;
2026-07-20;Karma Brit Care;1;185;Zooplus;12 kg;
2026-09-07;Brit karma duża <b>;1;189,50;Allegro;12 kg;
2026-11-29;Odkamieniacz;1;25;Allegro;;
2026-12-20;Odkamieniacz;1;27;Allegro;;
2026-10-02;Kreatyna Ostrovit;1;49,90;Allegro;500 g;
2026-05-05;Kabel USB;1;19;Allegro;;`;
  pole.dispatchEvent(new Event('input', { bubbles: true })); await klik('[data-a=podglad-importu]');
  const grupy = () => qa('#import fieldset'), sel = i => q(`[data-cel="${i}"]`), zmien = async (e, v) => { if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); await cz(30); };
  const przycisk = () => q('[data-a=zapisz-import]').textContent;
  const przed = S.rek.size;
  ok('grupy i dopasowanie', qa('[data-cel]').map(e => e.selectedOptions[0].textContent), ['Nowy produkt', 'Nowy produkt', 'Odkamieniacz', 'Kreatyna', 'Nowy produkt']);
  ok('podobna nazwa do sprawdzenia', grupy().map(x => Boolean(x.querySelector('.uwaga'))), [false, false, false, true, false]);
  ok('powtórzone i już zapisane są odznaczone', qa('#import em').map(e => [e.textContent, e.closest('label').querySelector('input').checked]), [['powtórzone', false], ['już jest', false]]);
  ok('nazwa z tekstu jest bezpieczna', [grupy()[1].querySelector('legend').textContent, grupy()[1].querySelector('legend b')], ['Brit karma duża <b>', null]);
  await zmien(sel(1), 'g:0'); await zmien(sel(4), 'pomin');
  ok('połączone grupy liczą się razem', grupy()[0].querySelector('.wynik').textContent, 'Starcza na ok. 49 dni, na podstawie 2 ostatnich cykli.');
  ok('grupa, do której coś dołączono, nie dołączy dalej', [...sel(0).options].some(o => o.value.startsWith('g:')), false);
  await zmien(q('[data-kategoria-grupy="0"]'), 'pies'); await zmien(q('[data-nazwa-grupy="0"]'), 'Karma Brit');
  await zmien(q('[data-zakup="0:0"]'), false); ok('odznaczenie zakupu', przycisk(), 'Zapisz 4 zakupy i 1 nowy produkt'); await zmien(q('[data-zakup="0:0"]'), true);
  ok('podgląd niczego nie zapisuje', [S.rek.size, przycisk()], [przed, 'Zapisz 5 zakupów i 1 nowy produkt']);
  document.dispatchEvent(new Event('visibilitychange')); await cz(150); ok('powrót z innej aplikacji nie kasuje podglądu', grupy().length, 5);
  await klik('[data-a=zapisz-import]', 150);
  const br = znajdz('Karma Brit'); p = D.prognoza(br);
  ok('nowy produkt z importu', [br.kategoria, br.sklep, br.parametry[0].wielkosc, br.parametry[0].jednostka, p.naIle, D.zdarzenia(br.id).length], ['pies', 'Allegro', 12, 'kg', 49, 3]);
  ok('zakup dopisany do istniejącego', [D.zdarzenia(odk.id).length, D.ostatniaCena(odk.id).cena], [4, 27]);
  ok('komunikat i ekran', [location.hash, tekstDymka()], ['#/', 'Zapisane zakupy: 5, nowe produkty: 1.']);
  ok('na liście', Boolean(karta('Karma Brit')), true);
  await klik(dymek('Cofnij')); ok('cofnięcie całego importu', [D.produkty().length, D.zdarzenia(odk.id).length, D.zdarzenia(kre.id).length], [2, 3, 3]);
  await idz('#/import'); ok('po zapisie import jest pusty', q('#tekst-importu').value, '');

  // ── Edycja produktu z importu nie zmienia parametrów bez potrzeby
  D.zapisz({ ...S.rek.get(br.id), usun: 0 }); await idz(`#/edytuj/${br.id}`); await zapisz();
  ok('zapis bez zmian', D.produkt(br.id).parametry.length, 1);

  // ── Zakup wpisany po dostawie i ten sam zakup z maila, z datą zamówienia
  const [zDostawy] = [D.noweZdarzenie(br.id, 'zakup', '2026-12-10', { ile: 1 })]; D.zapisz(zDostawy);
  const dwa = H.czytajTekst('2026-12-07;Karma Brit;1;189,50\n2026-12-20;Karma Brit;1;189,50'), ulozone = H.ulozImport({ grupy: dwa.grupy });
  ok('zakup sprzed dostawy nie liczy się drugi raz', [dwa.grupy[0].wiersze.map(x => [x.powod, x.wejdzie]), ulozone.zakupy.map(x => x.data)], [[['jest z 10.12', false], ['', true]], ['2026-12-20']]);
  D.zapisz({ ...S.rek.get(zDostawy.id), usun: 1 });

  // ── Kopiowanie promptu i zapis w Arkuszu
  let skopiowane = ''; const byl = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { skopiowane = t; } } });
  await idz('#/import'); await klik('[data-a=kopiuj-prompt]'); ok('prompt w schowku', skopiowane, H.promptDlaClaude());
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('nie'); } } });
  await klik('[data-a=kopiuj-prompt]'); ok('gdy nie da się skopiować', q('#okno textarea').value.trim(), H.promptDlaClaude().trim()); await klik('#okno [value=""]');
  if (byl) Object.defineProperty(navigator, 'clipboard', byl); else delete navigator.clipboard;
  location.hash = g.maile[0].htmlBody.match(/href="[^"#]*(#[^"]+)"/)[1]; await cz(200); await klik('#okno button[value=tak]', 500);
  ok('historia w Arkuszu', [S.kolejka.size, g.wiersze('Zdarzenia').filter(x => x[2] === 'Kupione' && x[9] === '').length, g.wiersze('Zdarzenia').filter(x => x[2] === 'Cykl z historii').length], [0, 3, 2]);

  globalThis.__dzis = undefined;
  return w;
}
