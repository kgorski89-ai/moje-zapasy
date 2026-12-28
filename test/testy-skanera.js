// Testy skanera na udawanym aparacie, z prawdziwym czytnikiem ZXing. W konsoli podglądu wpisz:
//   (await import('/test/testy-skanera.js')).default()
import { udawanyAparat } from '/test/udawany-aparat.js';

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
  let wynik = K.skanuj(); await dziala();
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
  await cz(2700); ok('po chwili znowu ostrość ciągła', a.ustawienia.at(-1), { focusMode: 'continuous' });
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
  a.zoom = false; wynik = K.skanuj(); await dziala();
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
  if (byl) globalThis.BarcodeDetector = byl; else delete globalThis.BarcodeDetector;
  await D.zapiszUstawienia({ skaner: undefined });
  return w;
}
