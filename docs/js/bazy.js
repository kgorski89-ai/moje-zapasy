// Nazwa produktu po kodzie: najpierw leki z listy, która leży w aplikacji, potem cztery otwarte bazy (żywność, karma,
// kosmetyki i reszta). Bazom wystarczy jedno pytanie, bo serwer sam przekierowuje do właściwej. Wysyłany jest tylko kod kreskowy.
import { pelnyKod } from './dane.js';

const BAZY = { food: 'Open Food Facts', petfood: 'Open Pet Food Facts', beauty: 'Open Beauty Facts', product: 'Open Products Facts' };
const tekst = t => String(t ?? '').replace(/\s+/g, ' ').trim();

const MIARY = [[/^(kg|g|ml|l)$/], [/^cl$/, 'ml', 10], [/^(tabl|draż)/, 'tabletki'], [/^porcj/, 'porcje'], [/^(szt|kaps|sasz|pastyl)/, 'szt.']];

/** „1,5 kg” → { ile: 1.5, jednostka: 'kg' }. Zapisów typu „6 x 100 g” nie zgadujemy. */
export function wielkosc(opis) {
  const m = tekst(opis).toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(\p{L}+)\.?$/u), miara = m && MIARY.find(([w]) => w.test(m[2]));
  const ile = miara ? parseFloat(m[1].replace(',', '.')) * (miara[2] ?? 1) : 0;
  return ile ? { ile, jednostka: miara[1] ?? m[2] } : null;
}

/** Opis z rejestru leków: „50 tabl. w blistrze”, „3 blistry 10 tabl.”, „1 butelka 100 ml”. Kilku butelek ani zestawów nie zgadujemy. */
export function opakowanieLeku(opis) {
  const m = tekst(opis).toLowerCase().match(/^(?:(\d+) [\p{L}.-]+ )?(\d+(?:[.,]\d+)?) ?(\p{L}+)/u);
  const w = m && !opis.includes('+') && wielkosc(`${m[2]} ${m[3]}`), ile = Number(m?.[1] ?? 1);
  return w && (ile === 1 || ['tabletki', 'szt.'].includes(w.jednostka)) ? { ...w, ile: w.ile * ile } : null;
}

export function opiszProdukt(p) {
  let nazwa = tekst(p.product_name_pl) || tekst(p.product_name);
  if (!nazwa) return null;
  const marka = tekst(tekst(p.brands).split(',')[0]);
  if (marka && !nazwa.toLowerCase().includes(marka.toLowerCase())) nazwa = `${marka} ${nazwa}`;
  return { nazwa: nazwa.slice(0, 120), wielkosc: wielkosc(p.quantity), baza: BAZY[p.product_type] ?? BAZY.food };
}

/** Lista leków ma 100 plików (narzedzia/leki.py), więc telefon pobiera tylko jeden, do 50 KB. Numer to dwie cyfry kodu przed ostatnią. */
async function znajdzLek(kod) {
  const k = pelnyKod(kod).padStart(13, '0');
  const r = await fetch(`leki/${k.slice(-3, -1)}.txt`, { signal: AbortSignal.timeout(6000) });
  const wiersz = r.ok && (await r.text()).split('\n').find(l => l.startsWith(`${k}\t`));
  if (!wiersz) return null;
  const [, nazwa, opakowanie] = wiersz.split('\t');
  return { nazwa, wielkosc: opakowanieLeku(opakowanie), baza: 'Rejestr Produktów Leczniczych' };
}

/** Zwraca opis produktu, null (kodu nie ma w bazach) albo rzuca błąd, gdy bazy nie odpowiadają. */
export async function znajdzNazwe(kod) {
  const lek = await znajdzLek(kod).catch(() => null); // bez listy leków dalej działają bazy
  if (lek) return lek;
  const r = await fetch(`https://world.openfoodfacts.org/api/v3/product/${pelnyKod(kod)}.json?product_type=all&fields=product_name,product_name_pl,brands,quantity,product_type`, { signal: AbortSignal.timeout(12000), credentials: 'omit' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Baza odpowiedziała: ${r.status}`);
  const { product } = await r.json();
  return product ? opiszProdukt(product) : null;
}
