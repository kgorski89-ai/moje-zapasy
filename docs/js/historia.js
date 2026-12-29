// Dane historyczne: daty wpisane ręcznie oraz import tekstu przygotowanego przez Claude'a.
// Ten plik tylko czyta i układa dane. Zapis następuje dopiero po Twojej zgodzie, w app.js.
import { dzis, noweId, noweZdarzenie, poprawnyKod, produkt, produktZKodem, produkty, ujednolicSklep, zdarzenia } from './dane.js';
import { wielkosc } from './bazy.js';

const P = globalThis.Prognoza;
const NAJSTARSZA = '2000-01-01';
// W mailu jest data zamówienia, a „Kupione” klika się często dopiero po dostawie. Tyle dni różnicy to pewnie ten sam zakup.
const DOSTAWA = 4;

// ───────── „Dodaj historię”: daty zakupów albo pary „od – do” ─────────

/** Sprawdza wpisane daty. Zwraca tekst błędu albo ''. */
export function bladHistorii({ tryb, wiersze }) {
  const pelne = wiersze.filter(w => w.od || (tryb === 'pary' && w.do));
  if (!pelne.length) return 'Wpisz przynajmniej jedną datę.';
  const daty = pelne.flatMap(w => (tryb === 'pary' ? [w.od, w.do] : [w.od])).filter(Boolean);
  if (daty.some(d => d > dzis())) return 'Data nie może być z przyszłości.';
  if (daty.some(d => d < NAJSTARSZA)) return 'Sprawdź rok w datach.';
  if (tryb !== 'pary') return '';
  if (pelne.some(w => !w.od)) return 'Uzupełnij datę otwarcia.';
  if (pelne.some(w => w.do && w.do <= w.od)) return 'Data końca musi być późniejsza niż data otwarcia.';
  const ulozone = pelne.toSorted((a, b) => (a.od < b.od ? -1 : 1));
  if (ulozone.slice(0, -1).some(w => !w.do)) return 'Datę końca może pominąć tylko ostatnie opakowanie.';
  if (ulozone.some((w, i) => i && w.od < ulozone[i - 1].do)) return 'Dwa okresy zachodzą na siebie. Sprawdź daty.';
  return '';
}

/** Zamienia daty na wpisy produktu. Pomija te, które już są. */
export function wpisyZHistorii(pid, { tryb, wiersze }) {
  const jest = zdarzenia(pid), maDzien = (d, ...rodzaje) => jest.some(z => z.data === d && rodzaje.includes(z.rodzaj));
  const teraz = Date.now(), wpisy = [];
  const dodaj = (rodzaj, d, reszta) => wpisy.push({ ...noweZdarzenie(pid, rodzaj, d, reszta), utw: teraz + wpisy.length });
  let pominiete = 0;
  if (tryb === 'pary') {
    for (const w of wiersze.filter(x => x.od).sort((a, b) => (a.od < b.od ? -1 : 1))) {
      if (w.do ? jest.some(z => z.rodzaj === 'cykl' && z.od === w.od && z.data === w.do) : maDzien(w.od, 'otwarte', 'zakup')) pominiete++;
      else if (w.do) dodaj('cykl', w.do, { od: w.od }); else dodaj('otwarte', w.od);
    }
  } else {
    for (const d of [...new Set(wiersze.map(x => x.od).filter(Boolean))].sort()) if (maDzien(d, 'zakup')) pominiete++; else dodaj('zakup', d, { ile: 1, hist: true });
  }
  return { wpisy, pominiete };
}

// ───────── Import tekstu ─────────

export const NAGLOWEK = 'data;produkt;ile;cena;sklep;opakowanie;kod';
export const PRZYKLAD = `${NAGLOWEK}
2026-08-01;Kreatyna OstroVit;1;49,90;Allegro;500 g;
2026-09-29;Karma Brit Care Medium Adult;2;189,50;Zooplus;12 kg;8595602527830`;

/** Instrukcja dla Claude'a. Zawiera nazwy Twoich produktów, żeby zakupy od razu do nich pasowały. */
export function promptDlaClaude() {
  const nazwy = produkty().map(p => p.nazwa).sort((a, b) => a.localeCompare(b, 'pl'));
  return `Zamień tekst, który wklejam na końcu (maile z potwierdzeniem zamówienia, historia zamówień ze sklepów albo moje notatki), na listę zakupów w dokładnie takim formacie:

${PRZYKLAD}

Zasady:
- Odpowiedz jednym blokiem kodu. Pierwsza linia to nagłówek, taki jak w przykładzie. Dalej jedna linia na jeden produkt z jednego zamówienia. Pola oddzielaj średnikiem.
- data: dzień złożenia zamówienia, w zapisie RRRR-MM-DD. Dziś jest ${dzis()}.
- produkt: krótka nazwa z marką i rodzajem, bez wielkości opakowania. Ten sam produkt nazywaj zawsze tak samo, nawet gdy sklepy piszą go różnie.
- ile: liczba kupionych opakowań, sama cyfra.
- cena: za jedno opakowanie, w złotych, po rabacie, np. 189,50. Gdy znasz tylko sumę, podziel ją przez liczbę opakowań. Nie doliczaj dostawy.
- sklep: krótka nazwa sklepu.
- opakowanie: wielkość jednego opakowania, np. 12 kg, 500 g, 90 tabletek.
- kod: kod kreskowy EAN, tylko jeśli jest w tekście.
- Weź tylko rzeczy, które się zużywają i które kupuje się ponownie, np. karmę, suplementy, kawę, kosmetyki, chemię, filtry. Pomiń zakupy jednorazowe, dostawę, zwroty i anulowane zamówienia.
- Kilka maili o tym samym zamówieniu to jeden zakup.
- Nie zgaduj. Gdy czegoś nie ma w tekście, zostaw puste pole. Zakupy bez daty i inne wątpliwości dopisz na końcu bloku jako linie zaczynające się od #.
${nazwy.length ? `\nMam już w aplikacji te produkty. Jeśli zakup dotyczy któregoś z nich, użyj dokładnie tej nazwy:\n${nazwy.map(n => `- ${n}`).join('\n')}\n` : ''}
Oto tekst:

`;
}

const bezOgonkow = t => String(t ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, '');
const slowa = t => bezOgonkow(t).replace(/(\d)[.,](\d)/g, '$1_$2').replace(/(\d)\s+(kg|g|ml|cl|l)\b/g, '$1$2').split(/[^a-z0-9_]+/).filter(Boolean);
const klucz = t => slowa(t).join(' ');

/** Data w kilku popularnych zapisach → RRRR-MM-DD albo null. */
export function naDate(t) {
  const m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(t) ?? (x => x && [0, x[3], x[2], x[1]])(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/.exec(t));
  if (!m) return null;
  const d = `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`, x = new Date(`${d}T00:00:00Z`);
  return !isNaN(x) && x.toISOString().slice(0, 10) === d ? d : null;
}

/** „1 234,50 zł” → 1234.5 */
export function naCene(t) {
  let x = String(t ?? '').replace(/[^\d.,-]/g, '');
  const dziesietny = Math.max(x.lastIndexOf(','), x.lastIndexOf('.'));
  if (dziesietny >= 0) x = `${x.slice(0, dziesietny).replace(/[.,]/g, '')}.${x.slice(dziesietny + 1)}`;
  const n = parseFloat(x);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function podziel(linia, znak) {
  const pola = [];
  let pole = '', cudzyslow = false;
  for (let i = 0; i < linia.length; i++) {
    const c = linia[i];
    if (c === '"' && (cudzyslow || !pole.trim())) { if (cudzyslow && linia[i + 1] === '"') { pole += '"'; i++; } else cudzyslow = !cudzyslow; }
    else if (c === znak && !cudzyslow) { pola.push(pole.trim()); pole = ''; } else pole += c;
  }
  return [...pola, pole.trim()];
}

const KOLUMNY = { data: 'data', produkt: 'produkt', nazwa: 'produkt', ile: 'ile', ilosc: 'ile', sztuk: 'ile', cena: 'cena', sklep: 'sklep', opakowanie: 'opakowanie', wielkosc: 'opakowanie', kod: 'kod', ean: 'kod' };

/** Czyta wklejony tekst. Zwraca { grupy, bledy, uwagi }; grupa to zakupy jednego produktu. */
export function czytajTekst(tekst) {
  const bloki = [...tekst.matchAll(/```[^\n]*\n([\s\S]*?)(?:```|$)/g)].map(m => m[1]);
  let linie = (bloki.length ? bloki.join('\n') : tekst).split(/\r?\n/).map(l => l.trim().replace(/^\|(.*)\|$/, '$1').trim()).filter(l => l && !/^[-:|\s]+$/.test(l));
  const uwagi = linie.filter(l => l.startsWith('#')).map(l => l.replace(/^#+\s*/, '')).filter(Boolean);
  linie = linie.filter(l => !l.startsWith('#'));

  let uklad = NAGLOWEK.split(';'), znak = null;
  const naglowek = linie.findIndex(l => [';', '\t', '|', ','].some(z => {
    const pola = podziel(l, z).map(p => KOLUMNY[bezOgonkow(p)]);
    if (!pola.includes('data') || !pola.includes('produkt')) return false;
    uklad = pola; znak = z;
    return true;
  }));
  if (naglowek >= 0) linie = linie.slice(naglowek + 1);

  const grupy = [], bledy = [];
  for (const linia of linie) {
    const pola = podziel(linia, znak ?? [';', '\t', '|'].find(z => linia.includes(z)) ?? ';');
    const w = Object.fromEntries(uklad.map((k, i) => [k, pola[i] ?? '']).filter(([k]) => k));
    const zle = powod => bledy.push({ linia: linia.length > 90 ? `${linia.slice(0, 90)}…` : linia, powod });
    const data = naDate(w.data), nazwa = (w.produkt ?? '').replace(/\s+/g, ' ').slice(0, 120), cena = naCene(w.cena), ile = w.ile ? parseInt(w.ile.replace(/^\D+/, ''), 10) : 1;
    if (pola.length < 2) { zle('To nie wygląda na zakup.'); continue; }
    if (!data) { zle('Nie rozumiem daty.'); continue; }
    if (data > dzis() || data < NAJSTARSZA) { zle('Data jest z przyszłości albo sprzed 2000 roku.'); continue; }
    if (!nazwa) { zle('Brakuje nazwy produktu.'); continue; }
    if (!(ile >= 1 && ile <= 99) || cena < 0) { zle('Zła liczba sztuk albo cena.'); continue; }
    const cyfry = (w.kod ?? '').replace(/\D/g, ''), kod = poprawnyKod(cyfry) ? cyfry : '';
    let g = grupy.find(x => x.klucz === klucz(nazwa) || (kod && x.kod === kod));
    if (!g) grupy.push(g = { klucz: klucz(nazwa), nazwa, kod, kategoria: 'inne', wiersze: [] });
    g.kod ||= kod;
    g.wiersze.push({ data, ile, cena: cena || null, sklep: (w.sklep ?? '').slice(0, 80), opakowanie: wielkosc(w.opakowanie), wybor: null });
  }
  for (const g of grupy) {
    g.wiersze.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    const [p, pewne] = dopasuj(g);
    Object.assign(g, { cel: p ? `p:${p.id}` : 'nowy', doSprawdzenia: Boolean(p && !pewne) });
  }
  return { grupy, bledy, uwagi };
}

/** Szuka produktu z aplikacji: najpierw po kodzie, potem po nazwie, na końcu po wspólnych słowach. */
function dopasuj(g) {
  const poKodzie = g.kod && produktZKodem(g.kod), taSama = produkty().find(p => klucz(p.nazwa) === g.klucz);
  if (poKodzie || taSama) return [poKodzie || taSama, true];
  const a = new Set(g.klucz.split(' '));
  const miara = zbior => [...zbior].filter(s => /^\d[\d_]*(kg|g|ml|cl|l)$/.test(s)).join();
  const podobne = produkty().map(p => {
    const b = new Set(slowa(p.nazwa)), wspolne = [...a].filter(s => b.has(s) && s.length > 3).length;
    const rozneMiary = miara(a) && miara(b) && miara(a) !== miara(b);
    return { p, ile: !rozneMiary && wspolne && wspolne >= Math.min(a.size, b.size) / 2 ? wspolne : 0 };
  }).filter(x => x.ile).sort((x, y) => y.ile - x.ile);
  return podobne.length && podobne[0].ile > (podobne[1]?.ile ?? 0) ? [podobne[0].p, false] : [null, true];
}

/** Zmienia, dokąd trafi grupa. Grupy, które były „razem z nią”, nie mogą zniknąć przez jej pominięcie. */
export function ustawCel(imp, i, cel) {
  Object.assign(imp.grupy[i], { cel, doSprawdzenia: false });
  if (cel !== 'nowy') imp.grupy.forEach(g => { if (g.cel === `g:${i}`) g.cel = cel === 'pomin' ? 'nowy' : cel; });
}

function nowyProdukt(g, wiersze) {
  const ostatni = wez => wiersze.findLast(wez), o = ostatni(w => w.opakowanie)?.opakowanie;
  return {
    id: noweId(), typ: 'produkt', dodano: dzis(), nazwa: g.nazwa, kategoria: g.kategoria, sklep: ujednolicSklep(ostatni(w => w.sklep)?.sklep), link: '', ean: g.kod, przypomnij: 7, notatka: '',
    parametry: [{ od: '', tryb: 'czas', szacunek: null, szacunekIle: null, szacunekJedn: 'dni', wielkosc: o?.ile ?? null, jednostka: o?.jednostka ?? 'g', dawka: null, jednostkaDawki: 'g', naZapas: false, tylkoSzacunek: false }],
  };
}

/** Układa cały import: które zakupy wejdą, do jakich produktów i co z tego wyniknie dla prognozy. */
export function ulozImport(imp) {
  const cele = new Map(), teraz = Date.now();
  imp.grupy.forEach((g, i) => {
    if (g.cel === 'pomin') { g.wiersze.forEach(w => { w.powod = ''; w.wejdzie = false; }); return; }
    const c = g.cel === 'nowy' ? `g:${i}` : g.cel;
    if (!cele.has(c)) cele.set(c, { grupy: [], wiersze: [] });
    cele.get(c).grupy.push(i);
    cele.get(c).wiersze.push(...g.wiersze);
  });
  const nowe = [], zakupy = [];
  for (const [c, x] of cele) {
    const stary = c.startsWith('p:') ? produkt(c.slice(2)) : null, jest = stary ? zdarzenia(stary.id) : [], widziane = new Set();
    x.wiersze.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
    for (const w of x.wiersze) {
      const taki = [w.data, w.ile, w.cena].join('/'), zapisane = jest.filter(z => z.rodzaj === 'zakup').map(z => z.data);
      const obok = zapisane.find(d => Math.abs(P.roznica(d, w.data)) <= DOSTAWA);
      w.powod = zapisane.includes(w.data) ? 'już jest' : widziane.has(taki) ? 'powtórzone' : obok ? `jest z ${+obok.slice(8)}.${obok.slice(5, 7)}` : '';
      w.wejdzie = w.wybor ?? !w.powod;
      widziane.add(taki);
    }
    const wchodza = x.wiersze.filter(w => w.wejdzie);
    if (stary || wchodza.length) x.produkt = stary ?? nowyProdukt(imp.grupy[+c.slice(2)], wchodza);
    if (!wchodza.length) continue;
    const wpisy = wchodza.map((w, i) => ({ ...noweZdarzenie(x.produkt.id, 'zakup', w.data, { ile: w.ile, cena: w.cena, sklep: ujednolicSklep(w.sklep), hist: true }), utw: teraz + i }));
    if (!stary) nowe.push(x.produkt);
    zakupy.push(...wpisy);
    x.prognoza = P.policz(x.produkt, [...jest, ...wpisy], dzis());
  }
  return { cele: [...cele.values()], nowe, zakupy };
}
