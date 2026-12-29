// Kolejka w tle. Klik zapisuje się od razu w telefonie, a tu wszystkie czekające zmiany idą
// do Arkusza jedną paczką. Ponowne wysłanie tej samej zmiany nic nie psuje, bo skrypt poznaje ją po id i czasie.
import { S, przyjmij, wyslane, zapiszUstawienia, wyslijWszystkoOdNowa } from './dane.js';

const PACZKA = 150, ZDJEC_W_PACZCE = 10;
export const stan = { trwa: false, blad: null, klucz: false };
const oglos = () => dispatchEvent(new Event('stan-synchronizacji'));

const lokalnie = ['localhost', '127.0.0.1'].includes(location.hostname);
export const poprawnyAdres = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) || (lokalnie && u.startsWith(location.origin));

async function wyslij(akcja, dane, { url, klucz }) {
  let r;
  try {
    const tresc = JSON.stringify({ klucz, akcja, ...dane });
    // text/plain, bo skrypty Google nie odpowiadają na zapytania wstępne CORS.
    // keepalive pozwala dokończyć wysyłanie po zamknięciu aplikacji (działa do 64 KB).
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: tresc, keepalive: tresc.length < 20000, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error();
  } catch { throw Object.assign(new Error(navigator.onLine ? 'Arkusz nie odpowiada.' : 'Brak internetu.'), { siec: true }); }
  try { r = await r.json(); } catch { throw new Error('Skrypt zwrócił nieoczekiwaną odpowiedź. Sprawdź, czy wdrożenie ma dostęp „Każdy”.'); }
  if (!r.ok) throw Object.assign(new Error(r.blad ?? 'Skrypt zgłosił błąd.'), { kod: r.kod });
  return r;
}

// Skrypt przyjmuje zdjęcia od wersji 0.2. Starszy by je pominął, więc do czasu jego wymiany czekają w kolejce.
const skryptOd = wersja => { const [a, b] = String(S.set.skrypt ?? '0.0').split('.').map(Number); return a > 0 || b >= wersja; };
const umieZdjecia = () => skryptOd(2);
export const umieMail = () => skryptOd(4);
export const umieRazem = () => skryptOd(5);
const zdjecie = id => S.rek.get(id)?.typ === 'zdjecie';
export const doWyslania = () => [...S.kolejka].filter(id => S.rek.has(id) && (!zdjecie(id) || umieZdjecia()));
export const wstrzymaneZdjecia = () => (S.set.skrypt && !umieZdjecia() ? [...S.kolejka].filter(zdjecie).length : 0);

/** Cotygodniowy mail od razu, na adres ustawiony w Arkuszu. */
export const wyslijMail = () => wyslij('mail', {}, S.set);

export const sprawdz = (url, klucz) => wyslij('stan', {}, { url, klucz });

export async function polacz(url, klucz, arkusz) {
  await zapiszUstawienia({ url, klucz, rewizja: 0, arkusz: arkusz.nazwa, arkuszUrl: arkusz.url, skrypt: arkusz.wersja, mail: arkusz.mail ?? null });
  await wyslijWszystkoOdNowa(); // to, co Arkusz już ma, skrypt pominie
  Object.assign(stan, { blad: null, klucz: false });
  return synchronizuj();
}

export const rozlacz = () => zapiszUstawienia({ url: null, klucz: null, rewizja: 0, arkusz: null, arkuszUrl: null, kiedy: null, skrypt: null, mail: null });

let zegar, prob = 0, jeszczeRaz = false;

export function synchronizujZaChwile(ms = 250) {
  clearTimeout(zegar);
  zegar = setTimeout(synchronizuj, ms);
}

export async function synchronizuj() {
  if (!S.set.url || stan.klucz) return;
  if (stan.trwa) { jeszczeRaz = true; return; }
  clearTimeout(zegar);
  stan.trwa = true; oglos();
  const polaczenie = S.set.url;
  try {
    let paczka;
    do {
      jeszczeRaz = false;
      // Produkty przed zdarzeniami, żeby Arkusz znał już ich nazwy. Zdjęcia są duże, więc idą na końcu i po kilka.
      const kolej = r => ({ zdarzenie: 1, zdjecie: 2 })[r.typ] ?? 0;
      let zdjec = 0;
      paczka = doWyslania().map(id => S.rek.get(id)).sort((a, b) => kolej(a) - kolej(b))
        .filter(r => r.typ !== 'zdjecie' || zdjec++ < ZDJEC_W_PACZCE).slice(0, PACZKA).map(r => ({ ...r }));
      const r = await wyslij('synchronizuj', { od: S.set.rewizja ?? 0, rekordy: paczka }, S.set);
      if (S.set.url !== polaczenie) return;
      await wyslane(paczka);
      const zmiana = await przyjmij(r.rekordy);
      await zapiszUstawienia({ rewizja: r.rewizja, kiedy: Date.now(), skrypt: r.wersja, mail: r.mail ?? null });
      if (zmiana) dispatchEvent(new Event('dane-z-arkusza'));
    } while (doWyslania().length || jeszczeRaz);
    prob = 0; stan.blad = null;
  } catch (e) {
    stan.blad = e.message;
    stan.klucz = e.kod === 'KLUCZ';
    // Ponawiamy coraz rzadziej: 5 s, 10 s, 20 s… najwyżej co 5 minut.
    if (!stan.klucz) synchronizujZaChwile(Math.min(3e5, 5000 * 2 ** prob++));
  } finally { stan.trwa = false; oglos(); }
}

/** Po powrocie internetu albo otwarciu aplikacji nie czekamy na kolejną próbę. */
export function odRazu() { prob = 0; return synchronizuj(); }

export function danePolaczenia(kod) {
  const { u, k } = JSON.parse(atob(kod.replace(/-/g, '+').replace(/_/g, '/')));
  if (!u || !k) throw new Error();
  return { url: u, klucz: k };
}
