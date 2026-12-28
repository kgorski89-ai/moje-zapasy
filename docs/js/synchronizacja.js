// Kolejka w tle. Klik zapisuje się od razu w telefonie, a tu wszystkie czekające zmiany idą
// do Arkusza jedną paczką. Ponowne wysłanie tej samej zmiany nic nie psuje, bo skrypt poznaje ją po id i czasie.
import { S, przyjmij, wyslane, zapiszUstawienia, wyslijWszystkoOdNowa } from './dane.js';

const PACZKA = 150;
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
  try { r = await r.json(); } catch { throw new Error('Skrypt zwrócił nieoczekiwaną odpowiedź. Sprawdź, czy wdrożenie ma dostęp „Wszyscy”.'); }
  if (!r.ok) throw Object.assign(new Error(r.blad ?? 'Skrypt zgłosił błąd.'), { kod: r.kod });
  return r;
}

export const sprawdz = (url, klucz) => wyslij('stan', {}, { url, klucz });

export async function polacz(url, klucz, arkusz) {
  await zapiszUstawienia({ url, klucz, rewizja: 0, arkusz: arkusz.nazwa, arkuszUrl: arkusz.url });
  await wyslijWszystkoOdNowa(); // to, co Arkusz już ma, skrypt pominie
  Object.assign(stan, { blad: null, klucz: false });
  return synchronizuj();
}

export const rozlacz = () => zapiszUstawienia({ url: null, klucz: null, rewizja: 0, arkusz: null, arkuszUrl: null, kiedy: null });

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
      // Produkty przed zdarzeniami, żeby Arkusz znał już ich nazwy.
      paczka = [...S.kolejka].map(id => S.rek.get(id)).filter(Boolean)
        .sort((a, b) => (a.typ === 'zdarzenie') - (b.typ === 'zdarzenie')).slice(0, PACZKA).map(r => ({ ...r }));
      const r = await wyslij('synchronizuj', { od: S.set.rewizja ?? 0, rekordy: paczka }, S.set);
      if (S.set.url !== polaczenie) return;
      await wyslane(paczka);
      const zmiana = await przyjmij(r.rekordy);
      await zapiszUstawienia({ rewizja: r.rewizja, kiedy: Date.now() });
      if (zmiana) dispatchEvent(new Event('dane-z-arkusza'));
    } while ((S.kolejka.size && paczka.length) || jeszczeRaz);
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
