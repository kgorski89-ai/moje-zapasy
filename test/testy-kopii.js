// Testy eksportu do Excela i odtwarzania danych z pliku.
// UWAGA: czyszczą dane podglądu (tylko localhost). W konsoli podglądu wpisz:
//   (await import('/test/testy-kopii.js')).default()
import { cz, czystyPodglad, dymek, dzien, idz, klik, q, qa, wyniki } from '/test/pomoc.js';

/** Przykładowe dane ze wszystkim, co może sprawić kłopot: znaki specjalne, długie zdjęcie, formuła w nazwie. */
export function przyklad(D) {
  const prod = (id, nazwa, reszta = {}, par = {}) => ({ id, typ: 'produkt', nazwa, kategoria: 'inne', przypomnij: 7, dodano: '2026-01-01', sklep: '', link: '', ean: '', notatka: '', ...reszta, parametry: [{ od: '', tryb: 'czas', szacunek: 30, szacunekIle: 30, szacunekJedn: 'dni', naZapas: false, ...par }] });
  let nr = 0;
  const zd = (pid, rodzaj, data, reszta = {}) => ({ id: `z${++nr}`, typ: 'zdarzenie', pid, rodzaj, data, utw: nr, ...reszta });
  const zdjecie = `data:image/jpeg;base64,${'Ab+/'.repeat(10500)}`;
  D.zapisz(
    prod('karma', 'Karma „Żółta” <12> & co', { kategoria: 'pies', link: 'https://sklep.example/karma?a=1&b=2#opinie', ean: '0590051230010', notatka: 'Linia 1\nLinia 2 _x0041_ 🐕' }, { tryb: 'dawka', wielkosc: 12, jednostka: 'kg', dawka: 250, jednostkaDawki: 'g', naZapas: true }),
    zd('karma', 'zakup', '2026-10-01', { ile: 3, cena: 189.5, sklep: 'Zooplus' }), zd('karma', 'otwarte', '2026-10-01'), zd('karma', 'otwarte', '2026-11-20'),
    prod('formula', '=1+1', { kategoria: 'sport' }), zd('formula', 'zakup', '2026-11-05', { cena: 49.9 }), zd('formula', 'zakup', '2026-12-10', { cena: 52.35, ile: 2 }), zd('formula', 'cykl', '2026-10-30', { od: '2026-10-01' }),
    prod('kawa', 'Kawa', { kategoria: 'moja', link: 'javascript:alert(1)' }, { szacunek: null, szacunekIle: null }), zd('kawa', 'zakup', '2026-12-20'),
    { id: 'zdjecie-kawa', typ: 'zdjecie', pid: 'kawa', dane: zdjecie },
    prod('stary', 'Usunięty', { usun: 1 }), zd('stary', 'zakup', '2026-12-01', { cena: 999 }), zd('kawa', 'koniec', '2026-12-21', { usun: 1 }),
    { id: 'kategorie', typ: 'ustawienia', lista: [...D.kategorie(), { id: 'moja', nazwa: 'Kawy' }] },
  );
}

export default async function testy() {
  const D = await import('/js/dane.js'), Y = await import('/js/synchronizacja.js'), K = await import('/js/kopia.js'), X = await import('/js/xlsx.js');
  const { S } = D, { w, ok } = wyniki();
  await czystyPodglad(D, Y); await dzien('2026-12-28');

  const pobrane = [], klikLinku = HTMLAnchorElement.prototype.click, adresPliku = URL.createObjectURL;
  let ostatni;
  URL.createObjectURL = b => adresPliku.call(URL, ostatni = b);
  HTMLAnchorElement.prototype.click = function () { if (this.download) pobrane.push([this.download, ostatni]); else klikLinku.call(this); };
  try {
    await idz('#/ustawienia'); await klik('[data-a=eksport]', 150); ok('pusta lista: nie ma czego zapisać', [pobrane.length, q('#dymek span').textContent.startsWith('Nie ma jeszcze')], [0, true]);
    przyklad(D);
    await klik('[data-a=eksport]', 400); ok('plik do pobrania', [pobrane.length, pobrane[0]?.[0], (await X.czytajXlsx(await pobrane[0][1].arrayBuffer())).length], [1, 'zakupy-cykliczne-2026-12-28.xlsx', 5]);
  } finally { HTMLAnchorElement.prototype.click = klikLinku; URL.createObjectURL = adresPliku; }

  // ── Zawartość kart
  const plik = await K.plikExcela(), bufor = await plik.arrayBuffer(), karty = Object.fromEntries((await X.czytajXlsx(bufor)).map(k => [k.nazwa, k.wiersze]));
  const dz = d => String(Date.parse(`${d}T00:00:00Z`) / 864e5 + 25569);
  ok('karty', Object.keys(karty), ['Produkty', 'Zakupy', 'Cykle zużycia', 'Wydatki', 'Kopia danych']);
  ok('produkty bez usuniętych', karty.Produkty.map(x => x[0]), ['Nazwa', '=1+1', 'Karma „Żółta” <12> & co', 'Kawa']);
  const karma = karty.Produkty[2], p = D.prognoza(D.produkt('karma'));
  ok('wiersz karmy', karma, ['Karma „Żółta” <12> & co', 'Pies', '12 kg', '250 g dziennie', String(p.naIle), 'z dawki', String(p.dni), dz(p.koniec), String(p.zapas), 'tak', '7', '189.5', '', 'https://sklep.example/karma?a=1&b=2#opinie', '0590051230010', 'Linia 1\nLinia 2 _x0041_ 🐕']);
  ok('własna kategoria', karty.Produkty[3].slice(0, 2), ['Kawa', 'Kawy']);
  ok('zakupy od najnowszych', karty.Zakupy.slice(1), [[dz('2026-12-20'), 'Kawa', 'Kawy', '1'], [dz('2026-12-10'), '=1+1', 'Sport', '2', '52.35', '104.7'], [dz('2026-11-05'), '=1+1', 'Sport', '1', '49.9', '49.9'], [dz('2026-10-01'), 'Karma „Żółta” <12> & co', 'Pies', '3', '189.5', '568.5', 'Zooplus']]);
  ok('cykle', karty['Cykle zużycia'].slice(1), [['=1+1', dz('2026-11-05'), dz('2026-12-10'), '35', '1', 'potwierdzony'], ['=1+1', dz('2026-10-01'), dz('2026-10-30'), '29', '1', 'wpisany z historii'], ['Karma „Żółta” <12> & co', dz('2026-10-01'), dz('2026-11-20'), '50', '1', 'potwierdzony']]);
  ok('wydatki w miesiącach', karty.Wydatki, [['Miesiąc', 'Pies', 'Sport', 'Razem'], [dz('2026-10-01'), '568.5', '0', '568.5'], [dz('2026-11-01'), '0', '49.9', '49.9'], [dz('2026-12-01'), '0', '104.7', '104.7'], ['Razem', '568.5', '154.6', '723.1']]);
  ok('w pliku nie ma klucza ani adresu skryptu', karty['Kopia danych'].flat().some(x => /script\.google|klucz/.test(x)), false);

  // ── Odtwarzanie przez ekran ustawień
  const podaj = async b => { const dt = new DataTransfer(); dt.items.add(new File([b], 'kopia.xlsx')); const e = q('#plik-kopii'); e.files = dt.files; e.dispatchEvent(new Event('change', { bubbles: true })); for (let i = 0; i < 60 && !q('#okno').open && i < 40; i++) await cz(25); };
  const obraz = () => JSON.stringify([...S.rek.values()].filter(r => !r.usun && r.pid !== 'stary').map(({ zm, usun, ...r }) => r).sort((a, b) => (a.id < b.id ? -1 : 1)));
  const wzor = obraz(), opisy = () => qa('.wybor-kopii .przelacznik').map(x => [x.querySelector('input').name, x.querySelector('span').firstChild.textContent, x.querySelector('input').checked]);
  await idz('#/ustawienia'); await podaj(plik);
  ok('nic się nie zmieniło', [qa('.wybor-kopii').length, q('#okno').textContent.includes('Wszystko z tego pliku już jest')], [0, true]);
  await klik('#okno .szeroki');

  await czystyPodglad(D, Y); await idz('#/'); await idz('#/ustawienia'); await podaj(plik);
  ok('nowy telefon: brakuje wszystkiego', [q('#okno p').textContent.endsWith('W pliku: 3 produkty, 7 wpisów, 1 zdjęcie, kategorie.'), opisy()], [true, [['brakujace', 'Brakuje w telefonie: 3 produkty, 7 wpisów, 1 zdjęcie, kategorie', true]]]);
  ok('przed zgodą nic nie zapisuje', S.rek.size, 0);
  await klik('#okno button[value=tak]', 100);
  ok('dane odtworzone co do znaku', obraz() === wzor, true);
  ok('czekają na wysłanie do Arkusza', S.kolejka.size, 12);
  await D.wczytaj(); ok('zapisane na stałe', obraz() === wzor, true);

  // ── Usunięte i zmienione po zrobieniu kopii
  D.zapisz({ ...D.produkt('kawa'), usun: 1 }, { ...D.produkt('formula'), nazwa: 'Nowa nazwa' }, { ...S.rek.get('kategorie'), lista: D.kategorie().filter(k => k.id !== 'moja') });
  const poZmianach = obraz();
  await idz('#/'); await idz('#/ustawienia'); await podaj(plik);
  ok('podgląd różnic', opisy(), [['usuniete', 'Usunięte w telefonie: 1 produkt', false], ['zmienione', 'Różnią się: 1 produkt, kategorie', false]]);
  q('#okno form').requestSubmit(q('#okno button[value=tak]')); await cz(40); ok('trzeba coś zaznaczyć', [q('#okno').open, q('#okno .blad').textContent], [true, 'Zaznacz, co przywrócić.']);
  q('#okno [name=usuniete]').click(); await klik('#okno button[value=tak]', 100);
  ok('wrócił usunięty, a zmieniony został', [D.produkt('kawa')?.nazwa, D.produkt('formula').nazwa, D.kategoria('moja').nazwa, q('#dymek span').textContent], ['Kawa', 'Nowa nazwa', 'Kawy', 'Przywrócone: 1 produkt.']);
  await klik(dymek('Cofnij')); ok('cofnięcie', obraz() === poZmianach, true);
  await podaj(plik); q('#okno [name=usuniete]').click(); q('#okno [name=zmienione]').click(); await klik('#okno button[value=tak]', 100); ok('przywrócenie całości', obraz() === wzor, true);
  D.zapisz({ ...D.produkt('kawa'), id: 'nowy', nazwa: 'Dodany później' }); await podaj(plik); ok('późniejsze produkty zostają', [q('#okno').textContent.includes('Nie ma czego odtwarzać'), Boolean(D.produkt('nowy'))], [true, true]); await klik('#okno .szeroki');

  // ── Zły plik
  const blad = async b => { q('#dymek span')?.remove(); await podaj(b); return [q('#okno').open, q('#dymek span')?.textContent]; };
  ok('nie Excel', await blad(new Blob(['to jest zwykły tekst, a nie plik Excela'])), [false, 'To nie jest plik Excela (.xlsx).']);
  ok('Excel bez kopii', await blad(await X.zapiszXlsx([{ nazwa: 'A', kolumny: [{ n: 'Dane' }], wiersze: [['x'], ['{"id":"a","typ":"produkt"}']] }])), [false, 'W tym pliku nie ma kopii danych. Wybierz plik zapisany przyciskiem „Eksportuj do Excela”.']);
  ok('uszkodzony plik', (await blad(plik.slice(0, plik.size - 400)))[0], false);

  // ── Arkusz Google pobrany jako Excel: „Dane” w każdej karcie, usunięte z oznaczeniem
  const rek = [...S.rek.values()].map(r => ({ ...r })), karta = (nazwa, typ) => ({ nazwa, kolumny: ['Nazwa', 'ID', 'Zmieniono', 'Usunięte', 'Rewizja', 'Dane'].map(n => ({ n })), wiersze: rek.filter(r => r.typ === typ).map(r => ['x', r.id, '', r.usun ? 'tak' : '', 1, JSON.stringify(r)]) });
  const zGoogle = await X.zapiszXlsx([{ nazwa: 'Arkusz1', kolumny: [{ n: '' }], wiersze: [] }, karta('Produkty', 'produkt'), karta('Zdarzenia', 'zdarzenie'), karta('Ustawienia', 'ustawienia')]);
  await czystyPodglad(D, Y); await podaj(zGoogle);
  ok('plik z Arkusza Google', opisy().map(x => x[1]), ['Brakuje w telefonie: 4 produkty, 7 wpisów, kategorie']); await klik('#okno .okragly');

  await czystyPodglad(D, Y); await idz('#/'); globalThis.__dzis = undefined;
  return w;
}
