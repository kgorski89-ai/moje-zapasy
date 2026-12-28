// Testy skanera na udawanym aparacie, z prawdziwym czytnikiem ZXing. W konsoli podglądu wpisz:
//   (await import('/test/testy-skanera.js')).default()
import { paski, paskiItf, rysujKod, udawanyAparat } from '/test/udawany-aparat.js';

export default async function testy() {
  if (location.hostname !== 'localhost') throw new Error('Tylko na localhost');
  const K = await import('/js/skaner.js'), D = await import('/js/dane.js');
  const w = [], cz = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
  const ok = (n, jest, ma) => { const z = JSON.stringify(jest) === JSON.stringify(ma); w.push(`${z ? 'OK  ' : 'BŁĄD'} ${n}${z ? '' : ` – jest ${JSON.stringify(jest)}, miało być ${JSON.stringify(ma)}`}`); };
  const czekaj = async (warunek, co, ms = 9000) => { const t = performance.now(); while (!warunek()) { if (performance.now() - t > ms) throw new Error(`Nie doczekałem się: ${co}`); await cz(30); } };
  const dziala = () => czekaj(() => q('#skaner').dataset.stan === 'dziala', 'działający skaner');
  const a = udawanyAparat();
  await D.zapiszUstawienia({ skaner: { czytnik: 'zxing', dzwiek: false } });

  // ── Potwierdzanie odczytów
  const p = K.potwierdzanie(), kod = '5900512300108';
  ok('pierwszy odczyt nie wystarcza', p(kod, 0), null);
  ok('drugi w 1,5 s potwierdza', p(kod, 1400), kod);
  ok('za późno', p(kod, 3000), null);
  ok('zła cyfra kontrolna odpada', [p('5900512300109', 0), p('5900512300109', 100)], [null, null]);
  ok('dwa kody w kadrze nie blokują się', (() => { const x = K.potwierdzanie(); return [x(kod, 0), x('96385074', 0), x(kod, 50)]; })(), [null, null, kod]);

  // ── Odczyt wszystkich formatów
  for (const [n, k, upce] of [['EAN-13', kod], ['EAN-8', '96385074'], ['UPC-A', '036000291452'], ['UPC-E', '04252614', true]]) {
    a.pokaz(k, upce);
    const t = performance.now(), wynik = await Promise.race([K.skanuj(), cz(9000).then(() => ({ kod: 'nie odczytano' }))]);
    K.zamknijSkaner();
    ok(`${n} odczytany (${Math.round(performance.now() - t)} ms)`.replace(/\(.*\)/, ''), D.pelnyKod(wynik.kod).replace(/^0+/, ''), D.pelnyKod(k).replace(/^0+/, ''));
  }
  ok('po odczycie aparat wyłączony', [a.wlaczony.readyState, q('#skaner').open], ['ended', false]);

  // ── Prośba o obraz, przybliżenie, wyostrzanie, latarka
  a.pokaz(null); a.prosby.length = 0; a.ustawienia.length = 0;
  let wynik = K.skanuj(); await dziala(); await cz(150);
  ok('Full HD, tylny aparat, zoom', a.prosby[0], { zoom: true, facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } });
  ok('na początku ostrość ciągła i 2×', a.ustawienia, [{ focusMode: 'continuous' }, { zoom: 2 }]);
  ok('tylko obsługiwane przybliżenia', [...document.querySelectorAll('[data-zoom]')].map(b => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`), ['1×', '1,5×', '2×*']);
  ok('wskazówka o odległości', q('.sk-wskazowka').textContent, 'Trzymaj telefon ok. 15–20 cm od produktu i przybliżaj przyciskiem, nie ręką');
  q('[data-zoom="1.5"]').click(); await cz(50);
  ok('wybór przybliżenia zapamiętany', [a.ustawienia.at(-1), K.ustawienia().zoom], [{ zoom: 1.5 }, 1.5]);
  const v = q('#skaner video'), r = v.getBoundingClientRect();
  v.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); await cz(50);
  const punkt = a.ustawienia.at(-1).pointsOfInterest[0]; // mysz podaje całe piksele, stąd zaokrąglenie
  ok('stuknięcie w środek ostrzy środek', [punkt.x.toFixed(2), punkt.y.toFixed(2), a.ustawienia.at(-1).focusMode], ['0.50', '0.50', 'single-shot']);
  v.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left, clientY: r.top })); await cz(50);
  const skala = Math.max(r.width / 1080, r.height / 1920), rog = a.ustawienia.at(-1).pointsOfInterest[0];
  ok('róg przeliczony z uwzględnieniem przycięcia', [rog.x.toFixed(3), rog.y.toFixed(3)], [((1080 - r.width / skala) / 2 / 1080).toFixed(3), ((1920 - r.height / skala) / 2 / 1920).toFixed(3)]);
  await cz(2600); ok('po chwili znowu ostrość ciągła', a.ustawienia.at(-1), { focusMode: 'continuous' });
  q('[data-s=latarka]').click(); await cz(50);
  ok('latarka', [a.ustawienia.at(-1), q('[data-s=latarka]').getAttribute('aria-pressed')], [{ torch: true }, 'true']);

  // ── Obiektywy
  q('[data-s=obiektyw]').click(); await cz(100); await dziala();
  ok('drugi obiektyw zapamiętany', [a.prosby.at(-1).deviceId, K.ustawienia().obiektyw], [{ exact: 'o2' }, 'o2']);
  ok('komunikat o obiektywie', q('.sk-wskazowka').textContent, 'Obiektyw 2 z 3 – zostaw ten, z którym kody czytają się najlepiej');
  q('[data-s=recznie]').click(); ok('„Wpisz kod ręcznie”', await wynik, { recznie: true });
  a.brakObiektywu = true; wynik = K.skanuj(); await dziala();
  ok('zniknięty obiektyw: wraca zwykły tylny', a.prosby.at(-1).facingMode, { ideal: 'environment' });
  K.zamknijSkaner(); ok('zamknięcie daje null', await wynik, null);
  a.brakObiektywu = false; await K.zapiszUstawieniaSkanera({ obiektyw: '' });

  // ── Brak zoomu, brak zgody, zamknięcie w trakcie włączania
  a.zoom = false; wynik = K.skanuj(); await dziala(); await cz(150);
  ok('bez zgody na zoom aparat i tak działa', [q('.sk-zoom').hidden, q('.sk-wskazowka').textContent], [true, 'Ustaw kod w ramce. Stuknij obraz, żeby wyostrzyć']);
  K.zamknijSkaner(); await wynik;
  a.blad = 'NotAllowedError'; wynik = K.skanuj(); await cz(150);
  ok('brak zgody na aparat', [q('#skaner').dataset.stan, q('.sk-blad p').textContent.startsWith('Brak zgody na aparat.')], ['blad', true]);
  a.blad = null; q('[data-s=ponow]').click(); await dziala(); ok('„Spróbuj ponownie”', q('#skaner').dataset.stan, 'dziala');
  K.zamknijSkaner(); await wynik;
  const przed = a.zatrzymane; wynik = K.skanuj(); K.zamknijSkaner(); await wynik; await cz(200);
  ok('szybkie zamknięcie nie zostawia włączonego aparatu', [a.zatrzymane - przed, a.wlaczony.readyState], [1, 'ended']);

  // ── Praca w tle
  let widac = 'visible'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => widac });
  const zmien = async s => { widac = s; document.dispatchEvent(new Event('visibilitychange')); await cz(150); };
  wynik = K.skanuj(); await dziala();
  await zmien('hidden'); ok('w tle aparat wyłączony', a.wlaczony.readyState, 'ended');
  await zmien('visible'); await dziala(); ok('po powrocie znowu działa', a.wlaczony.readyState, 'live');
  K.zamknijSkaner(); await wynik; delete document.visibilityState;

  // ── Wbudowany czytnik i zapasowy
  const byl = globalThis.BarcodeDetector;
  const wbudowany = (formaty, zepsuty) => { globalThis.BarcodeDetector = class { static async getSupportedFormats() { return formaty; } async detect() { if (zepsuty) throw new Error('usługa niedostępna'); return []; } }; };
  const wybierz = async cz => { await K.zapiszUstawieniaSkanera({ czytnik: 'zxing' }); await K.przygotujCzytnik(); await K.zapiszUstawieniaSkanera({ czytnik: cz }); return K.przygotujCzytnik(); };
  wbudowany(['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code']); ok('czytnik wbudowany w telefon', await wybierz('auto'), 'telefon');
  wbudowany(['qr_code']); ok('bez potrzebnych formatów: ZXing', await wybierz('auto'), 'zxing');
  wbudowany(['ean_13', 'ean_8', 'upc_a', 'upc_e'], true); ok('zepsuty wbudowany: ZXing', await wybierz('auto'), 'zxing');

  // ── Telefon, w którym coś po cichu nie działa: skaner i tak ma odczytać kod
  const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'], odczytaj = async (ms = 9000) => { const x = await Promise.race([K.skanuj(), cz(ms).then(() => ({ kod: 'nie odczytano' }))]); K.zamknijSkaner(); return x?.kod; };
  const zWbudowanym = async detect => { await K.zapiszUstawieniaSkanera({ czytnik: 'zxing' }); await K.przygotujCzytnik(); globalThis.BarcodeDetector = class { static async getSupportedFormats() { return F; } detect(o) { return detect(o); } }; await K.zapiszUstawieniaSkanera({ czytnik: 'auto' }); };
  a.pokaz(kod);
  await zWbudowanym(async () => []); ok('wbudowany stale „nic nie widzi”: pomaga ZXing', await odczytaj(), kod);
  let ile = 0; await zWbudowanym(async () => { if (ile++) throw new Error('usługa padła'); return []; }); ok('wbudowany psuje się w trakcie', await odczytaj(), kod);
  await zWbudowanym(() => new Promise(() => {})); ok('wbudowany nie odpowiada od początku', await odczytaj(), kod);
  let raz = 0; await zWbudowanym(() => (raz++ ? new Promise(() => {}) : Promise.resolve([]))); ok('wbudowany milknie w trakcie', await odczytaj(), kod);
  if (byl) globalThis.BarcodeDetector = byl; else delete globalThis.BarcodeDetector;
  await K.zapiszUstawieniaSkanera({ czytnik: 'zxing' });
  a.wisi = true; ok('aparat nie odpowiada na ustawienie ostrości', await odczytaj(), kod); a.wisi = false;
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => new Promise(() => {}) } });
  ok('blokada ekranu nie odpowiada', await odczytaj(), kod); delete navigator.wakeLock;
  for (const [n, o] of [['mały', { m: 1.5 }], ['duży', { m: 9, wysokosc: 600 }], ['bokiem', { obrot: 90 }], ['krzywo', { obrot: 20 }], ['krzywo w drugą stronę', { obrot: -20 }]]) { a.pokaz(kod, false, o); ok(`kod ${n}`, await odczytaj(), kod); }

  // ── Podpowiedzi, gdy kod się nie czyta
  a.zoom = true; a.pokaz(null); await K.zapiszUstawieniaSkanera({ zoom: 2 }); wynik = K.skanuj(); await dziala(); await cz(4500);
  ok('po 4 s oddala, bo duży kod mógł się nie zmieścić', [a.ustawienia.at(-1), K.ustawienia().zoom, q('.sk-wskazowka').textContent], [{ zoom: 1 }, 2, 'Pokaż w ramce cały kod, razem z białym marginesem']);
  await cz(5200); ok('po 9 s wraca i radzi zdjęcie', [a.ustawienia.at(-1), q('.sk-wskazowka').textContent], [{ zoom: 2 }, 'Nie czyta się? Dotknij „Zdjęcie kodu”']);

  K.zamknijSkaner(); await wynik; a.pokazPaski(paskiItf('15900512300105')); wynik = K.skanuj(); await dziala(); await cz(1500);
  ok('kod magazynowy: mówi, dlaczego go nie bierze', [q('#skaner').open, q('.sk-wskazowka').textContent], [true, 'To inny rodzaj kodu, np. magazynowy. Kod produktu ma pod paskami 8, 12 lub 13 cyfr']);

  // ── Zdjęcie kodu
  const zrobZdjecie = async (rysuj, w1 = 3000, h1 = 4000) => {
    const c = Object.assign(document.createElement('canvas'), { width: w1, height: h1 }), p1 = c.getContext('2d');
    p1.fillStyle = '#887'; p1.fillRect(0, 0, w1, h1); rysuj(p1);
    const dt = new DataTransfer(); dt.items.add(new File([await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85))], 'kod.jpg', { type: 'image/jpeg' }));
    const pole = q('#skaner input[type=file]'); pole.files = dt.files; pole.dispatchEvent(new Event('change', { bubbles: true }));
  };
  await zrobZdjecie(() => {}); await czekaj(() => q('.sk-wskazowka').textContent.startsWith('Na zdjęciu nie widzę'), 'wynik pustego zdjęcia', 20000);
  ok('zdjęcie bez kodu: skaner działa dalej', q('#skaner').open, true);
  await zrobZdjecie(p1 => rysujKod(p1, paski(kod), { m: 5, wysokosc: 300, obrot: 12, rozmycie: 1.5 })); ok('kod ze zdjęcia', await Promise.race([wynik, cz(15000).then(() => null)]), { kod });
  const raport = K.ostatniRaport();
  ok('raport mówi, co zaszło', ['Wynik: odczytany', 'Obraz: 1080×1920', 'zxing: prób'].map(x => raport.includes(x)), [true, true, true]);
  await D.zapiszUstawienia({ skaner: undefined });
  return w;
}
