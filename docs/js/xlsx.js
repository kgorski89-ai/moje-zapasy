// Zapis i odczyt plików Excela (.xlsx) bez dodatkowych bibliotek.
// Taki plik to archiwum ZIP z kilkoma plikami XML w środku.

const przez = async (dane, strumien) => new Uint8Array(await new Response(new Blob([dane]).stream().pipeThrough(strumien)).arrayBuffer());
const bajty = (...pola) => {
  const w = new Uint8Array(pola.reduce((s, [n]) => s + n, 0)), v = new DataView(w.buffer);
  let i = 0;
  for (const [n, x] of pola) { if (n === 2) v.setUint16(i, x, true); else v.setUint32(i, x, true); i += n; }
  return w;
};

// ───────── ZIP ─────────

const TABLICA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = d => { let c = -1; for (const b of d) c = TABLICA[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };

async function zip(pliki) {
  const t = new Date(), godzina = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, dzien = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate();
  const czesci = [], spis = [];
  let gdzie = 0;
  for (const [nazwa, tresc] of pliki) {
    const n = new TextEncoder().encode(nazwa), d = new TextEncoder().encode(tresc), maly = await przez(d, new CompressionStream('deflate-raw'));
    const wspolne = [[2, 20], [2, 0x800], [2, 8], [2, godzina], [2, dzien], [4, crc(d)], [4, maly.length], [4, d.length], [2, n.length], [2, 0]];
    czesci.push(bajty([4, 0x04034b50], ...wspolne), n, maly);
    spis.push(bajty([4, 0x02014b50], [2, 20], ...wspolne, [2, 0], [2, 0], [2, 0], [4, 0], [4, gdzie]), n);
    gdzie += 30 + n.length + maly.length;
  }
  const dlugosc = spis.reduce((s, x) => s + x.length, 0);
  return new Blob([...czesci, ...spis, bajty([4, 0x06054b50], [2, 0], [2, 0], [2, pliki.length], [2, pliki.length], [4, dlugosc], [4, gdzie], [2, 0])],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

async function rozpakuj(bufor) {
  const v = new DataView(bufor), wynik = new Map();
  let k = bufor.byteLength - 22;
  while (k >= 0 && v.getUint32(k, true) !== 0x06054b50) k--;
  if (k < 0) throw new Error('To nie jest plik Excela (.xlsx).');
  let i = v.getUint32(k + 16, true);
  for (let n = v.getUint16(k + 10, true); n > 0; n--) {
    const metoda = v.getUint16(i + 10, true), maly = v.getUint32(i + 20, true), nazwa = v.getUint16(i + 28, true), poczatek = v.getUint32(i + 42, true);
    const dane = poczatek + 30 + v.getUint16(poczatek + 26, true) + v.getUint16(poczatek + 28, true);
    const tresc = new Uint8Array(bufor, dane, maly);
    wynik.set(new TextDecoder().decode(new Uint8Array(bufor, i + 46, nazwa)).replace(/\\/g, '/'),
      async () => new TextDecoder().decode(metoda ? await przez(tresc, new DecompressionStream('deflate-raw')) : tresc));
    i += 46 + nazwa + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  return wynik;
}

// ───────── Zapis ─────────

const zam = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const xml = t => String(t).replace(/[\0-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').replace(/[&<>"]/g, z => zam[z]);
// Excel czyta zapis _x0041_ jako znak, dlatego taki tekst w komórce trzeba oznaczyć.
const doKomorki = t => xml(String(t).replace(/_x[0-9A-F]{4}_/gi, m => `_x005F${m}`));
const litera = n => (n > 25 ? litera(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);
const numerDnia = d => Math.round(Date.parse(`${d}T00:00:00Z`) / 864e5) + 25569;
const POCZATEK = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const GLOWNA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RELACJE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACZKA = 'http://schemas.openxmlformats.org/package/2006';

// Style komórek w kolejności z pliku styles.xml
const STYL = { tekst: 0, liczba: 0, naglowek: 1, data: 2, zl: 3, link: 4, miesiac: 5, suma: 6, doPrawej: 7 };
const DO_PRAWEJ = new Set(['liczba', 'zl', 'data']); // nagłówek nad liczbami stoi tam, gdzie liczby
const STYLE = `${POCZATEK}<styleSheet xmlns="${GLOWNA}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;zł&quot;;\\-#,##0.00\\ &quot;zł&quot;;&quot;–&quot;"/><numFmt numFmtId="165" formatCode="[$-415]mmmm\\ yyyy"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF1F3BB3"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2E5EA"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8">${[[0, 0, 0], [0, 1, 2], [14, 0, 0], [164, 0, 0], [0, 2, 0], [165, 0, 0, 'left'], [164, 1, 0], [0, 1, 2, 'right']].map(([f, c, t, a]) => `<xf numFmtId="${f}" fontId="${c}" fillId="${t}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${a ? ` applyAlignment="1"><alignment horizontal="${a}"/></xf>` : '/>'}`).join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const adresLinku = u => { try { const a = new URL(u); return /^https?:$/.test(a.protocol) && a.href.length < 2000 ? a.href : null; } catch { return null; } };

function arkusz({ kolumny, wiersze, ukryty }) {
  const linki = [];
  const komorka = (v, typ, gdzie) => {
    if (v === null || v === undefined || v === '') return '';
    if (typ === 'data' || typ === 'miesiac') return `<c r="${gdzie}" s="${STYL[typ]}"><v>${numerDnia(v)}</v></c>`;
    if (typeof v === 'number') return `<c r="${gdzie}" s="${STYL[typ]}"><v>${v}</v></c>`;
    const adres = typ === 'link' && adresLinku(v);
    if (adres) linki.push([gdzie, adres]);
    return `<c r="${gdzie}" t="inlineStr" s="${typ === 'link' && !adres ? 0 : STYL[typ] ?? 0}"><is><t xml:space="preserve">${doKomorki(v)}</t></is></c>`;
  };
  const rzad = (w, nr) => `<row r="${nr}">${kolumny.map((k, i) => komorka(w[i], nr === 1 ? (DO_PRAWEJ.has(k.typ) ? 'doPrawej' : 'naglowek') : w.typ ?? k.typ ?? 'tekst', litera(i) + nr)).join('')}</row>`;
  const tresc = `${POCZATEK}<worksheet xmlns="${GLOWNA}" xmlns:r="${RELACJE}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${kolumny.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k.szer ?? 14}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rzad(kolumny.map(k => k.n), 1)}${wiersze.map((w, i) => rzad(w, i + 2)).join('')}</sheetData>${wiersze.length && !ukryty && wiersze.at(-1).typ !== 'suma' ? `<autoFilter ref="A1:${litera(kolumny.length - 1)}${wiersze.length + 1}"/>` : ''}${linki.length ? `<hyperlinks>${linki.map(([g], i) => `<hyperlink ref="${g}" r:id="rId${i + 1}"/>`).join('')}</hyperlinks>` : ''}</worksheet>`;
  return { tresc, linki: linki.length && `${POCZATEK}<Relationships xmlns="${PACZKA}/relationships">${linki.map(([, a], i) => `<Relationship Id="rId${i + 1}" Type="${RELACJE}/hyperlink" Target="${xml(a)}" TargetMode="External"/>`).join('')}</Relationships>` };
}

/**
 * Arkusze → plik .xlsx (Blob). Arkusz: { nazwa, kolumny: [{ n, szer, typ }], wiersze, ukryty }.
 * Typy: tekst, liczba, zl, data (RRRR-MM-DD), miesiac (RRRR-MM-DD), link. Tekst nigdy nie staje się formułą.
 */
export function zapiszXlsx(arkusze) {
  const gotowe = arkusze.map(arkusz), typ = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${POCZATEK}<Types xmlns="${PACZKA}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${typ}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${typ}.styles+xml"/>${gotowe.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${typ}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${POCZATEK}<Relationships xmlns="${PACZKA}/relationships"><Relationship Id="rId1" Type="${RELACJE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${POCZATEK}<workbook xmlns="${GLOWNA}" xmlns:r="${RELACJE}"><sheets>${arkusze.map((a, i) => `<sheet name="${xml(a.nazwa)}" sheetId="${i + 1}"${a.ukryty ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${POCZATEK}<Relationships xmlns="${PACZKA}/relationships">${gotowe.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RELACJE}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${gotowe.length + 1}" Type="${RELACJE}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLE],
    ...gotowe.flatMap((g, i) => [[`xl/worksheets/sheet${i + 1}.xml`, g.tresc], ...(g.linki ? [[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, g.linki]] : [])]),
  ]);
}

// ───────── Odczyt ─────────

const wszystkie = (e, nazwa) => [...e.getElementsByTagNameNS('*', nazwa)];
const tekstZ = e => wszystkie(e, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('').replace(/_x([0-9A-F]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
const numerKolumny = r => [...r.replace(/\d+/g, '')].reduce((n, z) => n * 26 + z.charCodeAt(0) - 64, 0) - 1;

/** Plik .xlsx, także zapisany ponownie w Excelu albo pobrany z Arkuszy Google → [{ nazwa, wiersze: [[tekst]] }]. */
export async function czytajXlsx(bufor) {
  const pliki = await rozpakuj(bufor);
  const dokument = async nazwa => (pliki.has(nazwa) ? new DOMParser().parseFromString(await pliki.get(nazwa)(), 'application/xml') : null);
  const skoroszyt = await dokument('xl/workbook.xml'), relacje = await dokument('xl/_rels/workbook.xml.rels');
  if (!skoroszyt || !relacje) throw new Error('To nie jest plik Excela (.xlsx).');
  const cele = new Map(wszystkie(relacje, 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const wspolne = await dokument('xl/sharedStrings.xml'), teksty = wspolne ? wszystkie(wspolne, 'si').map(tekstZ) : [];
  const wynik = [];
  for (const s of wszystkie(skoroszyt, 'sheet')) {
    const cel = cele.get([...s.attributes].find(a => a.localName === 'id' && a.prefix)?.value) ?? '';
    const d = await dokument(cel.startsWith('/') ? cel.slice(1) : `xl/${cel}`);
    if (!d) continue;
    wynik.push({ nazwa: s.getAttribute('name'), wiersze: wszystkie(d, 'row').map(w => {
      const komorki = [];
      for (const c of wszystkie(w, 'c')) {
        const v = wszystkie(c, 'v')[0]?.textContent ?? '', t = c.getAttribute('t'), r = c.getAttribute('r');
        komorki[r ? numerKolumny(r) : komorki.length] = t === 's' ? teksty[+v] ?? '' : t === 'inlineStr' ? tekstZ(c) : v;
      }
      return Array.from(komorki, x => x ?? '');
    }) });
  }
  return wynik;
}
