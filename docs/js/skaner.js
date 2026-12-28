// Skaner kodów kreskowych. Rozwiązania sprawdzone w Biblioteczce: wysoka rozdzielczość, przybliżenie
// przyciskiem, wyostrzanie stuknięciem, wybór obiektywu i podwójne potwierdzenie każdego odczytu.
import { S, zapiszUstawienia, poprawnyKod } from './dane.js';
import { html, ik, wstaw } from './html.js';

const FORMATY = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const ZOOMY = [1, 1.5, 2, 3];
const DOMYSLNE = { czytnik: 'auto', wibracje: true, dzwiek: true, zoom: 2, obiektyw: '' };
const Z_ZOOMEM = 'Trzymaj telefon ok. 15–20 cm od produktu i przybliżaj przyciskiem, nie ręką';
const BEZ_ZOOMU = 'Ustaw kod w ramce. Stuknij obraz, żeby wyostrzyć';

export const ustawienia = () => ({ ...DOMYSLNE, ...S.set.skaner });
export const zapiszUstawieniaSkanera = zmiany => zapiszUstawienia({ skaner: { ...ustawienia(), ...zmiany } });

// ───────── Czytnik ─────────

let czytnik = null; // { rodzaj: 'telefon' | 'zxing', wybor, detect }

const pustyObraz = () => Object.assign(document.createElement('canvas'), { width: 16, height: 16 });

function wczytajZxing() {
  return new Promise((ok, zle) => {
    if (globalThis.BarcodeDetectionAPI) return ok(globalThis.BarcodeDetectionAPI);
    const s = Object.assign(document.createElement('script'), { src: 'js/zxing/ponyfill.js' });
    s.onload = () => ok(globalThis.BarcodeDetectionAPI);
    s.onerror = () => { s.remove(); zle(new Error('Brak pliku czytnika')); };
    document.head.append(s);
  });
}

/** Przygotowuje czytnik wybrany w ustawieniach. Próbny odczyt od razu go rozgrzewa i sprawdza, czy działa. */
export async function przygotujCzytnik() {
  const wybor = ustawienia().czytnik;
  if (czytnik?.wybor === wybor) return czytnik.rodzaj;
  czytnik = null;
  if (wybor === 'auto' && 'BarcodeDetector' in globalThis) {
    try {
      const umie = await BarcodeDetector.getSupportedFormats();
      if (FORMATY.every(f => umie.includes(f))) {
        const d = new BarcodeDetector({ formats: FORMATY });
        await d.detect(pustyObraz());
        czytnik = { rodzaj: 'telefon', wybor, detect: o => d.detect(o) };
        return 'telefon';
      }
    } catch { /* wbudowany nie działa, więc niżej ZXing */ }
  }
  const api = await wczytajZxing();
  api.prepareZXingModule({ overrides: { locateFile: n => new URL(`js/zxing/${n}`, document.baseURI).href } });
  const d = new api.BarcodeDetector({ formats: FORMATY });
  await d.detect(pustyObraz());
  czytnik = { rodzaj: 'zxing', wybor, detect: o => d.detect(o) };
  return 'zxing';
}

/** Przyjmuje kod dopiero po dwóch takich samych odczytach w 1,5 s, bo nieostra klatka potrafi dać zły numer. */
export function potwierdzanie() {
  const widziane = new Map();
  return (surowy, teraz) => {
    const kod = String(surowy ?? '').replace(/\D/g, '');
    if (!poprawnyKod(kod)) return null;
    const pewny = teraz - (widziane.get(kod) ?? -Infinity) <= 1500;
    widziane.set(kod, teraz);
    return pewny ? kod : null;
  };
}

// ───────── Dźwięk i wibracja ─────────

let audio = null;
/** Przeglądarka pozwala włączyć dźwięk tylko podczas dotknięcia, dlatego przygotowujemy go przy otwarciu skanera. */
function przygotujDzwiek() {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; }
}

function sygnal() {
  const u = ustawienia();
  if (u.wibracje) navigator.vibrate?.(60);
  if (!u.dzwiek || !audio) return;
  try {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.value = 1320;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(t + 0.13);
  } catch { /* bez dźwięku */ }
}

// ───────── Aparat ─────────

const okno = document.querySelector('#skaner');
const $ = s => okno.querySelector(s);
const plotno = document.createElement('canvas'), pedzel = plotno.getContext('2d', { willReadFrequently: true });

let strumien = null, blokadaEkranu = null, obiektywy = [], zakoncz = null, zegarWskazowki;
let proba = 0; // rośnie przy każdym włączeniu i wyłączeniu, więc spóźnione odpowiedzi aparatu łatwo odrzucić

const sciezka = () => strumien?.getVideoTracks()[0];
const mozliwosci = () => { try { return sciezka()?.getCapabilities?.() ?? {}; } catch { return {}; } };
const ustawAparat = o => sciezka().applyConstraints({ advanced: [o] });

/** „zoom: true” prosi Chrome o zgodę na przybliżanie. Gdy się nie uda, aparat włącza się bez niego. */
async function otworzAparat() {
  const { obiektyw } = ustawienia(), rozmiar = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const tylny = { facingMode: { ideal: 'environment' }, ...rozmiar };
  const wybrany = obiektyw ? { deviceId: { exact: obiektyw }, ...rozmiar } : tylny;
  let blad;
  for (const video of [{ zoom: true, ...wybrany }, wybrany, ...(obiektyw ? [tylny] : [])]) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: false, video }); }
    catch (e) { blad = e; if (e.name === 'NotAllowedError' && !video.zoom) break; }
  }
  throw blad;
}

async function wlacz() {
  const nr = ++proba, video = $('video');
  okno.dataset.stan = 'start';
  $('.sk-blad p').textContent = '';
  if (!navigator.mediaDevices?.getUserMedia) return pokazBlad('Ta przeglądarka nie daje dostępu do aparatu. Otwórz aplikację w Chrome albo wpisz kod ręcznie.');
  // Czytnik rozgrzewa się, gdy aparat dopiero się włącza.
  const gotowy = przygotujCzytnik().then(() => null, e => e);
  let nowy;
  try { nowy = await otworzAparat(); } catch (e) {
    if (nr !== proba) return;
    return pokazBlad(e?.name === 'NotAllowedError' ? 'Brak zgody na aparat. W Chrome stuknij ikonę obok adresu strony, potem Uprawnienia, i włącz aparat. W zainstalowanej aplikacji: przytrzymaj jej ikonę → Informacje → Uprawnienia.'
      : 'Nie udało się włączyć aparatu. Zamknij inne aplikacje, które go używają, i spróbuj ponownie.');
  }
  if (nr !== proba) { nowy.getTracks().forEach(t => t.stop()); return; }
  strumien = nowy;
  video.srcObject = strumien;
  await video.play().catch(() => {});
  await przygotujSterowanie();
  if (await gotowy) { if (nr === proba) { wylacz(); pokazBlad('Czytnik kodów się nie uruchomił. Przy pierwszym użyciu potrzebuje internetu. Wpisz kod ręcznie.'); } return; }
  if (nr !== proba) return;
  okno.dataset.stan = 'dziala';
  try { blokadaEkranu = await navigator.wakeLock?.request('screen'); } catch { blokadaEkranu = null; }
  if (nr !== proba) { blokadaEkranu?.release().catch(() => {}); return; }
  czytaj(nr);
}

function wylacz() {
  proba++;
  strumien?.getTracks().forEach(t => t.stop());
  strumien = null;
  $('video').srcObject = null;
  blokadaEkranu?.release().catch(() => {});
  blokadaEkranu = null;
}

function pokazBlad(tekst) { okno.dataset.stan = 'blad'; $('.sk-blad p').textContent = tekst; }

function wskazowka(tekst, naChwile) {
  clearTimeout(zegarWskazowki);
  $('.sk-wskazowka').textContent = tekst;
  zegarWskazowki = naChwile ? setTimeout(() => wskazowka($('.sk-zoom').hidden ? BEZ_ZOOMU : Z_ZOOMEM), 5000) : null;
}

async function przygotujSterowanie() {
  const m = mozliwosci(), zoomy = m.zoom?.max >= 1.5 ? ZOOMY.filter(z => z >= (m.zoom.min || 1) && z <= m.zoom.max) : [];
  $('[data-s=latarka]').hidden = !m.torch;
  $('[data-s=latarka]').setAttribute('aria-pressed', 'false');
  if (!m.focusMode || m.focusMode.includes('continuous')) await ustawAparat({ focusMode: 'continuous' }).catch(() => {});
  $('.sk-zoom').hidden = zoomy.length < 2;
  wstaw($('.sk-zoom'), zoomy.map(z => html`<button type="button" data-zoom="${z}">${String(z).replace('.', ',')}×</button>`));
  if (zoomy.length > 1) {
    const chce = ustawienia().zoom;
    await przybliz(zoomy.reduce((a, b) => (Math.abs(b - chce) < Math.abs(a - chce) ? b : a)));
  }
  const urzadzenia = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  obiektywy = urzadzenia.filter(u => u.kind === 'videoinput' && /back|rear|environment|tył|tyln/i.test(u.label));
  $('[data-s=obiektyw]').hidden = obiektywy.length < 2;
  if (!zegarWskazowki) wskazowka(zoomy.length > 1 ? Z_ZOOMEM : BEZ_ZOOMU);
}

async function przybliz(zoom) {
  try { await ustawAparat({ zoom }); } catch { return; }
  okno.querySelectorAll('[data-zoom]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.zoom === zoom)));
}

async function nastepnyObiektyw() {
  const i = obiektywy.findIndex(o => o.deviceId === sciezka()?.getSettings().deviceId), n = (i + 1) % obiektywy.length;
  zapiszUstawieniaSkanera({ obiektyw: obiektywy[n].deviceId });
  wskazowka(`Obiektyw ${n + 1} z ${obiektywy.length} – zostaw ten, z którym kody czytają się najlepiej`, true);
  wylacz();
  await wlacz();
}

async function latarka(b) {
  const wl = b.getAttribute('aria-pressed') !== 'true';
  try { await ustawAparat({ torch: wl }); b.setAttribute('aria-pressed', String(wl)); } catch { wskazowka('Latarka nie działa z tym obiektywem', true); }
}

/** Widoczna część klatki. Podgląd jest przycięty (object-fit: cover), więc ekran i klatka mają inne współrzędne. */
function widoczne(v) {
  const r = v.getBoundingClientRect(), vw = v.videoWidth, vh = v.videoHeight, skala = Math.max(r.width / vw, r.height / vh);
  const w = r.width / skala, h = r.height / skala;
  return { r, vw, vh, skala, w, h, x: (vw - w) / 2, y: (vh - h) / 2 };
}

/** Stuknięcie wyostrza w tym miejscu, a po chwili aparat wraca do ciągłego wyostrzania. */
async function wyostrz(e) {
  const v = $('video'), k = widoczne(v), px = e.clientX - k.r.left, py = e.clientY - k.r.top, kolko = $('.sk-kolko');
  if (!strumien || !k.vw) return;
  kolko.style.left = `${px}px`; kolko.style.top = `${py}px`;
  kolko.classList.remove('widac'); void kolko.offsetWidth; kolko.classList.add('widac');
  const tryby = mozliwosci().focusMode ?? [], raz = tryby.includes('single-shot'), nr = proba;
  if (!tryby.length) return;
  const naKlatce = (p, od, bok) => Math.min(1, Math.max(0, (od + p / k.skala) / bok));
  await ustawAparat({ pointsOfInterest: [{ x: naKlatce(px, k.x, k.vw), y: naKlatce(py, k.y, k.vh) }], ...(raz && { focusMode: 'single-shot' }) }).catch(() => {});
  if (raz && tryby.includes('continuous')) setTimeout(() => { if (nr === proba) ustawAparat({ focusMode: 'continuous' }).catch(() => {}); }, 2500);
}

// ───────── Odczyt klatka po klatce ─────────

/** Środek kadru w pełnej rozdzielczości: mały kod zajmuje wtedy większą część obrazu dla czytnika. */
function srodek(v) {
  const k = widoczne(v), w = Math.round(k.w * 0.92), h = Math.round(k.h * 0.4);
  if (plotno.width !== w || plotno.height !== h) Object.assign(plotno, { width: w, height: h });
  pedzel.drawImage(v, k.x + k.w * 0.04, k.y + k.h * 0.3, k.w * 0.92, k.h * 0.4, 0, 0, w, h);
  return plotno;
}

async function czytaj(nr) {
  const v = $('video'), potwierdz = potwierdzanie();
  // Zapasowy zegar jest potrzebny, bo przy zasłoniętej karcie przeglądarka nie zgłasza nowych klatek.
  const klatka = () => new Promise(r => { const z = setTimeout(r, v.requestVideoFrameCallback ? 250 : 40); v.requestVideoFrameCallback?.(() => { clearTimeout(z); r(); }); });
  for (let i = 0; nr === proba; i++) {
    if (v.readyState >= 2 && v.videoWidth) {
      try {
        const wyniki = await czytnik.detect(i % 2 ? srodek(v) : v);
        if (nr !== proba) return;
        for (const w of wyniki) {
          const kod = potwierdz(w.rawValue, performance.now());
          if (kod) { sygnal(); return zamknij({ kod }); }
        }
      } catch { /* pojedyncza klatka, czytamy następną */ }
    }
    await klatka();
  }
}

// ───────── Okno skanera ─────────

function zamknij(wynik) {
  if (!zakoncz) return;
  const gotowe = zakoncz;
  zakoncz = null;
  wylacz();
  clearTimeout(zegarWskazowki); zegarWskazowki = null;
  if (okno.open) okno.close();
  gotowe(wynik);
}

/** Otwiera skaner. Zwraca { kod }, { recznie: true } albo null, gdy okno zostało zamknięte. */
export function skanuj() {
  zamknij(null);
  przygotujDzwiek();
  wstaw(okno, html`<video playsinline muted></video><div class="sk-ramka"></div><i class="sk-kolko"></i>
    <div class="sk-gora"><button type="button" class="okragly" data-s="zamknij" aria-label="Zamknij skaner">${ik('krzyzyk')}</button>
      <button type="button" class="okragly" data-s="latarka" aria-label="Latarka" aria-pressed="false" hidden>${ik('latarka')}</button></div>
    <p class="sk-wskazowka" role="status"></p>
    <div class="sk-blad" role="alert"><p></p><button type="button" class="guzik" data-s="ponow">Spróbuj ponownie</button></div>
    <div class="sk-dol"><div class="sk-rzad"><button type="button" class="pigulka" data-s="obiektyw" hidden>${ik('obiektyw')}Zmień obiektyw</button><div class="sk-zoom" role="group" aria-label="Przybliżenie" hidden></div></div>
      <button type="button" class="guzik cichy" data-s="recznie">Wpisz kod ręcznie</button></div>`);
  okno.showModal();
  return new Promise(r => { zakoncz = r; wlacz(); });
}
export const zamknijSkaner = () => zamknij(null);

// Zamyka też przycisk „Wstecz” w telefonie. Zdarzenie przychodzi z opóźnieniem, więc mogło dotyczyć poprzedniego otwarcia.
okno.addEventListener('close', () => { if (!okno.open) zamknij(null); });
okno.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) { if (e.target.matches('video')) wyostrz(e); return; }
  if (b.dataset.zoom) { przybliz(+b.dataset.zoom); zapiszUstawieniaSkanera({ zoom: +b.dataset.zoom }); return; }
  ({ zamknij: () => zamknij(null), recznie: () => zamknij({ recznie: true }), latarka: () => latarka(b), obiektyw: nastepnyObiektyw, ponow: wlacz })[b.dataset.s]?.();
});

// W tle aparat się wyłącza, a po powrocie włącza sam.
document.addEventListener('visibilitychange', () => {
  if (!zakoncz || okno.dataset.stan === 'blad') return;
  if (document.visibilityState === 'hidden') wylacz(); else if (!strumien) wlacz();
});
