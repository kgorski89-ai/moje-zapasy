// Plik Excela z danymi: cztery karty do czytania i ukryta karta „Kopia danych”, z której da się wszystko odtworzyć.
import { S, dzis, produkty, produkt, kategorie, kategoria, zdarzenia, parametry, prognoza, ostatniaCena } from './dane.js';
import { okresSlownie, WERSJA } from './config.js';
import { zapiszXlsx, czytajXlsx } from './xlsx.js';
import { przesun } from './wydatki.js';

const P = globalThis.Prognoza;
const W_KOMORCE = 32000; // Excel mieści w komórce 32 767 znaków, a zdjęcie bywa dłuższe
const RODZAJE = ['zakup', 'otwarte', 'koniec', 'trwa', 'stan', 'cykl'];
const liczba = n => new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 3, useGrouping: false }).format(n);

// ───────── Eksport ─────────

function kartaProduktow(lista) {
  const kolumny = [{ n: 'Nazwa', szer: 38 }, { n: 'Kategoria' }, { n: 'Opakowanie' }, { n: 'Zużycie', szer: 22 }, { n: 'Starcza na (dni)', szer: 15, typ: 'liczba' }, { n: 'Skąd prognoza', szer: 30 }, { n: 'Dni do końca', typ: 'liczba' }, { n: 'Przewidywany koniec', szer: 19, typ: 'data' },
    { n: 'W zapasie', typ: 'liczba' }, { n: 'Kupuję na zapas', szer: 15 }, { n: 'Przypomnij (dni przed)', szer: 21, typ: 'liczba' }, { n: 'Ostatnia cena', typ: 'zl' }, { n: 'Sklep', szer: 18 }, { n: 'Link', szer: 40, typ: 'link' }, { n: 'Kod kreskowy', szer: 16 }, { n: 'Notatka', szer: 40 }];
  return { nazwa: 'Produkty', kolumny, wiersze: lista.map(p => {
    const x = parametry(p), w = prognoza(p);
    const zuzycie = x.tryb === 'dawka' ? `${liczba(x.dawka)} ${x.jednostkaDawki} ${okresSlownie(x.okres)}` : x.szacunekIle ? `na ${liczba(x.szacunekIle)} ${x.szacunekJedn === 'tyg' ? 'tyg.' : 'dni'}` : '';
    return [p.nazwa, kategoria(p.kategoria).nazwa, x.wielkosc ? `${liczba(x.wielkosc)} ${x.jednostka}` : '', zuzycie, w.naIle, P.opisZrodla(w), w.dni, w.koniec, w.naZapas ? w.zapas : null, w.naZapas ? 'tak' : '', p.przypomnij, ostatniaCena(p.id)?.cena, p.sklep, p.link, p.ean, p.notatka];
  }) };
}

const odNajnowszych = (a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.utw - a.utw);

function kartaZakupow(lista) {
  const zakupy = lista.flatMap(p => zdarzenia(p.id).filter(z => z.rodzaj === 'zakup').map(z => ({ ...z, p }))).sort(odNajnowszych);
  return { nazwa: 'Zakupy', kolumny: [{ n: 'Data', typ: 'data' }, { n: 'Produkt', szer: 38 }, { n: 'Kategoria' }, { n: 'Ile', szer: 8, typ: 'liczba' }, { n: 'Cena za opakowanie', szer: 19, typ: 'zl' }, { n: 'Razem', typ: 'zl' }, { n: 'Sklep', szer: 20 }],
    wiersze: zakupy.map(z => [z.data, z.p.nazwa, kategoria(z.p.kategoria).nazwa, z.ile || 1, z.cena > 0 ? z.cena : null, P.kwota(z) ? Math.round(P.kwota(z) * 100) / 100 : null, z.sklep]) };
}

function kartaCykli(lista) {
  const cykle = lista.flatMap(p => [
    ...prognoza(p).cykle.map(c => ({ ...c, p, skad: c.pewny ? 'potwierdzony' : 'z prognozy' })),
    ...zdarzenia(p.id).filter(z => z.rodzaj === 'cykl').map(z => ({ od: z.od, do: z.data, sztuk: z.sztuk || 1, p, skad: 'wpisany z historii' })),
  ].sort((a, b) => (a.od < b.od ? 1 : -1)));
  return { nazwa: 'Cykle zużycia', kolumny: [{ n: 'Produkt', szer: 38 }, { n: 'Od', typ: 'data' }, { n: 'Do', typ: 'data' }, { n: 'Dni', szer: 8, typ: 'liczba' }, { n: 'Opakowań', szer: 11, typ: 'liczba' }, { n: 'Koniec', szer: 20 }],
    wiersze: cykle.map(c => [c.p.nazwa, c.od, c.do, P.roznica(c.od, c.do), c.sztuk, c.skad]) };
}

function kartaWydatkow(lista) {
  const zakupy = lista.flatMap(p => zdarzenia(p.id).filter(z => P.kwota(z) && z.data <= dzis()).map(z => ({ ...z, k: kategoria(p.kategoria).id })));
  const uzyte = [...new Set(zakupy.map(z => z.k))].map(kategoria).sort((a, b) => kategorie().findIndex(k => k.id === a.id) - kategorie().findIndex(k => k.id === b.id));
  const wiersze = [], koniec = dzis().slice(0, 7);
  const kwoty = z => [...uzyte.map(k => P.suma(z.filter(x => x.k === k.id), '', '9')), P.suma(z, '', '9')];
  if (zakupy.length) {
    for (let m = zakupy.reduce((x, z) => (z.data < x ? z.data : x), '9').slice(0, 7); m <= koniec; m = przesun(m, 1)) wiersze.push([`${m}-01`, ...kwoty(zakupy.filter(z => z.data.startsWith(m)))]);
    wiersze.push(Object.assign(['Razem', ...kwoty(zakupy)], { typ: 'suma' }));
  }
  return { nazwa: 'Wydatki', kolumny: [{ n: 'Miesiąc', szer: 18, typ: 'miesiac' }, ...uzyte.map(k => ({ n: k.nazwa, typ: 'zl' })), { n: 'Razem', typ: 'zl' }], wiersze };
}

/** Wszystko, co potrzebne do odtworzenia. Same znaki ASCII, więc żaden program niczego po drodze nie zmieni. */
function kartaKopii(lista) {
  const rekordy = [...lista, ...lista.flatMap(p => zdarzenia(p.id)), ...[...S.rek.values()].filter(r => r.typ === 'zdjecie' && !r.usun && produkt(r.pid)), S.rek.get('kategorie')].filter(Boolean);
  const wiersze = [{ id: 'kopia', typ: 'informacja', wersja: WERSJA, zrobiona: Date.now() }, ...rekordy].map(r => {
    const t = JSON.stringify(r).replace(/[\u0080-\uffff]/g, z => `\\u${z.charCodeAt(0).toString(16).padStart(4, '0')}`);
    return [r.id, r.typ, ...t.match(new RegExp(`[^]{1,${W_KOMORCE}}`, 'g'))];
  });
  const ile = Math.max(...wiersze.map(w => w.length)) - 2;
  return { nazwa: 'Kopia danych', ukryty: true, kolumny: [{ n: 'ID', szer: 20 }, { n: 'Typ' }, ...Array.from({ length: ile }, (_, i) => ({ n: i ? `Dane ${i + 1}` : 'Dane', szer: 60 }))], wiersze };
}

export const nazwaPliku = () => `zakupy-cykliczne-${dzis()}.xlsx`;

export function plikExcela() {
  const lista = produkty().sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
  return zapiszXlsx([kartaProduktow, kartaZakupow, kartaCykli, kartaWydatkow, kartaKopii].map(k => k(lista)));
}

// ───────── Odtwarzanie ─────────

const jestDniem = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
const poprawny = r => {
  if (!r || typeof r.id !== 'string' || !r.id || r.usun) return false;
  if (r.typ === 'produkt') return typeof r.nazwa === 'string' && Array.isArray(r.parametry) && r.parametry.length > 0 && r.parametry.every(x => x && typeof x.od === 'string' && ['czas', 'dawka'].includes(x.tryb));
  if (r.typ === 'zdarzenie') return typeof r.pid === 'string' && RODZAJE.includes(r.rodzaj) && jestDniem(r.data) && (r.rodzaj !== 'cykl' || jestDniem(r.od));
  if (r.typ === 'zdjecie') return typeof r.pid === 'string' && typeof r.dane === 'string';
  return r.id === 'kategorie' && r.typ === 'ustawienia' && Array.isArray(r.lista) && r.lista.every(k => k && typeof k.id === 'string' && typeof k.nazwa === 'string');
};

/** Czyta kopię z pliku tej aplikacji albo z Arkusza Google pobranego jako Excel (kolumna „Dane” jest w obu). */
export async function wczytajKopie(bufor) {
  const wgId = new Map();
  let zrobiona = null;
  for (const { wiersze } of await czytajXlsx(bufor)) {
    const [naglowek = [], ...reszta] = wiersze, od = naglowek.indexOf('Dane');
    if (od < 0) continue;
    const ile = naglowek.slice(od).findIndex((n, i) => n !== (i ? `Dane ${i + 1}` : 'Dane'));
    for (const w of reszta) {
      let r;
      try { r = JSON.parse(w.slice(od, ile < 0 ? undefined : od + ile).join('')); } catch { continue; }
      if (r?.typ === 'informacja') zrobiona = Number(r.zrobiona) || null;
      else if (poprawny(r) && !((wgId.get(r.id)?.zm ?? 0) > r.zm)) wgId.set(r.id, r);
    }
  }
  const znany = pid => wgId.get(pid)?.typ === 'produkt' || produkt(pid);
  const rekordy = [...wgId.values()].filter(r => !r.pid || znany(r.pid));
  if (!rekordy.some(r => r.typ === 'produkt')) throw new Error('W tym pliku nie ma kopii danych. Wybierz plik zapisany przyciskiem „Eksportuj do Excela”.');
  return { zrobiona, rekordy };
}

// Dwa wpisy są takie same, gdy różnią się najwyżej czasem zapisu i kolejnością pól.
const pusty = v => v === null || v === undefined || v === '' || v === false || v === 0;
const uloz = v => (Array.isArray(v) ? v.map(uloz) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => !pusty(v[k])).map(k => [k, uloz(v[k])])) : v);
const odcisk = r => JSON.stringify(uloz({ ...r, zm: null, usun: null }));

/** Co z pliku różni się od tego, co jest w telefonie. */
export function porownaj(rekordy) {
  const w = { brakujace: [], usuniete: [], zmienione: [] };
  for (const r of rekordy) {
    const jest = S.rek.get(r.id);
    if (!jest) w.brakujace.push(r); else if (jest.usun) w.usuniete.push(r); else if (odcisk(jest) !== odcisk(r)) w.zmienione.push(r);
  }
  return w;
}

/** Rekordy do zapisania. Produkty z kategorii, której już nie ma, dostają ją z powrotem. */
export function doZapisania(wybrane, rekordy) {
  const zapis = wybrane.map(r => { const { usun, ...reszta } = r; return reszta; });
  const zPliku = rekordy.find(r => r.id === 'kategorie')?.lista ?? [];
  if (!zapis.some(r => r.id === 'kategorie')) {
    const uzyte = new Set(zapis.filter(r => r.typ === 'produkt').map(p => p.kategoria));
    const nowe = zPliku.filter(k => uzyte.has(k.id) && !kategorie().some(x => x.id === k.id));
    if (nowe.length) zapis.push({ ...(S.rek.get('kategorie') ?? { id: 'kategorie', typ: 'ustawienia' }), lista: [...kategorie(), ...nowe] });
  }
  return zapis;
}
