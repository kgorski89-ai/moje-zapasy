// Nazwa produktu po kodzie z czterech otwartych baz: żywność, karma, kosmetyki i reszta.
// Wystarczy jedno pytanie, bo serwer sam przekierowuje do właściwej bazy. Wysyłany jest tylko kod kreskowy.
import { pelnyKod } from './dane.js';

const BAZY = { food: 'Open Food Facts', petfood: 'Open Pet Food Facts', beauty: 'Open Beauty Facts', product: 'Open Products Facts' };
const tekst = t => String(t ?? '').replace(/\s+/g, ' ').trim();

const MIARY = [[/^(kg|g|ml|l)$/], [/^cl$/, 'ml', 10], [/^tabl/, 'tabletki'], [/^porcj/, 'porcje'], [/^(szt|kaps|saszet)/, 'szt.']];

/** „1,5 kg” → { ile: 1.5, jednostka: 'kg' }. Zapisów typu „6 x 100 g” nie zgadujemy. */
export function wielkosc(opis) {
  const m = tekst(opis).toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(\p{L}+)\.?$/u), miara = m && MIARY.find(([w]) => w.test(m[2]));
  const ile = miara ? parseFloat(m[1].replace(',', '.')) * (miara[2] ?? 1) : 0;
  return ile ? { ile, jednostka: miara[1] ?? m[2] } : null;
}

export function opiszProdukt(p) {
  let nazwa = tekst(p.product_name_pl) || tekst(p.product_name);
  if (!nazwa) return null;
  const marka = tekst(tekst(p.brands).split(',')[0]);
  if (marka && !nazwa.toLowerCase().includes(marka.toLowerCase())) nazwa = `${marka} ${nazwa}`;
  return { nazwa: nazwa.slice(0, 120), wielkosc: wielkosc(p.quantity), baza: BAZY[p.product_type] ?? BAZY.food };
}

/** Zwraca opis produktu, null (kodu nie ma w bazach) albo rzuca błąd, gdy bazy nie odpowiadają. */
export async function znajdzNazwe(kod) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v3/product/${pelnyKod(kod)}.json?product_type=all&fields=product_name,product_name_pl,brands,quantity,product_type`, { signal: AbortSignal.timeout(12000), credentials: 'omit' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Baza odpowiedziała: ${r.status}`);
  const { product } = await r.json();
  return product ? opiszProdukt(product) : null;
}
