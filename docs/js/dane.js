// Dane w IndexedDB telefonu. Każdy zapis trafia najpierw tutaj, a do Arkusza idzie w tle.
//  rekordy    – produkty, zdarzenia i lista kategorii; każdy ma id, typ i zm (kiedy zmieniony)
//  kolejka    – identyfikatory rekordów, które czekają na wysłanie; zostaje po zamknięciu aplikacji
//  ustawienia – adres skryptu i klucz dostępu (nigdy nie trafiają do rekordów)
// Usunięcie to znacznik usun: 1. Nic nie znika naprawdę, więc każde da się cofnąć.
import { KATEGORIE } from './config.js';

const P = globalThis.Prognoza;
const NAZWA = 'zakupy-cykliczne';
let dbp;

function db() {
  dbp ??= new Promise((ok, zle) => {
    const r = indexedDB.open(NAZWA, 1);
    r.onupgradeneeded = () => ['rekordy', 'kolejka', 'ustawienia'].forEach(m => r.result.createObjectStore(m));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => zle(r.error);
  });
  return dbp;
}

let zapisow = 0;
async function tx(magazyny, tryb, fn) {
  if (tryb === 'readwrite') zapisow++;
  const t = (await db()).transaction(magazyny, tryb);
  const wynik = fn(...[].concat(magazyny).map(m => t.objectStore(m)));
  return new Promise((ok, zle) => {
    t.oncomplete = () => ok(wynik?.result ?? wynik);
    t.onerror = t.onabort = () => zle(t.error);
  });
}

export const S = { rek: new Map(), kolejka: new Set(), set: {} };

export async function wczytaj() {
  let rek, kol, set, przed;
  // Gdy w trakcie wczytywania coś się zapisze, czytamy jeszcze raz. Inaczej świeży wpis zniknąłby z ekranu.
  do {
    przed = zapisow;
    [rek, kol, set] = await Promise.all([
      tx('rekordy', 'readonly', m => m.getAll()), tx('kolejka', 'readonly', m => m.getAllKeys()), tx('ustawienia', 'readonly', m => m.get('u')),
    ]);
  } while (przed !== zapisow);
  S.rek = new Map(rek.map(r => [r.id, r]));
  S.kolejka = new Set(kol);
  S.set = set instanceof IDBRequest ? {} : set ?? {};
  pamiec.clear();
}

export const noweId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Zapis zmian zrobionych w telefonie. */
export function zapisz(...rekordy) {
  const teraz = Date.now();
  for (const r of rekordy) {
    r.zm = Math.max(teraz, (S.rek.get(r.id)?.zm ?? 0) + 1);
    S.rek.set(r.id, r);
    S.kolejka.add(r.id);
  }
  pamiec.clear();
  const gotowe = tx(['rekordy', 'kolejka'], 'readwrite', (m, k) => { rekordy.forEach(r => { m.put(r, r.id); k.put(1, r.id); }); });
  dispatchEvent(new Event('zmiana-danych'));
  return gotowe;
}

/** Rekordy z Arkusza: wygrywa nowsza zmiana. Zwraca, czy coś się zmieniło. */
export async function przyjmij(rekordy) {
  const nowe = rekordy.filter(r => r && r.id && r.typ && r.zm > (S.rek.get(r.id)?.zm ?? 0));
  if (!nowe.length) return false;
  nowe.forEach(r => { S.rek.set(r.id, r); S.kolejka.delete(r.id); });
  pamiec.clear();
  await tx(['rekordy', 'kolejka'], 'readwrite', (m, k) => { nowe.forEach(r => { m.put(r, r.id); k.delete(r.id); }); });
  return true;
}

/** Zdejmuje z kolejki to, co dotarło, chyba że w międzyczasie znowu się zmieniło. */
export function wyslane(rekordy) {
  const gotowe = rekordy.filter(r => S.rek.get(r.id)?.zm === r.zm).map(r => r.id);
  gotowe.forEach(id => S.kolejka.delete(id));
  return tx('kolejka', 'readwrite', k => { gotowe.forEach(id => k.delete(id)); });
}

export function wyslijWszystkoOdNowa() {
  for (const id of S.rek.keys()) S.kolejka.add(id);
  return tx('kolejka', 'readwrite', k => { for (const id of S.rek.keys()) k.put(1, id); });
}

export function zapiszUstawienia(zmiany) {
  Object.assign(S.set, zmiany);
  return tx('ustawienia', 'readwrite', m => { m.put(S.set, 'u'); });
}

// ───────── Odczyt ─────────

const dzienWarszawa = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dzis = () => globalThis.__dzis ?? dzienWarszawa.format(new Date());

export const produkt = id => { const p = S.rek.get(id); return p?.typ === 'produkt' && !p.usun ? p : null; };
export const produkty = () => [...S.rek.values()].filter(r => r.typ === 'produkt' && !r.usun);
export const kategorie = () => S.rek.get('kategorie')?.lista ?? KATEGORIE;
export const kategoria = id => kategorie().find(k => k.id === id) ?? { id: 'inne', nazwa: 'Inne' };
export const zdarzenia = pid => [...S.rek.values()].filter(r => r.typ === 'zdarzenie' && r.pid === pid && !r.usun)
  .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.utw - a.utw));
export const parametry = p => p.parametry.at(-1);

const pamiec = new Map();
export function prognoza(p) {
  const klucz = `${p.id}/${dzis()}`;
  if (!pamiec.has(klucz)) pamiec.set(klucz, P.policz(p, zdarzenia(p.id), dzis()));
  return pamiec.get(klucz);
}

export const ostatniaCena = pid => zdarzenia(pid).find(z => z.rodzaj === 'zakup' && z.cena > 0) ?? null;

export function noweZdarzenie(pid, rodzaj, data, reszta = {}) {
  return { id: noweId(), typ: 'zdarzenie', pid, rodzaj, data, utw: Date.now(), ...reszta };
}

const cyfraSieZgadza = k => (10 - [...k.slice(0, -1)].reverse().reduce((s, c, i) => s + c * (i % 2 ? 1 : 3), 0) % 10) % 10 === +k.at(-1);

/** UPC-E to skrócony UPC-A: zwraca pełną postać. Inne kody zostają bez zmian. */
export function pelnyKod(kod) {
  if (!/^[01]\d{7}$/.test(kod) || cyfraSieZgadza(kod)) return kod;
  const [n, a, b, c, d, e, f, k] = kod;
  return (f < 3 ? n + a + b + f + '0000' + c + d + e : f === '3' ? n + a + b + c + '00000' + d + e : f === '4' ? n + a + b + c + d + '00000' + e : n + a + b + c + d + e + '0000' + f) + k;
}

/** Cyfra kontrolna EAN-13, EAN-8, UPC-A i UPC-E. */
export const poprawnyKod = kod => /^(\d{8}|\d{12,13})$/.test(kod) && cyfraSieZgadza(pelnyKod(kod));

/** Ten sam kod bywa odczytany z zerem na początku albo bez niego. */
const doPorownania = kod => pelnyKod(kod ?? '').replace(/^0+/, '');
export const produktZKodem = (kod, pozaId) => produkty().find(p => p.id !== pozaId && p.ean && doPorownania(p.ean) === doPorownania(kod)) ?? null;
