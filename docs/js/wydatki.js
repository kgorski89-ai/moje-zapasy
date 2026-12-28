// Ile wydaję: sumy z cen wpisanych przy zakupach, w miesiącach i kategoriach.
import { S, dzis, produkt, kategoria } from './dane.js';

const P = globalThis.Prognoza, OKNO = 6;

export const przesun = (miesiac, ile) => { const [r, m] = miesiac.split('-').map(Number); return new Date(Date.UTC(r, m - 1 + ile, 1)).toISOString().slice(0, 7); };
const wMiesiacu = (zakupy, m) => P.suma(zakupy, `${m}-01`, `${m}-31`);

/** Wszystko, co pokazuje ekran wydatków dla miesiąca RRRR-MM. Bez miesiąca: bieżący. */
export function wydatki(wybrany) {
  const teraz = dzis().slice(0, 7);
  const zakupy = [...S.rek.values()].filter(z => z.typ === 'zdarzenie' && z.rodzaj === 'zakup' && !z.usun && z.data <= dzis() && produkt(z.pid));
  const pierwszy = zakupy.reduce((m, z) => (z.data < m ? z.data : m), dzis()).slice(0, 7);
  const miesiac = wybrany >= pierwszy && wybrany <= teraz ? wybrany : teraz, poprzedni = przesun(miesiac, -1);

  // Słupki: ostatnie miesiące, a przy starszym miesiącu – te, które się nim kończą.
  const koniec = miesiac > przesun(teraz, -OKNO) ? teraz : miesiac;
  const slupki = Array.from({ length: OKNO }, (_, i) => przesun(koniec, i - OKNO + 1)).filter(m => m >= pierwszy).map(m => ({ m, suma: wMiesiacu(zakupy, m) }));

  // Średnia tylko z pełnych, wcześniejszych miesięcy, od pierwszego z ceną.
  const zCena = zakupy.filter(z => P.kwota(z)), odCeny = zCena.reduce((m, z) => (z.data < m ? z.data : m), dzis()).slice(0, 7);
  const wczesniej = Array.from({ length: OKNO }, (_, i) => przesun(miesiac, -i - 1)).filter(m => m >= odCeny);

  const grupy = Map.groupBy(zCena.filter(z => [miesiac, poprzedni].includes(z.data.slice(0, 7))), z => kategoria(produkt(z.pid).kategoria).id);
  const kategorie = [...grupy].map(([id, l]) => ({ id, nazwa: kategoria(id).nazwa, suma: wMiesiacu(l, miesiac), przedtem: wMiesiacu(l, poprzedni) }))
    .sort((a, b) => b.suma - a.suma || b.przedtem - a.przedtem || a.nazwa.localeCompare(b.nazwa, 'pl'));

  const lista = zakupy.filter(z => z.data.slice(0, 7) === miesiac).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.utw - a.utw));
  return {
    miesiac, poprzedni: poprzedni >= pierwszy ? poprzedni : null, nastepny: miesiac < teraz ? przesun(miesiac, 1) : null,
    suma: wMiesiacu(zakupy, miesiac), przedtem: poprzedni >= odCeny ? wMiesiacu(zakupy, poprzedni) : null,
    srednia: wczesniej.length > 1 ? wczesniej.reduce((s, m) => s + wMiesiacu(zakupy, m), 0) / wczesniej.length : null,
    slupki, kategorie, lista, bezCeny: lista.filter(z => !P.kwota(z)).length, saCeny: zCena.length > 0,
  };
}
