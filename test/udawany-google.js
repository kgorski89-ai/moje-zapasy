// Udawany Google: prawdziwy plik google/Kod.gs działa w przeglądarce na arkuszu trzymanym w pamięci.
export async function udawanyGoogle() {
  const { default: uruchom } = await import('/test/kod-gs.js');
  const wl = new Map(), karty = new Map(), maile = [], g = { siec: true, opoznienie: 0, zapytan: 0, bazy: {}, pytania: [], okna: [], odpowiedz: {}, teraz: null };
  let nr = 0, blokada = false;

  class Zakres {
    constructor(a, w, k, ile, szer) { Object.assign(this, { a, w, k, ile, szer }); if (w + ile - 1 > a.maks) throw new Error('Zakres poza arkuszem'); if (ile < 1 || szer < 1) throw new Error('Pusty zakres'); }
    setValues(d) {
      if (d.length !== this.ile || d.some(x => x.length !== this.szer)) throw new Error(`Zły rozmiar danych ${d.length}x${d[0]?.length}, zakres ${this.ile}x${this.szer}`);
      d.forEach((x, i) => x.forEach((v, j) => {
        if (typeof v === 'string' && v.length > 50000) throw new Error('Komórka ma ponad 50000 znaków');
        const f = this.a.format[this.k + j] ?? '';
        const s = typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v;
        (this.a.dane[this.w + i] ??= [])[this.k + j] = f === '@' && s !== '' ? String(s) : s;
      }));
      return this;
    }
    getValues() { return Array.from({ length: this.ile }, (_, i) => Array.from({ length: this.szer }, (_, j) => this.a.dane[this.w + i]?.[this.k + j] ?? '')); }
    setNumberFormat(f) { for (let j = 0; j < this.szer; j++) this.a.format[this.k + j] = f; return this; }
    setFontWeight() { return this; }
    setNote(t) { this.a.notatka = t; return this; }
    getRichTextValues() { return this.getValues().map((x, i) => x.map((v, j) => (typeof v === 'string' ? { getLinkUrl: () => this.a.ukryte?.[`${this.w + i}/${this.k + j}`] ?? null } : null))); }
  }
  class Karta {
    constructor(nazwa) { Object.assign(this, { nazwa, dane: [], format: [], maks: 5 }); }
    getRange(w, k, ile = 1, szer = 1) { return new Zakres(this, w, k, ile, szer); }
    getLastRow() { let n = 0; this.dane.forEach((x, i) => { if (x.some(v => v !== '' && v !== undefined)) n = i; }); return n; }
    getMaxRows() { return this.maks; }
    insertRowsAfter(_, ile) { this.maks += ile; }
    setFrozenRows() {} hideColumns() {}
    protect() { const p = this.ochrona = { setDescription: t => { p.opis = t; return p; }, setWarningOnly: () => p, setUnprotectedRanges: z => { p.wolne = z; return p; } }; return p; }
    getProtections() { return this.ochrona ? [this.ochrona] : []; }
  }
  const skoroszyt = { getId: () => 'A1', getName: () => 'Zakupy cykliczne', getUrl: () => 'https://docs.google.com/spreadsheets/d/A1', getSheetByName: n => karty.get(n) ?? null, insertSheet: n => { const k = new Karta(n); karty.set(n, k); return k; } };
  const ui = { alert: (a, b) => { g.okna.push(`${a}: ${b}`); return 'YES'; }, prompt: (a, b) => { g.okna.push(`${a}: ${b}`); return { getSelectedButton: () => g.odpowiedz.guzik ?? 'OK', getResponseText: () => g.odpowiedz.tekst ?? '' }; }, ButtonSet: { OK: 1, YES_NO: 2, OK_CANCEL: 3 }, Button: { YES: 'YES', OK: 'OK' } };
  const wyzwalacze = [], nowyWyzwalacz = funkcja => { const t = { funkcja, getHandlerFunction: () => funkcja }, b = new Proxy({}, { get: (_, n) => (...x) => { if (n === 'create') { wyzwalacze.push(t); return t; } t[n] = x[0] ?? true; return b; } }); return b; };
  const uslugi = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => wl.get(k) ?? null, setProperty: (k, v) => wl.set(k, String(v)), setProperties: o => Object.entries(o).forEach(([k, v]) => wl.set(k, String(v))) }) },
    SpreadsheetApp: { getUi: () => ui, getActiveSpreadsheet: () => skoroszyt, openById: () => skoroszyt, flush() {}, ProtectionType: { SHEET: 'SHEET' } },
    LockService: { getScriptLock: () => ({ waitLock() { if (blokada) throw new Error('Blokada'); blokada = true; }, releaseLock() { blokada = false; } }) },
    Utilities: { getUuid: () => `uuid-${++nr}`, formatDate: (d, tz, wzor) => { const c = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'medium' }).formatToParts(wzor === 'yyyy-MM-dd' && g.teraz || d).map(x => [x.type, x.value])); return `${c.year}-${c.month}-${c.day}${wzor === 'yyyy-MM-dd' ? '' : ` ${c.hour}:${c.minute}:${c.second}`}`; }, base64EncodeWebSafe: t => btoa(t).replace(/\+/g, '-').replace(/\//g, '_') },
    MailApp: { sendEmail: m => maile.push(m) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'ja@example.com' }) },
    ScriptApp: { getService: () => ({ getUrl: () => `${location.origin}/exec` }), getProjectTriggers: () => [...wyzwalacze], deleteTrigger: t => wyzwalacze.splice(wyzwalacze.indexOf(t), 1), newTrigger: nowyWyzwalacz },
    HtmlService: { createHtmlOutput: t => t }, ContentService: { createTextOutput: t => ({ setMimeType: () => t }), MimeType: { JSON: 'json' } },
  };
  const f = uruchom(uslugi);

  // Zapytania aplikacji do /exec trafiają do skryptu, reszta idzie normalnie.
  const prawdziwy = globalThis.__prawdziwyFetch ??= fetch.bind(globalThis);
  globalThis.fetch = async (u, o) => {
    if (String(u).includes('openfoodfacts.org')) { // otwarte bazy: g.bazy = { kod: produkt }
      const kod = String(u).match(/product\/(\d+)\.json/)[1];
      g.pytania.push(kod);
      if (g.bazySiec === false) throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(g.bazy[kod] ? { product: g.bazy[kod] } : { status: 'failure' }), { status: g.bazy[kod] ? 200 : 404 });
    }
    if (g.leki !== undefined && String(u).startsWith('leki/')) { // lista leków: g.leki = tekst każdego pliku, null = lista się nie wczytuje
      if (g.leki === null) throw new TypeError('Failed to fetch');
      return new Response(g.leki, { status: 200 });
    }
    if (!String(u).endsWith('/exec')) return prawdziwy(u, o);
    g.zapytan++;
    if (g.opoznienie) await new Promise(r => setTimeout(r, g.opoznienie));
    if (!g.siec) throw new TypeError('Failed to fetch');
    let odp = f.doPost({ postData: { contents: o.body } });
    if (g.staryskrypt) odp = JSON.stringify({ ...JSON.parse(odp), wersja: '0.1', mail: undefined });
    if (g.zgubOdpowiedz) { g.zgubOdpowiedz = false; throw new TypeError('Failed to fetch'); }
    return new Response(odp, { status: 200 });
  };
  return Object.assign(g, f, { karty, maile, wl, wyzwalacze, wiersze: n => karty.get(n).dane.filter((x, i) => i > 1).map(x => x.slice(1)) });
}
