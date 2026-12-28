// Skaner kodów kreskowych. Rozwiązania sprawdzone w Biblioteczce: wysoka rozdzielczość, przybliżenie
// przyciskiem, wyostrzanie stuknięciem, wybór obiektywu i podwójne potwierdzenie każdego odczytu.
// Zasada: nic w telefonie nie może po cichu zatrzymać skanera. Na aparat i czytnik czekamy krótko,
// a gdy wbudowany czytnik nic nie znajduje, dołącza do niego ZXing.
import { S, zapiszUstawienia, poprawnyKod } from './dane.js';
import { html, ik, wstaw } from './html.js';
import { WERSJA } from './config.js';

const FORMATY = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
// Tych kodów nie przyjmujemy, ale rozpoznajemy je, żeby powiedzieć, dlaczego nic się nie dzieje.
const INNE = ['code_128', 'code_39', 'itf', 'qr_code', 'data_matrix'];
const ZOOMY = [1, 1.5, 2, 3];
const DOMYSLNE = { czytnik: 'auto', wibracje: true, dzwiek: true, zoom: 2, obiektyw: '' };
const Z_ZOOMEM = 'Trzymaj telefon ok. 15–20 cm od produktu i przybliżaj przyciskiem, nie ręką';
const BEZ_ZOOMU = 'Ustaw kod w ramce. Stuknij obraz, żeby wyostrzyć';
const CALY_KOD = 'Pokaż w ramce cały kod, razem z białym marginesem';
const RADA_ZDJECIE = 'Nie czyta się? Dotknij „Zdjęcie kodu”';

export const ustawienia = () => ({ ...DOMYSLNE, ...S.set.skaner });
export const zapiszUstawieniaSkanera = zmiany => zapiszUstawienia({ skaner: { ...ustawienia(), ...zmiany } });

const CISZA = 'Brak odpowiedzi';
/** Czeka na odpowiedź telefonu najwyżej przez podany czas. */
const najwyzej = (ms, obietnica) => {
  let zegar;
  return Promise.race([obietnica, new Promise((_, zle) => { zegar = setTimeout(() => zle(new Error(CISZA)), ms); })]).finally(() => clearTimeout(zegar));
};

// ───────── Czytniki ─────────

let czytnik = null; // główny: { rodzaj: 'telefon' | 'zxing', wybor, detect }
let zxing = null;   // obietnica zapasowego, wspólna dla wszystkich, którzy go potrzebują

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

/** Czytnik wbudowany w telefon albo null. Próbny odczyt sprawdza, czy w ogóle odpowiada. */
async function wbudowany() {
  if (!('BarcodeDetector' in globalThis)) return null;
  try {
    const umie = await najwyzej(1500, BarcodeDetector.getSupportedFormats());
    if (!FORMATY.every(f => umie.includes(f))) return null;
    const d = new BarcodeDetector({ formats: [...FORMATY, ...INNE.filter(f => umie.includes(f))] });
    await najwyzej(1500, d.detect(pustyObraz()));
    return { rodzaj: 'telefon', detect: o => d.detect(o) };
  } catch { return null; }
}

function zapasowy() {
  zxing ??= (async () => {
    const api = await wczytajZxing();
    api.prepareZXingModule({ overrides: { locateFile: n => new URL(`js/zxing/${n}`, document.baseURI).href } });
    const d = new api.BarcodeDetector({ formats: [...FORMATY, ...INNE] });
    await d.detect(pustyObraz());
    return { rodzaj: 'zxing', detect: o => d.detect(o) };
  })();
  zxing.catch(() => { zxing = null; });
  return zxing;
}

/** Przygotowuje czytnik wybrany w ustawieniach. Próbny odczyt od razu go rozgrzewa i sprawdza, czy działa. */
export async function przygotujCzytnik() {
  const wybor = ustawienia().czytnik;
  if (czytnik?.wybor === wybor) return czytnik.rodzaj;
  czytnik = null;
  czytnik = { ...(wybor === 'auto' && await wbudowany() || await zapasowy()), wybor };
  return czytnik.rodzaj;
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

let strumien = null, blokadaEkranu = null, obiektywy = [], zakoncz = null, zegarWskazowki, czytamZdjecie = false, samPrzybliza = true;
let proba = 0; // rośnie przy każdym włączeniu i wyłączeniu, więc spóźnione odpowiedzi aparatu łatwo odrzucić

const sciezka = () => strumien?.getVideoTracks()[0];
const mozliwosci = () => { try { return sciezka()?.getCapabilities?.() ?? {}; } catch { return {}; } };
const ustawAparat = async o => { await najwyzej(1500, sciezka().applyConstraints({ advanced: [o] })); };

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
  // Czytanie nie czeka na ostrość, przybliżenie ani blokadę ekranu. Na części telefonów te prośby zostają bez odpowiedzi.
  przygotujSterowanie(nr, video.play()).catch(() => {});
  if (await gotowy) { if (nr === proba) { wylacz(); pokazBlad('Czytnik kodów się nie uruchomił. Przy pierwszym użyciu potrzebuje internetu. Wpisz kod ręcznie.'); } return; }
  if (nr !== proba) return;
  okno.dataset.stan = 'dziala';
  nieGasEkranu(nr);
  czytaj(nr);
}

async function nieGasEkranu(nr) {
  try {
    const b = await navigator.wakeLock?.request('screen');
    if (nr === proba) blokadaEkranu = b; else b?.release().catch(() => {});
  } catch { /* ekran może zgasnąć, ale skaner działa */ }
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

const stalaWskazowka = () => ($('.sk-zoom').hidden ? BEZ_ZOOMU : Z_ZOOMEM);

function wskazowka(tekst, naChwile) {
  clearTimeout(zegarWskazowki);
  $('.sk-wskazowka').textContent = tekst;
  zegarWskazowki = naChwile ? setTimeout(() => wskazowka(stalaWskazowka()), 5000) : null;
}

async function przygotujSterowanie(nr, odtwarzanie) {
  await najwyzej(2000, odtwarzanie).catch(() => {});
  if (nr !== proba) return;
  const m = mozliwosci(), zoomy = m.zoom?.max >= 1.5 ? ZOOMY.filter(z => z >= (m.zoom.min || 1) && z <= m.zoom.max) : [];
  $('[data-s=latarka]').hidden = !m.torch;
  $('[data-s=latarka]').setAttribute('aria-pressed', 'false');
  if (!m.focusMode || m.focusMode.includes('continuous')) await ustawAparat({ focusMode: 'continuous' }).catch(() => {});
  if (nr !== proba) return;
  $('.sk-zoom').hidden = zoomy.length < 2;
  wstaw($('.sk-zoom'), zoomy.map(z => html`<button type="button" data-zoom="${z}">${String(z).replace('.', ',')}×</button>`));
  if (!zegarWskazowki && !czytamZdjecie) wskazowka(stalaWskazowka());
  if (zoomy.length > 1) await przybliz(ulubiony());
  const urzadzenia = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  if (nr !== proba) return;
  obiektywy = urzadzenia.filter(u => u.kind === 'videoinput' && /back|rear|environment|tył|tyln/i.test(u.label));
  $('[data-s=obiektyw]').hidden = obiektywy.length < 2;
}

const przyblizenia = () => [...okno.querySelectorAll('[data-zoom]')].map(b => +b.dataset.zoom);
/** Zapamiętane przybliżenie albo najbliższe, jakie ma ten obiektyw. */
const ulubiony = () => { const chce = ustawienia().zoom; return przyblizenia().reduce((a, b) => (Math.abs(b - chce) < Math.abs(a - chce) ? b : a)); };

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

/** Środek kadru w pełnej rozdzielczości: mały kod zajmuje wtedy większą część obrazu dla czytnika. Kąt prostuje krzywo trzymany kod. */
function srodek(v, kat = 0) {
  const k = widoczne(v), w = Math.round(k.w * 0.92), h = Math.round(k.h * 0.4);
  if (plotno.width !== w || plotno.height !== h) Object.assign(plotno, { width: w, height: h });
  pedzel.setTransform(1, 0, 0, 1, w / 2, h / 2);
  pedzel.rotate(kat * Math.PI / 180);
  pedzel.drawImage(v, -k.vw / 2, -k.vh / 2);
  return plotno;
}
const UJECIA = [v => v, v => srodek(v), v => v, v => srodek(v, 20), v => v, v => srodek(v, -20)];

let raport = null; // co się działo przy ostatnim skanowaniu, bez obrazu z aparatu
const kodyDoPrzyjecia = wyniki => wyniki.filter(w => !INNE.includes(w.format)).map(w => w.rawValue);

async function czytaj(nr) {
  const v = $('video'), potwierdz = potwierdzanie(), start = performance.now(), innych = new Map();
  let czytniki = [czytnik], etap = 0;
  samPrzybliza = true;
  raport = { czytniki: {}, inne: innych };
  // Wbudowany czytnik potrafi stale odpowiadać „nic nie widzę”, choć nie działa. Dlatego po chwili pomaga mu ZXing.
  const dolacz = () => zapasowy().then(z => { if (nr === proba && !czytniki.some(c => c.rodzaj === 'zxing')) czytniki.push(z); },
    () => { if (nr === proba && !czytniki.length) { wylacz(); pokazBlad('Czytnik w telefonie nie działa, a zapasowy potrzebuje internetu przy pierwszym użyciu. Wpisz kod ręcznie.'); } });
  if (czytnik.rodzaj === 'telefon') setTimeout(() => { if (nr === proba) dolacz(); }, 1200);
  // Zapasowy zegar jest potrzebny, bo przy zasłoniętej karcie przeglądarka nie zgłasza nowych klatek.
  const klatka = () => new Promise(r => { const z = setTimeout(r, v.requestVideoFrameCallback ? 250 : 40); v.requestVideoFrameCallback?.(() => { clearTimeout(z); r(); }); });
  for (let i = 0; nr === proba; i++) {
    const c = czytniki[i % czytniki.length];
    if (c && v.readyState >= 2 && v.videoWidth) {
      const r = raport.czytniki[c.rodzaj] ??= { prob: 0, kodow: 0, bledow: 0, ms: 0 }, t = performance.now();
      raport.obraz = `${v.videoWidth}×${v.videoHeight}`;
      r.prob++;
      try {
        const wyniki = await najwyzej(c.rodzaj === 'telefon' ? 1500 : 5000, c.detect(UJECIA[Math.floor(i / czytniki.length) % UJECIA.length](v)));
        if (nr !== proba) return;
        r.kodow += wyniki.length;
        for (const surowy of kodyDoPrzyjecia(wyniki)) {
          const kod = potwierdz(surowy, performance.now());
          if (kod) { sygnal(); return zamknij({ kod }); }
        }
        for (const { format } of wyniki) if (INNE.includes(format)) {
          innych.set(format, (innych.get(format) ?? 0) + 1);
          if (innych.get(format) % 8 === 2) wskazowka(/qr|matrix/.test(format) ? 'To nie kod kreskowy. Pokaż w ramce kod z pionowymi paskami' : 'To inny rodzaj kodu, np. magazynowy. Kod produktu ma pod paskami 8, 12 lub 13 cyfr', true);
        }
      } catch (e) {
        if (nr !== proba) return;
        // Pojedynczy błąd to pojedyncza klatka. Cisza albo powtarzające się błędy znaczą, że ten czytnik nie działa.
        if ((++r.bledow >= 3 || e?.message === CISZA) && c.rodzaj === 'telefon') { czytniki = czytniki.filter(x => x !== c); dolacz(); }
      }
      r.ms += performance.now() - t;
    }
    const s = (performance.now() - start) / 1000;
    if (etap === 0 && s > 4) { etap = 1; if (samPrzybliza && przyblizenia().length && ulubiony() > 1) przybliz(1); if (!innych.size) wskazowka(CALY_KOD, true); }
    if (etap === 1 && s > 9) { etap = 2; if (samPrzybliza && przyblizenia().length) przybliz(ulubiony()); wskazowka(RADA_ZDJECIE); }
    await klatka();
  }
}

// ───────── Odczyt ze zdjęcia ─────────

// Część zdjęcia, kąt i dłuższy bok w punktach. Wbudowany czytnik nie przyjmuje obrazów większych niż 2048.
const WYCINKI = [[1, 0, 2000], [0.6, 0, 2000], [1, 0, 1000], [0.35, 0, 2000], [1, 20, 2000], [1, -20, 2000], [0.6, 20, 2000], [0.6, -20, 2000]];

/** Szuka kodu na zdjęciu. Aparat telefonu ostrzy lepiej niż podgląd w przeglądarce, więc działa to także z trudnymi kodami. */
export async function kodZeZdjecia(plik) {
  const obraz = await createImageBitmap(plik);
  try {
    const czytniki = (await Promise.all([wbudowany(), zapasowy().catch(() => null)])).filter(Boolean);
    if (!czytniki.length) throw new Error('Brak czytnika');
    for (const [czesc, kat, bok] of WYCINKI) {
      const s = Math.min(1, bok / (Math.max(obraz.width, obraz.height) * czesc));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(obraz.width * czesc * s), height: Math.round(obraz.height * czesc * s) }), p = c.getContext('2d');
      p.translate(c.width / 2, c.height / 2); p.rotate(kat * Math.PI / 180); p.scale(s, s);
      p.drawImage(obraz, -obraz.width / 2, -obraz.height / 2);
      for (const cz of czytniki) {
        const kody = kodyDoPrzyjecia(await najwyzej(5000, cz.detect(c)).catch(() => [])).map(x => String(x).replace(/\D/g, ''));
        const kod = kody.find(poprawnyKod);
        if (kod) return kod;
      }
    }
    return null;
  } finally { obraz.close(); }
}

async function wybranoZdjecie(pole) {
  const plik = pole.files[0], dla = zakoncz;
  pole.value = '';
  if (!plik || !dla) return;
  const powiedz = (tekst, naChwile) => { if (okno.dataset.stan === 'blad') $('.sk-blad p').textContent = tekst; wskazowka(tekst, naChwile); };
  czytamZdjecie = true;
  powiedz('Czytam zdjęcie…');
  let kod = null, blad = '';
  try { kod = await kodZeZdjecia(plik); } catch { blad = 'Nie udało się odczytać zdjęcia. Sprawdź internet i spróbuj jeszcze raz.'; }
  czytamZdjecie = false;
  if (zakoncz !== dla) return;
  if (kod) { sygnal(); zamknij({ kod }); } else powiedz(blad || 'Na zdjęciu nie widzę kodu. Zrób je z bliska, na wprost i bez odblasku', true);
}

// ───────── Raport do diagnozy ─────────

export const ostatniRaport = () => S.set.raportSkanera ?? '';
function zapiszRaport(wynik) {
  if (!raport) return;
  const m = mozliwosci(), t = sciezka(), czytniki = Object.entries(raport.czytniki).map(([n, r]) => `${n}: prób ${r.prob}, kodów ${r.kodow}, błędów ${r.bledow}, średnio ${Math.round(r.ms / r.prob)} ms`);
  zapiszUstawienia({ raportSkanera: [`Zakupy cykliczne ${WERSJA}, ${new Date().toLocaleString('pl-PL')}`, `Wynik: ${wynik?.kod ? 'odczytany' : 'nieodczytany'}`,
    `Obraz: ${raport.obraz ?? 'brak'}, obiektyw: ${t?.label ?? '–'} (tylnych: ${obiektywy.length})`,
    `Przybliżenie: ${m.zoom ? `${t?.getSettings?.().zoom ?? '?'} z ${m.zoom.min}–${m.zoom.max}` : 'niedostępne'}, ostrość: ${m.focusMode?.join(', ') || 'niedostępna'}`,
    ...(czytniki.length ? czytniki : ['Żaden czytnik nie zaczął pracy']), `Inne kody: ${[...raport.inne].map(([f, n]) => `${f} ${n}`).join(', ') || 'brak'}`, navigator.userAgent].join('\n') });
  raport = null;
}

// ───────── Okno skanera ─────────

function zamknij(wynik) {
  if (!zakoncz) return;
  const gotowe = zakoncz;
  zakoncz = null;
  zapiszRaport(wynik);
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
      <div class="sk-inaczej"><button type="button" class="guzik cichy" data-s="zdjecie">Zdjęcie kodu</button><button type="button" class="guzik cichy" data-s="recznie">Wpisz ręcznie</button></div></div>
    <input type="file" accept="image/*" capture="environment" hidden>`);
  raport = { czytniki: {}, inne: new Map() };
  czytamZdjecie = false;
  okno.showModal();
  return new Promise(r => { zakoncz = r; wlacz(); });
}
export const zamknijSkaner = () => zamknij(null);

// Zamyka też przycisk „Wstecz” w telefonie. Zdarzenie przychodzi z opóźnieniem, więc mogło dotyczyć poprzedniego otwarcia.
okno.addEventListener('close', () => { if (!okno.open) zamknij(null); });
okno.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) { if (e.target.matches('video')) wyostrz(e); return; }
  if (b.dataset.zoom) { samPrzybliza = false; przybliz(+b.dataset.zoom); zapiszUstawieniaSkanera({ zoom: +b.dataset.zoom }); return; }
  ({ zamknij: () => zamknij(null), recznie: () => zamknij({ recznie: true }), zdjecie: () => $('input').click(), latarka: () => latarka(b), obiektyw: nastepnyObiektyw, ponow: wlacz })[b.dataset.s]?.();
});

okno.addEventListener('change', e => { if (e.target.type === 'file') wybranoZdjecie(e.target); });

// W tle aparat się wyłącza, a po powrocie włącza sam.
document.addEventListener('visibilitychange', () => {
  if (!zakoncz || okno.dataset.stan === 'blad') return;
  if (document.visibilityState === 'hidden') wylacz(); else if (!strumien) wlacz();
});
