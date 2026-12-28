// Udawany aparat: zamiast obrazu z obiektywu pokazuje narysowany kod kreskowy. Czytnik i cały skaner są prawdziwe.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const odwroc = s => [...s].map(c => 1 - c).join(''), R = L.map(odwroc), G = R.map(s => [...s].reverse().join(''));
const UKLAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const cyfry = (t, uklad) => [...t].map((c, i) => ({ L, G, R })[uklad[i]][c]).join('');

export function paski(kod, upce) {
  if (upce) return `101${cyfry(kod.slice(1, 7), [...UKLAD[kod[7]]].map(z => (z === 'L' ? 'G' : 'L')).join(''))}010101`;
  if (kod.length === 8) return `101${cyfry(kod.slice(0, 4), 'LLLL')}01010${cyfry(kod.slice(4), 'RRRR')}101`;
  const k = kod.padStart(13, '0');
  return `101${cyfry(k.slice(1, 7), UKLAD[k[0]])}01010${cyfry(k.slice(7), 'RRRRRR')}101`;
}

/** Kod magazynowy ITF: parzysta liczba cyfr, pary przeplatane (paski i przerwy). */
export function paskiItf(cyfry) {
  const W = ['nnwwn', 'wnnnw', 'nwnnw', 'wwnnn', 'nnwnw', 'wnwnn', 'nwwnn', 'nnnww', 'wnnwn', 'nwnwn'], szer = z => (z === 'w' ? 3 : 1);
  let s = '1010';
  for (let i = 0; i < cyfry.length; i += 2) for (let j = 0; j < 5; j++) s += '1'.repeat(szer(W[cyfry[i]][j])) + '0'.repeat(szer(W[cyfry[i + 1]][j]));
  return `${s}11101`;
}

/** Rysuje paski na białym tle. m = szerokość najcieńszego paska w punktach, obrot w stopniach. */
export function rysujKod(p, ciag, { m = 4, obrot = 0, rozmycie = 0, x = p.canvas.width / 2, y = p.canvas.height / 2, wysokosc = 160 } = {}) {
  const w = ciag.length * m;
  p.save(); p.translate(x, y); p.rotate(obrot * Math.PI / 180); p.filter = rozmycie ? `blur(${rozmycie}px)` : 'none';
  p.fillStyle = '#fff'; p.fillRect(-w / 2 - 15 * m, -wysokosc / 2 - 20, w + 30 * m, wysokosc + 40);
  p.fillStyle = '#111'; [...ciag].forEach((b, i) => { if (b === '1') p.fillRect(-w / 2 + i * m, -wysokosc / 2, m, wysokosc); });
  p.restore();
}

export function udawanyAparat() {
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), p = c.getContext('2d');
  const a = { prosby: [], ustawienia: [], zatrzymane: 0, blad: null, zoom: true, obiektywy: 3, kod: null, wyglad: {}, wisi: false };
  let nr = 0;
  a.pokazPaski = ciag => { a.kod = ciag; a.wyglad = {}; };
  a.pokaz = (kod, upce, wyglad = {}) => { a.kod = kod && paski(kod, upce); a.wyglad = wyglad; };
  const rysuj = () => {
    p.fillStyle = '#b9b2a4'; p.fillRect(0, 0, 1080, 1920);
    p.fillStyle = `rgb(${nr++ % 255} 90 90)`; p.fillRect(0, 0, 40, 40); // zmiana obrazu = nowa klatka
    if (a.kod) rysujKod(p, a.kod, a.wyglad);
  };
  setInterval(rysuj, 40); rysuj();
  const m = navigator.mediaDevices;
  m.getUserMedia = async ({ video }) => {
    a.prosby.push(video);
    if (a.blad) throw new DOMException('Odmowa', a.blad);
    if (video.zoom && !a.zoom) throw new DOMException('Brak zgody na zoom', 'NotAllowedError');
    if (video.deviceId && a.brakObiektywu) throw new DOMException('Nie ma', 'OverconstrainedError');
    const s = c.captureStream(20), t = s.getVideoTracks()[0], stop = t.stop.bind(t);
    t.getCapabilities = () => ({ torch: true, focusMode: ['continuous', 'single-shot'], ...(a.zoom && { zoom: { min: 1, max: 2.5 } }) });
    t.getSettings = () => ({ deviceId: video.deviceId?.exact ?? 'o1' });
    t.applyConstraints = async o => { a.ustawienia.push(o.advanced[0]); if (a.wisi) await new Promise(() => {}); };
    t.stop = () => { a.zatrzymane++; stop(); };
    a.wlaczony = t;
    return s;
  };
  m.enumerateDevices = async () => [...Array.from({ length: a.obiektywy }, (_, i) => ({ kind: 'videoinput', deviceId: `o${i + 1}`, label: `camera ${i}, facing back` })), { kind: 'videoinput', deviceId: 'p', label: 'camera 9, facing front' }];
  return a;
}
