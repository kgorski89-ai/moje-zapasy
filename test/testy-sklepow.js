// Testy sklepów: nazwa z linku, wybór z listy, uzupełnienie starych produktów i podpowiedzi wspólnego zamówienia w mailu.
// UWAGA: czyszczą dane podglądu (tylko localhost). W konsoli podglądu wpisz:
//   (await import('/test/testy-sklepow.js')).default()
import { udawanyGoogle } from '/test/udawany-google.js';
import { cz, czystyPodglad, dzien, idz, karta, klik, q, qa, wpisz, wyniki } from '/test/pomoc.js';

export default async function testy() {
  const D = await import('/js/dane.js'), Y = await import('/js/synchronizacja.js'), H = await import('/js/historia.js');
  const P = globalThis.Prognoza, { S } = D, { w, ok } = wyniki(), b = t => t.replace(/\u00a0/g, ' ');
  await czystyPodglad(D, Y);

  // ── Nazwa z linku
  const nazwy = {
    'https://zooart.com.pl/product-pol-80981-X.html': 'Zooart', 'https://sklep.sfd.pl/x': 'SFD', 'https://allegro.pl/oferta/x-1': 'Allegro', 'https://www.bulk.com/pl/': 'Bulk',
    'www.x-kom.pl': 'X-kom', 'https://www.mediaexpert.pl': 'Mediaexpert', 'https://apteka-melissa.pl/a?b=c.d': 'Apteka Melissa', 'https://pl.iherb.com:443/x': 'Iherb',
    'https://karma.sklep.pl/x': 'Karma', 'https://sklep.pl': 'Sklep', 'https://www.amazon.co.uk': 'Amazon', 'zooart': '', '': '', 'https://10.0.0.12/x': '', 'https://xn--abc.pl': '',
  };
  ok('nazwa z adresu', Object.keys(nazwy).map(l => P.sklepZLinku(l)), Object.values(nazwy));
  ok('nazwa, którą ta strona ma w innym produkcie', P.sklepZLinku('https://bulk.com/b', [{ link: 'https://www.bulk.com/a', sklep: 'Bulk Powders' }, { link: 'https://bulk.com/c', sklep: 'Zły', usun: 1 }]), 'Bulk Powders');
  const klucz = P.kluczSklepu;
  ok('ta sama nazwa inaczej zapisana', ['zooart', ' ZooArt ', 'Zoo Art', 'zooart.pl', 'www.zooart.com.pl'].map(klucz), Array(5).fill('zooart'));
  ok('różne nazwy zostają różne', [klucz('Dr.Max'), klucz('Żabka'), klucz('Media Expert'), klucz(''), klucz(null), klucz('!')], ['drmax', 'zabka', 'mediaexpert', '', '', '!']);
  ok('sklep produktu: karta, link, ostatni zakup', [
    P.sklepProduktu({ sklep: 'A', link: 'https://bbbb.pl' }, [{ rodzaj: 'zakup', data: '2026-01-01', sklep: 'C' }]), P.sklepProduktu({ sklep: '', link: 'https://bbbb.pl' }, [{ rodzaj: 'zakup', data: '2026-01-01', sklep: 'C' }]),
    P.sklepProduktu({ link: '' }, [{ rodzaj: 'zakup', data: '2026-01-02', sklep: 'D' }, { rodzaj: 'zakup', data: '2026-01-01', sklep: 'C' }, { rodzaj: 'zakup', data: '2026-01-03', sklep: '' }, { rodzaj: 'zakup', data: '2026-01-04', sklep: 'E', usun: 1 }]), P.sklepProduktu({}, []),
  ], ['A', 'Bbbb', 'D', '']);

  // ── Formularz: sklep z linku i z listy
  await dzien('2026-12-29'); await idz('#/nowy');
  const pole = () => q('#formularz [name=sklep]'), info = () => q('#formularz [data-info-sklep]').textContent, lista = () => qa('[data-sklep]').map(x => x.textContent), wcisniete = () => qa('[data-sklep][aria-pressed=true]').map(x => x.textContent);
  const wyslij = async () => { q('#formularz').requestSubmit(); await cz(100); };
  ok('na początku lista jest pusta', [pole().value, lista()], ['', []]);
  wpisz(q('#formularz'), { nazwa: 'Puszka A', szacunek: '30', link: 'https://zooart.com.pl/a' });
  ok('sklep z linku', [pole().value, info()], ['Zooart', 'Nazwa z linku. Możesz ją zmienić.']);
  wpisz(q('#formularz'), { link: 'https://allegro.pl/a' }); ok('zmiana linku zmienia podpowiedziany sklep', pole().value, 'Allegro');
  wpisz(q('#formularz'), { link: '' }); ok('bez linku pole znowu jest puste', [pole().value, info()], ['', '']);
  wpisz(q('#formularz'), { sklep: 'Mój sklep' }); wpisz(q('#formularz'), { link: 'https://zooart.com.pl/a' });
  ok('wpisana nazwa zostaje', [pole().value, info()], ['Mój sklep', 'Ten link prowadzi do sklepu Zooart. Zostawiam Twoją nazwę.']);
  wpisz(q('#formularz'), { sklep: '', link: 'https://zooart.com.pl/a' }); await wyslij();
  const pA = D.produkty()[0]; ok('sklep zapisany', pA.sklep, 'Zooart');

  await idz('#/nowy'); wpisz(q('#formularz'), { nazwa: 'Kreatyna', szacunek: '30' });
  ok('lista użytych sklepów', [lista(), wcisniete()], [['Zooart'], []]);
  await klik('[data-sklep=Zooart]'); ok('wybór z listy', [pole().value, wcisniete()], ['Zooart', ['Zooart']]);
  await klik('[data-sklep=Zooart]'); ok('drugie dotknięcie czyści', [pole().value, wcisniete()], ['', []]);
  wpisz(q('#formularz'), { sklep: ' zooart.pl ' }); ok('inna pisownia podświetla ten sam sklep', wcisniete(), ['Zooart']);
  await wyslij(); const kre = D.produkty().find(p => p.nazwa === 'Kreatyna'); ok('inna pisownia dostaje znaną nazwę', kre.sklep, 'Zooart');
  await idz(`#/edytuj/${kre.id}`); wpisz(q('#formularz'), { sklep: 'SFD' }); await wyslij();
  ok('nowa nazwa przy edycji', [D.produkt(kre.id).sklep, D.sklepy()], ['SFD', ['Zooart', 'SFD']]);
  await idz(`#/edytuj/${pA.id}`); wpisz(q('#formularz'), { link: 'https://allegro.pl/x' }); ok('edycja: nowy link zmienia sklep, który był z linku', pole().value, 'Allegro'); await idz('#/');

  // ── „Kupione”
  const okno = () => q('#okno [name=sklep]').value, zakupy = id => D.zdarzenia(id).filter(z => z.rodzaj === 'zakup').map(z => z.sklep);
  await klik(karta('Puszka A').querySelector('.rozwin')); ok('okno zakupu ma sklep z karty i listę', [okno(), qa('#okno [data-sklep]').length, qa('#okno [aria-pressed=true]').length], ['Zooart', 2, 1]);
  await klik('#okno [data-sklep=SFD]'); ok('wybór w oknie go nie zamyka', [q('#okno').open, okno()], [true, 'SFD']);
  await klik('#okno button[value=tak]', 150); ok('zakup w innym sklepie', [zakupy(pA.id), D.produkt(pA.id).sklep], [['SFD'], 'Zooart']);
  D.zapisz({ id: 'kawa', typ: 'produkt', nazwa: 'Kawa', kategoria: 'inne', przypomnij: 7, dodano: '2026-01-01', sklep: '', link: '', ean: '', notatka: '', parametry: [{ od: '', tryb: 'czas', szacunek: 30 }] }, D.noweZdarzenie('kawa', 'zakup', '2026-11-20', { ile: 1, sklep: 'Palarnia' }));
  await idz('#/ustawienia'); await idz('#/'); await klik(karta('Kawa').querySelector('.glowny'), 1000);
  ok('bez sklepu na karcie: ten z ostatniego zakupu', zakupy('kawa'), ['Palarnia', 'Palarnia']);
  await idz('#/produkt/kawa'); await klik('.wpisy button'); wpisz(q('#okno form'), { sklep: 'PALARNIA' }); await klik('#okno button[value=tak]', 120);
  ok('poprawiany zakup też dostaje znaną nazwę', zakupy('kawa'), ['Palarnia', 'Palarnia']);
  const uklad = H.ulozImport({ grupy: H.czytajTekst('2026-08-01;Mydło;1;5;ZOO ART').grupy.map(x => ({ ...x, cel: 'nowy' })) });
  ok('import też', [uklad.nowe[0].sklep, uklad.zakupy[0].sklep], ['Zooart', 'Zooart']);

  // ── Produkty sprzed wersji 0.6: link jest, sklepu nie ma
  const stary = (id, link, sklep = '') => ({ ...D.produkt('kawa'), id, nazwa: id, link, sklep });
  D.zapisz(stary('s1', 'https://zooart.com.pl/1'), stary('s2', 'https://sklep.sfd.pl/2'), stary('s3', ''), stary('s4', 'https://zooart.com.pl/4', 'Inny'));
  ok('uzupełnienie z linków', D.uzupelnioneSklepy().map(p => [p.id, p.sklep]), [['s1', 'Zooart'], ['s2', 'SFD']]);
  ok('samo liczenie nic nie zapisuje', D.produkt('s1').sklep, '');

  // ── Podpowiedzi w mailu: dwie puszki na zmianę, sucha karma, preparat bez prognozy
  await czystyPodglad(D, Y); D.zapisz({ id: 'x', typ: 'produkt', usun: 1, nazwa: 'x', parametry: [{ od: '' }] });
  const g = await udawanyGoogle(); let nr = 0;
  const prod = (id, nazwa, link, dni, od, reszta = {}, par = {}) => [{ id, typ: 'produkt', nazwa, kategoria: 'pies', przypomnij: 7, dodano: '2026-01-01', sklep: '', link, ean: '', notatka: '', ...reszta, parametry: [{ od: '', tryb: 'czas', szacunek: dni, naZapas: false, ...par }] },
    ...(od ? [{ id: `e${++nr}`, typ: 'zdarzenie', pid: id, rodzaj: 'zakup', data: od, utw: nr, ile: 1 }] : [])];
  const Z = 'https://zooart.com.pl/';
  D.zapisz(...prod('losos', 'Łosoś <b>', `${Z}losos`, 30, '2026-12-24'), ...prod('jagnie', 'Jagnięcina', `${Z}jagnie`, 38, '2026-12-24'), ...prod('sucha', 'Sucha', `${Z}sucha`, 69, '2026-12-24', { sklep: 'ZooArt' }),
    ...prod('syrop', 'Syrop', `${Z}syrop`, 70, '2026-12-24'), ...prod('zeby', 'Zęby', `${Z}zeby`, null, '2026-12-24'),
    ...prod('kofeina', 'Kofeina', 'https://sklep.sfd.pl/k', 30, '2026-12-24'), ...prod('omega', 'Omega', 'https://www.bulk.com/o', 65, '2026-12-24'), ...prod('kawa2', 'Kawa', 'https://www.bulk.com/k', null, null));
  g.przygotuj(); await Y.polacz(`${location.origin}/exec`, g.wl.get('klucz'), { nazwa: 'A', url: 'https://docs.google.com/x', wersja: '0.5', mail: '' });
  const m = g.trescMaila_('2027-01-20'), t = b(m.tekst), sekcja = x => x.split('\n\n').find(y => y.startsWith('ZAMÓW RAZEM'));
  ok('mail: zamów razem', sekcja(t), `ZAMÓW RAZEM
– ZooArt, z tej listy: Łosoś <b>, Jagnięcina
  Możesz dorzucić, bo skończy się w ciągu 6 tygodni:
  · Sucha. Do 3 marca, zostało 42 dni
    Zamów: https://zooart.com.pl/sucha
  Bez prognozy, sprawdź, ile zostało: Zęby`);
  const el = document.createElement('div'); el.innerHTML = m.html; const blok = [...el.querySelectorAll('h2')].find(x => x.textContent === 'Zamów razem')?.nextElementSibling;
  ok('mail w HTML', [blok.querySelector('b').textContent, blok.textContent.includes('Z tej listy: Łosoś <b>, Jagnięcina'), [...blok.querySelectorAll('a')].map(a => a.textContent)], ['ZooArt', true, ['Sucha', 'Zamów', 'Zęby']]);
  ok('jeden produkt ze sklepu to nie podpowiedź', [t.includes('Kofeina'), sekcja(t).includes('SFD')], [true, false]);
  // ── To samo na ekranie głównym, pod „Kup teraz”
  await dzien('2027-01-20'); const razem = () => q('#ekran .razem')?.innerText.split('\n').map(x => x.trim()).filter(Boolean);
  ok('aplikacja: zamów razem', razem(), ['Zamów razem', 'ZooArt', 'Do kupienia teraz: Łosoś <b>', 'Możesz dorzucić, bo skończy się w ciągu 6 tygodni:', 'Jagnięcina', 'Do 31 stycznia · 11 dni', 'Zamów', 'Sucha', 'Do 3 marca · 42 dni', 'Zamów', 'Bez prognozy, sprawdź, ile zostało: Zęby']);
  ok('aplikacja: zaraz pod „Kup teraz”, z linkami', [q('.razem').previousElementSibling.className, qa('.razem li li a').map(a => a.getAttribute('href'))], ['g-kup', ['#/produkt/jagnie', 'https://zooart.com.pl/jagnie', '#/produkt/sucha', 'https://zooart.com.pl/sucha']]);
  await dzien('2027-01-11'); ok('aplikacja: bez „Kup teraz” nie ma podpowiedzi', [Boolean(q('.g-wkrotce')), Boolean(q('.g-kup')), razem()], [true, false, undefined]);
  ok('nic na liście, więc bez podpowiedzi', sekcja(b(g.trescMaila_('2026-12-26').tekst)), undefined);
  D.zapisz({ ...D.produkt('jagnie'), parametry: [{ od: '', tryb: 'czas', szacunek: 8, naZapas: true }] }, { id: 'jz', typ: 'zdarzenie', pid: 'jagnie', rodzaj: 'stan', data: '2027-01-19', utw: 99, zapas: 2 }, { id: 'jo', typ: 'zdarzenie', pid: 'jagnie', rodzaj: 'otwarte', data: '2027-01-19', utw: 100 }); await Y.odRazu();
  ok('produkt, którego zapas starczy na ponad 2 tygodnie, można dorzucić', b(g.trescMaila_('2027-01-20').tekst).includes('· Jagnięcina.'), true);

  // ── Puszki po 3 dni w zapasie: mail musi przyjść w sobotę przed końcem, a nie dzień po nim
  const puszki = (ile, d) => P.policz({ przypomnij: 7, parametry: [{ od: '', tryb: 'dawka', wielkosc: 400, jednostka: 'g', dawka: 125, jednostkaDawki: 'g', naZapas: true, tylkoSzacunek: true }] },
    [{ rodzaj: 'zakup', data: '2026-12-29', ile, utw: 1 }, { rodzaj: 'otwarte', data: '2026-12-29', utw: 2 }], d);
  ok('puszki w mailu przed końcem', ['2027-01-02', '2027-01-09', '2027-01-16'].map(d => [8, 9].map(ile => P.doMaila(puszki(ile, d)))), [[false, false], [true, false], [true, true]]);
  ok('puszki: w aplikacji bez zmian', [puszki(8, '2027-01-16').status, puszki(8, '2027-01-19').status, puszki(8, '2027-01-16').koniec], ['wkrotce', 'kup', '2027-01-22']);

  // ── Ustawienia mówią, gdy skrypt jest za stary
  g.odpowiedz = {}; g.wlaczMail(); await Y.odRazu(); await idz('#/ustawienia');
  const uwaga = () => q('#o-mailu').textContent.includes('Kod.gs'); ok('nowy skrypt: bez uwagi', uwaga(), false);
  S.set.skrypt = '0.4'; await idz('#/'); await idz('#/ustawienia'); ok('skrypt 0.4: uwaga o podpowiedziach', uwaga(), true);

  await czystyPodglad(D, Y); globalThis.__mail2 = m; globalThis.__dzis = undefined;
  return w;
}
