// Wygląd ekranów. Nic tu nie zmienia danych.
import { S, dzis, produkty, produkt, kategorie, kategoria, zdarzenia, parametry, prognoza, ostatniaCena, sklepy, sklepZLinku, sklepProduktu } from './dane.js';
import { stan as sync, doWyslania, wstrzymaneZdjecia, umieMail, umieRazem } from './synchronizacja.js';
import { html, ik } from './html.js';
import { adresCeneo, adresGoogle, JEDNOSTKI, LEKI_Z_DNIA, OKRESY, okresSlownie, WERSJA } from './config.js';
import { adresZdjecia } from './zdjecia.js';
import { ustawienia as skaner, ostatniRaport } from './skaner.js';
import { NAGLOWEK, PRZYKLAD, ulozImport } from './historia.js';
import { wydatki } from './wydatki.js';

const P = globalThis.Prognoza;

// ───────── Teksty ─────────

const naDate = d => new Date(`${d}T12:00:00Z`);
const f = (opcje) => { const x = new Intl.DateTimeFormat('pl-PL', { timeZone: 'UTC', ...opcje }); return d => x.format(naDate(d)); };
const dzienMiesiac = f({ day: 'numeric', month: 'long' }), zRokiem = f({ day: 'numeric', month: 'long', year: 'numeric' });
const krotka = f({ day: 'numeric', month: '2-digit' }), krotkaZRokiem = f({ day: 'numeric', month: '2-digit', year: 'numeric' });
const miesiacRok = f({ month: 'long', year: 'numeric' }), nazwaMiesiaca = f({ month: 'long' }), skrotMiesiaca = f({ month: 'short' });
const blisko = d => Math.abs(P.roznica(dzis(), d)) < 300;
export const data = d => (blisko(d) ? dzienMiesiac(d) : zRokiem(d));
const dataKrotko = d => (blisko(d) ? krotka(d) : krotkaZRokiem(d));
export const dzienSlownie = d => ({ 0: 'dziś', '-1': 'wczoraj', 1: 'jutro' })[P.roznica(dzis(), d)] ?? data(d);
export const zl = n => new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
const liczba = n => new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 3, useGrouping: false }).format(n);
const dniOdm = n => (Math.abs(n) === 1 ? 'dzień' : 'dni');
const odm = (n, jeden, kilka, wiele) => (n === 1 ? jeden : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? kilka : wiele);
export const bezpiecznyLink = u => (/^https?:\/\//i.test(u ?? '') ? u : null);

/** Jedno zdanie: co się z produktem dzieje. */
export function opisStanu(w) {
  const zapas = w.zapas && w.otwarteOd ? (w.naZapas ? ` · w zapasie: ${w.zapas}` : ' · następne już kupione') : '';
  if (w.skonczone) return `Skończyło się ${dzienSlownie(w.koniec)}`;
  if (!w.otwarteOd && w.zapas) return `${w.zapas} ${odm(w.zapas, 'nieotwarte', 'nieotwarte', 'nieotwartych')}${w.koniec ? `, od dziś do ${data(w.koniec)}` : ''}`;
  if (!w.otwarteOd) return 'Kliknij „Kupione”, gdy kupisz';
  if (!w.koniec) return `Otwarte ${dzienSlownie(w.otwarteOd)}, nie wiem jeszcze, na ile starczy${zapas}`;
  if (w.dni < 0) return `Miało się skończyć ${dzienSlownie(w.koniec)}`;
  return `Do ${w.dni < 2 ? { 0: 'dziś', 1: 'jutra' }[w.dni] : data(w.koniec)}${zapas}`;
}

function licznik(w) {
  const [a, b] = w.dni === null ? ['?', 'dni'] : w.dni > 999 ? ['999+', 'dni'] : w.dni > 0 ? [w.dni, dniOdm(w.dni)] : w.dni === 0 && !w.skonczone ? ['0', 'dni'] : ['0', 'brak'];
  return html`<span class="licznik"><b>${a}</b><small>${b}</small></span>`;
}

/** Poziom zapasu: ile zostało w otwartym opakowaniu, dalej pełne opakowania z zapasu. */
function poziom(w) {
  if (w.koniec === null) return '';
  const nastepne = Math.min(w.zapas, 5);
  return html`<span class="poziom" aria-hidden="true">${w.otwarteOd || w.skonczone ? html`<i><em style="width:${Math.round((w.zostalo ?? 0) * 100)}%"></em></i>` : ''}${Array.from({ length: nastepne }, () => html`<i><em style="width:100%"></em></i>`)}</span>`;
}

// ───────── Ekran główny ─────────

export function linki(p) {
  const c = ostatniaCena(p.id), link = bezpiecznyLink(p.link);
  if (!link && !p.ean && !c) return '';
  return html`
    ${link && html`<a class="pigulka" href="${link}" target="_blank" rel="noopener noreferrer">${ik('koszyk')}Zamów</a>`}
    ${p.ean && html`<a class="pigulka" href="${adresCeneo(p.nazwa)}" target="_blank" rel="noopener noreferrer">${ik('metka')}Porównaj ceny</a>`}
    ${c && html`<small class="cena">ostatnio ${zl(c.cena)} (${dataKrotko(c.data)})</small>`}`;
}

export const kupione = p => html`<span class="kupione"><button class="glowny" data-a="kupione" data-id="${p.id}" aria-label="Kupione: ${p.nazwa}">${ik('ptaszek')}Kupione</button><button class="rozwin" data-a="kupione-wiecej" data-id="${p.id}" aria-label="Kupione, z ceną i datą: ${p.nazwa}">${ik('wdol')}</button></span>`;

const miniatura = p => { const z = adresZdjecia(p.id); return z && html`<img class="miniatura" src="${z}" alt="" loading="lazy" decoding="async">`; };

const karta = ({ p, w }) => html`<li class="karta s-${w.status}">
  <a class="karta-link" href="#/produkt/${p.id}">${licznik(w)}<span class="opis"><strong>${p.nazwa}</strong><small>${opisStanu(w)}</small>${poziom(w)}</span>${miniatura(p)}</a>
  <div class="karta-dol">${linki(p)}${kupione(p)}</div>
</li>`;

const prosba = ({ p, w }) => html`<li class="prosba">
  <h2>${p.nazwa}: otworzyłeś nowe opakowanie?</h2>
  <p>Poprzednie miało się skończyć ${dzienSlownie(w.prosba.data)}, więc od tego dnia liczę następne.</p>
  <div class="akcje">
    <button class="guzik" data-a="potwierdz" data-id="${p.id}" data-d="${w.prosba.data}">Tak, ${dzienSlownie(w.prosba.data)}</button>
    <button class="guzik cichy" data-a="potwierdz-data" data-id="${p.id}">Inna data</button>
    <button class="guzik cichy" data-a="trwa" data-id="${p.id}">Jeszcze nie</button>
  </div>
</li>`;

export function stanWysylki() {
  const n = doWyslania().length;
  if (!S.set.url) return produkty().length ? html`<a class="pasek-stanu uwaga" href="#/ustawienia">Dane są tylko w tym telefonie. Połącz z Arkuszem</a>` : '';
  if (sync.klucz) return html`<a class="pasek-stanu uwaga" href="#/ustawienia">Klucz dostępu się zmienił. Połącz telefon ponownie</a>`;
  if (sync.blad && n) return html`<p class="pasek-stanu">${sync.blad} ${n} ${odm(n, 'zmiana czeka', 'zmiany czekają', 'zmian czeka')} na wysłanie.</p>`;
  return '';
}

/** Pod „Kup teraz”: co jeszcze zamówić w tych samych sklepach. Podział jest ten sam co w mailu, ustala go Prognoza.razem(). */
function zamowRazem(wszystkie) {
  const teraz = x => x.w.status === 'kup';
  if (!wszystkie.some(teraz)) return '';
  const sklepyRazem = P.razem(wszystkie.map(x => ({ ...x, sklep: sklepProduktu(x.p) }))).filter(s => s.lista.some(teraz));
  const nazwy = l => l.map(x => x.p.nazwa).join(', ');
  const wiersz = ({ p, w }) => html`<li><a href="#/produkt/${p.id}"><b>${p.nazwa}</b><small>${opisStanu(w)}${w.dni > 1 && ` · ${w.dni} dni`}</small></a>
    ${bezpiecznyLink(p.link) && html`<a class="pigulka" href="${p.link}" target="_blank" rel="noopener noreferrer" aria-label="Zamów: ${p.nazwa}">${ik('koszyk')}Zamów</a>`}</li>`;
  const sklep = s => {
    const dorzuc = [...s.lista.filter(x => !teraz(x)), ...s.dorzuc];
    return html`<li class="razem-sklep"><h3>${s.sklep}</h3><p>Do kupienia teraz: ${nazwy(s.lista.filter(teraz))}</p>
      ${dorzuc.length ? html`<p>Możesz dorzucić, bo skończy się w ciągu 6 tygodni:</p><ul>${dorzuc.map(wiersz)}</ul>` : ''}
      ${s.sprawdz.length ? html`<p>Bez prognozy, sprawdź, ile zostało: ${nazwy(s.sprawdz)}</p>` : ''}</li>`;
  };
  return sklepyRazem.length ? html`<section class="razem"><h2 class="grupa">Zamów razem</h2><ul class="karty">${sklepyRazem.map(sklep)}</ul></section>` : '';
}

export function widokGlowny() {
  const wszystkie = produkty().map(p => ({ p, w: prognoza(p) }))
    .sort((a, b) => (a.w.dni ?? 1e9) - (b.w.dni ?? 1e9) || a.p.nazwa.localeCompare(b.p.nazwa, 'pl'));
  const grupa = (tytul, s) => {
    const l = wszystkie.filter(x => x.w.status === s);
    return l.length ? html`<section class="g-${s}"><h2 class="grupa">${tytul}<span>${l.length}</span></h2><ul class="karty">${l.map(karta)}</ul></section>` : '';
  };
  const prosby = wszystkie.filter(x => x.w.prosba);
  return html`<header class="gora"><h1>Kończy się</h1></header>
    <div id="wysylka">${stanWysylki()}</div>
    ${prosby.length ? html`<ul class="karty">${prosby.map(prosba)}</ul>` : ''}
    ${wszystkie.length ? [grupa('Kup teraz', 'kup'), zamowRazem(wszystkie), grupa('Wkrótce', 'wkrotce'), grupa('Na później', 'ok'), grupa('Bez prognozy', 'nieznany')]
      : html`<div class="pusto"><p>Dodaj pierwszy produkt, na przykład karmę albo kreatynę. Aplikacja policzy, kiedy się skończy, i przypomni o zakupie.</p><a class="guzik" href="#/nowy">Dodaj produkt</a>${!S.set.url ? html`<p><a href="#/ustawienia">Mam już dane w Arkuszu</a></p>` : ''}<p><a href="#/import">Wkleję historię zakupów z maili</a></p></div>`}`;
}

// ───────── Karta produktu ─────────

const gora = (tytul, wroc, reszta = '') => html`<header class="gora"><a class="okragly" href="${wroc}" aria-label="Wróć" data-a="wstecz">${ik('wstecz')}</a><h1>${tytul}</h1>${reszta}</header>`;

function opisZdarzenia(z) {
  const ile = z.ile > 1 ? `, ${z.ile} ${odm(z.ile, 'opakowanie', 'opakowania', 'opakowań')}` : '';
  switch (z.rodzaj) {
    case 'zakup': return [`Kupione${ile}`, [z.cena > 0 && (z.ile > 1 ? `${zl(z.cena * z.ile)} (po ${zl(z.cena)})` : zl(z.cena)), z.sklep, z.stareKoniec && 'stare się skończyło', z.hist && 'z historii'].filter(Boolean).join(' · ')];
    case 'otwarte': return ['Otwarte', ''];
    case 'koniec': return ['Skończyło się', ''];
    case 'trwa': return ['Jeszcze nie otwarte', 'poprzednie nadal starcza'];
    case 'stan': return ['Poprawiony zapas', `w zapasie: ${z.zapas}`];
    case 'cykl': return ['Z historii', `${data(z.od)} – ${data(z.data)}`];
    default: return [z.rodzaj, ''];
  }
}

export function widokProduktu(id) {
  const p = produkt(id);
  if (!p) return html`${gora('Nie ma takiego produktu', '#/')}`;
  const w = prognoza(p), par = parametry(p), z = zdarzenia(id), foto = adresZdjecia(id);
  const wiersz = (n, t) => (t ? html`<div><dt>${n}</dt><dd>${t}</dd></div>` : '');
  return html`${gora(p.nazwa, '#/', html`<a class="okragly" href="#/edytuj/${id}" aria-label="Edytuj produkt">${ik('olowek')}</a>`)}
    <div class="karta duza s-${w.status}"><div class="karta-link">${licznik(w)}<span class="opis"><strong>${opisStanu(w)}</strong>${w.przypomnijOd && w.status !== 'kup' ? html`<small>Przypomnę od ${data(w.przypomnijOd)}</small>` : ''}${poziom(w)}</span></div>
      <div class="karta-dol">${linki(p)}${kupione(p)}</div></div>
    ${foto && html`<img class="zdjecie" src="${foto}" alt="Zdjęcie: ${p.nazwa}">`}
    ${w.prosba ? html`<ul class="karty">${prosba({ p, w })}</ul>` : html`<div class="akcje">
      ${w.otwarteOd && html`<button class="guzik cichy" data-a="koniec" data-id="${id}">Skończyło się</button>`}
      ${w.naZapas && html`<button class="guzik cichy" data-a="otwarte" data-id="${id}">Otwarte</button><button class="guzik cichy" data-a="stan" data-id="${id}">Popraw zapas</button>`}
    </div>`}
    <dl class="dane">
      ${wiersz('Starcza na', w.naIle && `ok. ${w.naIle} ${dniOdm(w.naIle)}, ${P.opisZrodla(w)}`)}
      ${wiersz('Dawka', par.tryb === 'dawka' && `${liczba(par.dawka)} ${par.jednostkaDawki} ${okresSlownie(par.okres)}`)}
      ${wiersz('Opakowanie', par.wielkosc && `${liczba(par.wielkosc)} ${par.jednostka}`)}
      ${wiersz('Przypomnienie', `${p.przypomnij} ${dniOdm(p.przypomnij)} przed końcem`)}
      ${wiersz('Kategoria', kategoria(p.kategoria).nazwa)}
      ${wiersz('Sklep', sklepProduktu(p))}
      ${wiersz('Kod kreskowy', p.ean)}
      ${wiersz('Notatka', p.notatka)}
    </dl>
    ${w.otwarteOd && !w.naZapas && w.cykli < 2 ? html`<p class="cicho">Klikaj „Skończyło się” w dniu, gdy opakowanie się kończy. Po dwóch takich cyklach prognoza opiera się na Twoim zużyciu.</p>` : ''}
    <div class="naglowek"><h2>Historia</h2><button class="pigulka" data-a="historia" data-id="${id}">Dodaj historię</button></div>
    ${z.length ? html`<ul class="wpisy">${z.map(x => { const [a, b] = opisZdarzenia(x); return html`<li><button data-a="wpis" data-id="${x.id}"><time>${dataKrotko(x.data)}</time><span><b>${a}</b>${b && html`<small>${b}</small>`}</span>${ik('olowek')}</button></li>`; })}</ul>` : html`<p class="cicho">Nic tu jeszcze nie ma.</p>`}
    ${w.cykle.length ? html`<h2>Zakończone cykle</h2><ul class="wpisy proste">${w.cykle.slice().reverse().map(c => html`<li><span><b>${P.roznica(c.od, c.do)} ${dniOdm(P.roznica(c.od, c.do))}</b><small>${data(c.od)} – ${data(c.do)}${c.pewny ? '' : ', data końca z prognozy'}</small></span></li>`)}</ul>` : ''}`;
}

// ───────── Formularz produktu ─────────

const opcje = (lista, wybrana) => lista.map(x => html`<option value="${x.id ?? x}"${{ __html: (x.id ?? x) === wybrana ? ' selected' : '' }}>${x.nazwa ?? x}</option>`);
const zaznacz = b => ({ __html: b ? ' checked' : '' });
export const poleZdjecia = adres => html`${adres ? html`<img src="${adres}" alt="Zdjęcie produktu">` : html`<span class="bez-zdjecia">${ik('aparat')}</span>`}
  <div><b>Zdjęcie</b><div class="zdjecie-akcje"><button type="button" class="pigulka" data-a="zrob-zdjecie">${adres ? 'Zrób nowe' : 'Zrób zdjęcie'}</button><button type="button" class="pigulka" data-a="z-galerii">Z galerii</button>${adres && html`<button type="button" class="pigulka" data-a="usun-zdjecie">Usuń</button>`}</div></div>`;

const w0 = v => (v == null ? '' : liczba(v));
const krokowe = (nazwa, wartosc, min) => html`<div class="licz"><button type="button" data-krok="-1" aria-label="Mniej">−</button><input name="${nazwa}" inputmode="numeric" autocomplete="off" value="${wartosc}" data-min="${min}" aria-label="Ile opakowań"><button type="button" data-krok="1" aria-label="Więcej">+</button></div>`;

export function widokFormularza(id) {
  const p = id ? produkt(id) : null;
  if (id && !p) return widokProduktu(id);
  const par = p ? parametry(p) : { tryb: 'czas', jednostka: 'g', jednostkaDawki: 'g', szacunekJedn: 'dni' };
  const tryb = p && par.tryb === 'czas' && !par.szacunek ? 'niewiem' : par.tryb;
  return html`${gora(p ? 'Edytuj produkt' : 'Nowy produkt', p ? `#/produkt/${id}` : '#/')}
  <form id="formularz" data-id="${id ?? ''}" data-sklep-z-linku="${p ? sklepZLinku(p.link) : ''}" novalidate>
    <div class="dwa kod"><label class="pole">Kod kreskowy (opcjonalnie)<input name="ean" inputmode="numeric" value="${p?.ean}" maxlength="13" autocomplete="off"></label>
      <button type="button" class="guzik${p ? ' cichy' : ''}" data-a="skanuj">${ik('kod')}Skanuj</button></div>
    <p class="blad" id="blad-ean" role="alert"></p>
    <p class="podpowiedz info-kodu" id="info-ean" role="status"></p>
    <label class="pole">Nazwa<input name="nazwa" value="${p?.nazwa}" maxlength="120" autocomplete="off" enterkeyhint="next" required></label>
    <label class="pole">Kategoria<select name="kategoria">${opcje(kategorie(), p?.kategoria ?? 'inne')}</select></label>
    <div class="pole-zdjecia" id="pole-zdjecia">${poleZdjecia(p && adresZdjecia(id))}</div>
    <input type="file" id="plik-zdjecia" accept="image/*" hidden>

    <fieldset><legend>Na ile starcza</legend>
      <div class="wybor trzy">${[['czas', 'Znam czas'], ['dawka', 'Znam dawkę'], ['niewiem', 'Nie wiem']].map(([v, n]) => html`<label><input type="radio" name="tryb" value="${v}"${zaznacz(tryb === v)}><span>${n}</span></label>`)}</div>
      <p class="podpowiedz tylko-niewiem">Policzę to sam. Gdy opakowanie się skończy, kliknij „Skończyło się”, a gdy kupisz następne – „Kupione”. Prognoza pojawi się po pierwszym zużytym opakowaniu.</p>
      <div class="dwa tylko-czas"><label class="pole">Zwykle starcza na<input name="szacunek" inputmode="decimal" autocomplete="off" value="${w0(par.szacunekIle)}"></label>
        <label class="pole">&nbsp;<select name="szacunekJedn" aria-label="Dni czy tygodnie">${opcje([{ id: 'dni', nazwa: 'dni' }, { id: 'tyg', nazwa: 'tygodni' }], par.szacunekJedn)}</select></label></div>
      <div class="dwa"><label class="pole">Wielkość opakowania<input name="wielkosc" inputmode="decimal" autocomplete="off" value="${w0(par.wielkosc)}"></label>
        <label class="pole">&nbsp;<select name="jednostka" aria-label="Jednostka opakowania">${opcje(JEDNOSTKI, par.jednostka)}</select></label></div>
      <div class="dwa tylko-dawka"><label class="pole">Zużycie<input name="dawka" inputmode="decimal" autocomplete="off" value="${w0(par.dawka)}"></label>
        <label class="pole">&nbsp;<select name="jednostkaDawki" aria-label="Jednostka dawki">${opcje(JEDNOSTKI, par.jednostkaDawki)}</select></label></div>
      <div class="wybor trzy tylko-dawka" role="radiogroup" aria-label="Zużycie na jaki czas">${OKRESY.map(o => html`<label><input type="radio" name="okres" value="${o.id}"${zaznacz((par.okres ?? 'dzien') === o.id)}><span>${o.nazwa}</span></label>`)}</div>
      <p class="podpowiedz wynik" id="wynik-dawki"></p>
      ${p && html`<label class="pole ukryte" id="dawka-od">Nowa dawka od dnia<input type="date" name="dawkaOd" value="${dzis()}" min="${par.od}" max="${dzis()}"></label>
      <div class="ukryte" id="wielkosc-dotyczy"><p class="podpowiedz">Nowa wielkość dotyczy:</p><div class="wybor">
        <label><input type="radio" name="dotyczy" value="obecnego" checked><span>obecnego też</span></label>
        <label><input type="radio" name="dotyczy" value="nastepnych"><span>następnych</span></label></div></div>`}
      <label class="przelacznik" id="tylko-szacunek"><span>Zawsze używaj mojego szacunku<small>Prognoza nie uczy się z historii</small></span><input type="checkbox" role="switch" name="tylkoSzacunek"${zaznacz(par.tylkoSzacunek)}></label>
    </fieldset>

    <fieldset><legend>Zakupy</legend>
      <label class="przelacznik"><span>Kupuję na zapas<small>Zużycie liczy się od otwarcia, nie od zakupu</small></span><input type="checkbox" role="switch" name="naZapas"${zaznacz(par.naZapas)}></label>
      <label class="pole">Przypomnij, ile dni przed końcem<input name="przypomnij" inputmode="numeric" autocomplete="off" value="${p?.przypomnij ?? 7}"></label>
      <label class="pole">Link do produktu w sklepie<input name="link" type="url" inputmode="url" value="${p?.link}" placeholder="https://" autocomplete="off"></label>
      ${poleSklepu(p ? sklepProduktu(p) : '')}
    </fieldset>

    ${!p ? html`<fieldset><legend>Co masz teraz</legend>
      <div class="pole">Ile opakowań kupiłeś ostatnio${krokowe('ile', 0, 0)}</div>
      <div class="dwa rowne tylko-zakup"><label class="pole">Cena za opakowanie<input name="cena" placeholder="zł" inputmode="decimal" autocomplete="off"></label>
        <label class="pole">Data zakupu<input type="date" name="kupione" value="${dzis()}" max="${dzis()}"></label></div>
      <label class="pole">Od kiedy używasz obecnego opakowania<input type="date" name="otwarteOd" max="${dzis()}"></label>
      <p class="podpowiedz" id="info-otwarcia"></p>
      <p class="podpowiedz wynik" id="wynik-startu" role="status"></p>
      <button type="button" class="guzik cichy" data-a="historia-nowego">Dodaj historię</button>
      <p class="podpowiedz" id="info-historii" role="status">Masz daty wcześniejszych zakupów? Prognoza od razu będzie dokładniejsza.</p>
    </fieldset>` : ''}

    <label class="pole">Notatka<textarea name="notatka" rows="3" maxlength="1000">${p?.notatka}</textarea></label>
    <p class="blad" id="blad-formularza" role="alert"></p>
    <button class="guzik szeroki">${p ? 'Zapisz zmiany' : 'Dodaj produkt'}</button>
    ${p && html`<button type="button" class="tekstowy grozny" data-a="usun-produkt" data-id="${id}">Usuń produkt</button>`}
  </form>`;
}

/** Pod kodem kreskowym, gdy nazwy nie ma skąd wziąć. */
export const brakNazwy = (kod, powod) => html`${powod} Wpisz nazwę ręcznie. Podpowie ją Google:
  <a class="pigulka" href="${adresGoogle(kod)}" target="_blank" rel="noopener noreferrer">${ik('lupa')}Szukaj w Google</a>`;

/** Sklep wpisuje się albo wybiera z tych, których już użyto. Drugie dotknięcie wybranego czyści pole. */
function poleSklepu(wartosc) {
  const uzyte = sklepy();
  return html`<div class="pole-sklepu"><label class="pole">Sklep<input name="sklep" value="${wartosc}" maxlength="80" autocomplete="off"></label>
    <p class="podpowiedz" data-info-sklep role="status"></p>
    ${uzyte.length ? html`<div class="uzyte-sklepy" role="group" aria-label="Użyte wcześniej sklepy">${uzyte.map(n => html`<button type="button" class="pigulka" data-sklep="${n}" aria-pressed="${String(n === wartosc)}">${n}</button>`)}</div>` : ''}</div>`;
}

// ───────── Okna ─────────

const oknoGora = t => html`<div class="okno-gora"><h2>${t}</h2><button class="okragly" value="" formnovalidate aria-label="Zamknij">${ik('krzyzyk')}</button></div>`;

/** Szczegóły zakupu: nowego albo już zapisanego (z). */
export function oknoZakupu(p, z) {
  const w = prognoza(p), staryTrwa = !w.naZapas && (z ? !z.hist : w.otwarteOd && w.koniec !== null && w.dni > 0);
  return html`<form method="dialog" novalidate>${oknoGora(z ? 'Popraw zakup' : `Kupione: ${p.nazwa}`)}
    <div class="pole">Ile opakowań${krokowe('ile', z?.ile ?? 1, 1)}</div>
    <div class="dwa rowne"><label class="pole">Cena za opakowanie<input name="cena" placeholder="zł" inputmode="decimal" autocomplete="off" value="${w0(z?.cena)}"></label>
    <label class="pole">Data<input type="date" name="data" value="${z?.data ?? dzis()}" max="${dzis()}" required></label></div>
    ${poleSklepu(z ? z.sklep : sklepProduktu(p))}
    ${staryTrwa ? html`<label class="przelacznik"><span>Stare już się skończyło<small>Bez tego nowe liczę od końca starego</small></span><input type="checkbox" role="switch" name="stareKoniec"${zaznacz(z?.stareKoniec)}></label>` : ''}
    ${!z && w.naZapas && !w.otwarteOd ? html`<label class="przelacznik"><span>Otwieram od razu</span><input type="checkbox" role="switch" name="otwieram"></label>` : ''}
    <button class="guzik szeroki" value="tak">${z ? 'Zapisz' : 'Zapisz zakup'}</button>
    ${z ? html`<button class="tekstowy grozny" value="usun" formnovalidate>Usuń ten wpis</button>` : ''}
  </form>`;
}

export const oknoDaty = (tytul, { opis = '', data: d = dzis(), min = '', guzik = 'Zapisz', usun = false, max = dzis() } = {}) => html`<form method="dialog" novalidate>${oknoGora(tytul)}
  ${opis && html`<p>${opis}</p>`}
  <label class="pole">Data<input type="date" name="data" value="${d}" min="${min}" max="${max}" required></label>
  <button class="guzik szeroki" value="tak">${guzik}</button>
  ${usun ? html`<button class="tekstowy grozny" value="usun" formnovalidate>Usuń ten wpis</button>` : ''}</form>`;

export const oknoZapasu = (p, ile, usun) => html`<form method="dialog" novalidate>${oknoGora('Popraw zapas')}
  <div class="pole">Ile nieotwartych opakowań masz teraz${krokowe('zapas', ile, 0)}</div>
  <button class="guzik szeroki" value="tak">Zapisz</button>
  ${usun ? html`<button class="tekstowy grozny" value="usun" formnovalidate>Usuń ten wpis</button>` : ''}</form>`;

export const wierszHistorii = (w = {}) => html`<div class="para-dat"><input type="date" name="od" value="${w.od}" max="${dzis()}" aria-label="Data zakupu albo otwarcia"><span class="tylko-pary">–</span><input type="date" class="tylko-pary" name="do" value="${w.do}" max="${dzis()}" aria-label="Data końca"><button type="button" class="okragly" data-usun-date aria-label="Usuń ten wiersz">${ik('krzyzyk')}</button></div>`;

/** Wcześniejsze zakupy albo zakończone opakowania wpisywane ręcznie. */
export const oknoHistorii = ({ tryb = 'zakupy', wiersze = [{}, {}, {}] } = {}, zImportem) => html`<form method="dialog" novalidate id="historia" data-tryb="${tryb}">${oknoGora('Dodaj historię')}
  <div class="wybor">
    <label><input type="radio" name="tryb" value="zakupy"${zaznacz(tryb === 'zakupy')}><span>Daty zakupów</span></label>
    <label><input type="radio" name="tryb" value="pary"${zaznacz(tryb === 'pary')}><span>Od – do</span></label>
  </div>
  <p class="tylko-zakupy">Wpisz daty kolejnych zakupów, razem z ostatnim. Odstępy między nimi pokażą, na ile starcza opakowanie.</p>
  <p class="tylko-pary">Wpisz, kiedy opakowanie było otwarte i kiedy się skończyło. Przy tym, którego używasz teraz, drugą datę zostaw pustą.</p>
  <div id="daty">${wiersze.map(wierszHistorii)}</div>
  <button type="button" class="guzik cichy" data-dodaj-date>Dodaj kolejną</button>
  <p class="blad" role="alert"></p>
  <button class="guzik szeroki" value="tak">Zapisz</button>
  ${zImportem ? html`<button class="tekstowy" value="import" formnovalidate>Wklej z maili lub historii zamówień</button>` : ''}</form>`;

export const oknoKopiowania = tekst => html`<form method="dialog">${oknoGora('Skopiuj ręcznie')}
  <p>Telefon nie pozwolił skopiować. Przytrzymaj tekst, wybierz „Zaznacz wszystko”, a potem „Kopiuj”.</p>
  <label class="pole">Tekst<textarea rows="8" readonly>${tekst}</textarea></label></form>`;

export const oknoPytania = (tytul, tekst, tak) => html`<form method="dialog">${oknoGora(tytul)}<p>${tekst}</p>
  <div class="akcje"><button class="guzik" value="tak">${tak}</button><button class="guzik cichy" value="">Anuluj</button></div></form>`;

// ───────── Import historii ─────────

export function widokImportu(imp) {
  return html`${gora('Import historii', '#/ustawienia')}<div id="import">${imp.grupy ? podgladImportu(imp) : html`
    <p>Claude zamieni maile z zamówień albo historię ze sklepu na listę, którą ta aplikacja rozumie.</p>
    <ol class="kroki">
      <li><p>Skopiuj prompt i wklej go w rozmowie z Claude'em.</p><button class="guzik" data-a="kopiuj-prompt">Skopiuj prompt dla Claude'a</button></li>
      <li><p>Pod promptem wklej maile albo historię zamówień i wyślij.</p></li>
      <li><label class="pole">Skopiuj odpowiedź i wklej ją tutaj<textarea id="tekst-importu" rows="7" autocapitalize="off" autocomplete="off" spellcheck="false">${imp.tekst}</textarea></label></li>
    </ol>
    <p class="blad" id="blad-importu" role="alert"></p>
    <button class="guzik szeroki" data-a="podglad-importu">Pokaż podgląd</button>
    <p class="cicho">Prompt zawiera nazwy Twoich produktów, żeby zakupy od razu do nich pasowały.</p>
    <details><summary>Jak wygląda ten format</summary><pre>${PRZYKLAD}</pre><p class="cicho">Jedna linia to jeden zakup. Wymagane są tylko data i produkt. Kolejne pola: ${NAGLOWEK.split(';').slice(2).join(', ')}. Cena jest za jedno opakowanie.</p></details>`}</div>`;
}

const ileZakupow = n => `${n} ${odm(n, 'zakup', 'zakupy', 'zakupów')}`;

/** Wszystko, co zostanie zapisane, do sprawdzenia i poprawienia. */
export function podgladImportu(imp) {
  const { cele, nowe, zakupy } = ulozImport(imp), listaProduktow = produkty().toSorted((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
  const grupa = (g, i) => {
    const cel = cele.find(c => c.grupy.includes(i)), pierwsza = cel?.grupy[0] === i, w = cel?.prognoza;
    const inne = imp.grupy.map((x, j) => ({ id: `g:${j}`, nazwa: `Razem z: ${x.nazwa}`, cel: x.cel, j })).filter(x => x.j !== i && x.cel === 'nowy');
    // Do tej grupy dołączono już inne, więc sama nie może dołączyć dalej.
    const zbiera = imp.grupy.some(x => x.cel === `g:${i}`);
    return html`<fieldset><legend>${g.nazwa}</legend>
      <label class="pole">Dopisz do<select data-cel="${i}">${opcje([{ id: 'nowy', nazwa: 'Nowy produkt' }, ...listaProduktow.map(p => ({ id: `p:${p.id}`, nazwa: p.nazwa })), ...(zbiera ? [] : inne), { id: 'pomin', nazwa: 'Nie importuj' }], g.cel)}</select></label>
      ${g.doSprawdzenia ? html`<p class="podpowiedz uwaga">Dopasowane po podobnej nazwie. Sprawdź, czy to ten produkt.</p>` : ''}
      ${g.cel === 'nowy' ? html`<label class="pole">Nazwa<input data-nazwa-grupy="${i}" value="${g.nazwa}" maxlength="120" autocomplete="off"></label>
        <label class="pole">Kategoria<select data-kategoria-grupy="${i}">${opcje(kategorie(), g.kategoria)}</select></label>` : ''}
      ${g.cel === 'pomin' ? '' : html`<ul class="do-importu">${g.wiersze.map((x, j) => html`<li><label><input type="checkbox" data-zakup="${i}:${j}"${zaznacz(x.wejdzie)}>
        <span><b>${zRokiem(x.data)}</b><small>${[x.ile > 1 && `${x.ile} szt.`, x.cena && `${x.ile > 1 ? 'po ' : ''}${zl(x.cena)}`, x.sklep].filter(Boolean).join(' · ')}</small></span>${x.powod && html`<em>${x.powod}</em>`}</label></li>`)}</ul>
      ${pierwsza && w ? html`<p class="wynik">${w.zrodlo === 'historia' ? `Starcza na ok. ${w.naIle} ${dniOdm(w.naIle)}, ${P.opisZrodla(w)}.` : w.naIle ? `Starcza na ok. ${w.naIle} ${dniOdm(w.naIle)}, ${P.opisZrodla(w)}.` : 'Za mało dat na prognozę. Po zapisaniu wpisz w produkcie, na ile zwykle starcza.'}</p>` : ''}`}
    </fieldset>`;
  };
  return html`<p>Nic nie jest jeszcze zapisane. Sprawdź listę i odznacz to, czego nie chcesz.</p>
    ${imp.grupy.map(grupa)}
    ${imp.bledy.length ? html`<h2>Tych linii nie umiem odczytać</h2><ul class="wpisy proste">${imp.bledy.map(b => html`<li><span><b>${b.powod}</b><small>${b.linia}</small></span></li>`)}</ul>` : ''}
    ${imp.uwagi.length ? html`<h2>Uwagi od Claude'a</h2><ul class="wpisy proste">${imp.uwagi.map(u => html`<li><span>${u}</span></li>`)}</ul>` : ''}
    <button class="guzik szeroki" data-a="zapisz-import"${{ __html: zakupy.length ? '' : ' disabled' }}>${zakupy.length ? `Zapisz ${ileZakupow(zakupy.length)}${nowe.length ? ` i ${nowe.length} ${odm(nowe.length, 'nowy produkt', 'nowe produkty', 'nowych produktów')}` : ''}` : 'Nic nie jest zaznaczone'}</button>
    <button class="tekstowy" data-a="popraw-tekst">Wróć do wklejonego tekstu</button>`;
}

// ───────── Wydatki ─────────

const pierwszyDzien = m => `${m}-01`;

function slupki({ slupki: l, miesiac }) {
  const maks = Math.max(...l.map(x => x.suma));
  if (l.length < 2 || !maks) return '';
  return html`<div class="slupki" role="group" aria-label="Wydatki w kolejnych miesiącach">${l.map(x => html`<button data-a="miesiac" data-m="${x.m}" aria-pressed="${String(x.m === miesiac)}" aria-label="${miesiacRok(pierwszyDzien(x.m))}: ${zl(x.suma)}" title="${zl(x.suma)}">
    <span><i style="height:${x.suma ? Math.max(3, Math.round(x.suma / maks * 100)) : 0}%"></i></span>${skrotMiesiaca(pierwszyDzien(x.m))}</button>`)}</div>`;
}

export function widokWydatkow(wybrany) {
  const w = wydatki(wybrany), m = pierwszyDzien(w.miesiac), przed = w.poprzedni && nazwaMiesiaca(pierwszyDzien(w.poprzedni));
  const strzalka = (cel, ikona, opis) => (cel ? html`<button class="okragly" data-a="miesiac" data-m="${cel}" aria-label="${opis}">${ik(ikona)}</button>` : html`<span class="okragly"></span>`);
  const maks = Math.max(...w.kategorie.map(k => k.suma), 1);
  return html`<header class="gora"><h1>Wydatki</h1></header>
    <section class="karta miesiac">
      <div class="miesiac-gora">${strzalka(w.poprzedni, 'wstecz', 'Poprzedni miesiąc')}<h2>${miesiacRok(m)}</h2>${strzalka(w.nastepny, 'dalej', 'Następny miesiąc')}</div>
      <p class="kwota">${zl(w.suma)}</p>
      ${w.przedtem !== null ? html`<p class="porownanie">${przed}: ${zl(w.przedtem)}${w.srednia !== null ? ` · średnio miesięcznie: ${zl(Math.round(w.srednia))}` : ''}</p>` : ''}
      ${slupki(w)}
    </section>
    ${!w.saCeny ? html`<p class="cicho">Wpisuj cenę przy zakupie: dotknij strzałki obok „Kupione”. Tu zobaczysz, ile i na co wydajesz.</p>` : ''}
    ${w.kategorie.length ? html`<h2>Kategorie</h2><ul class="wpisy proste kategorie-kwoty">${w.kategorie.map(k => html`<li><span><b>${k.nazwa}</b>${w.przedtem !== null ? html`<small>${przed}: ${zl(k.przedtem)}</small>` : ''}<i style="width:${Math.round(k.suma / maks * 100)}%"></i></span><strong>${zl(k.suma)}</strong></li>`)}</ul>` : ''}
    <h2>Zakupy</h2>
    ${w.bezCeny ? html`<p class="cicho">${ileZakupow(w.bezCeny)} bez ceny, nie ${odm(w.bezCeny, 'jest wliczony', 'są wliczone', 'jest wliczonych')}. Dotknij, żeby ją dopisać.</p>` : ''}
    ${w.lista.length ? html`<ul class="wpisy">${w.lista.map(z => html`<li><button data-a="wpis" data-id="${z.id}"><time>${dataKrotko(z.data)}</time><span><b>${produkt(z.pid).nazwa}</b>${[z.ile > 1 && `${z.ile} szt.`, z.sklep].some(Boolean) ? html`<small>${[z.ile > 1 && `${z.ile} szt.`, z.sklep].filter(Boolean).join(' · ')}</small>` : ''}</span>${z.cena > 0 ? html`<strong>${zl(P.kwota(z))}</strong>` : html`<em>Dodaj cenę</em>`}</button></li>`)}</ul>` : html`<p class="cicho">W tym miesiącu nie ma zakupów.</p>`}`;
}

// ───────── Kopia w Excelu ─────────

const ILE_NAZW = 4;

export function opisRekordow(l) {
  const n = typ => l.filter(r => r.typ === typ).length, p = n('produkt'), z = n('zdarzenie'), f = n('zdjecie');
  return [p && `${p} ${odm(p, 'produkt', 'produkty', 'produktów')}`, z && `${z} ${odm(z, 'wpis', 'wpisy', 'wpisów')}`, f && `${f} ${odm(f, 'zdjęcie', 'zdjęcia', 'zdjęć')}`, n('ustawienia') && 'kategorie'].filter(Boolean).join(', ');
}

/** Pyta, co odtworzyć. To, co zmienia dane już będące w telefonie, trzeba zaznaczyć samemu. */
export function oknoKopii({ zrobiona, rekordy }, roznice) {
  const kiedy = zrobiona && new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Warsaw' }).format(zrobiona);
  const wiersz = (klucz, tytul, uwaga) => {
    const l = roznice[klucz], nazwy = l.filter(r => r.typ === 'produkt').map(r => r.nazwa);
    if (!l.length) return '';
    return html`<label class="przelacznik"><span>${tytul}: ${opisRekordow(l)}<small>${[nazwy.length && `${nazwy.slice(0, ILE_NAZW).join(', ')}${nazwy.length > ILE_NAZW ? ` i jeszcze ${nazwy.length - ILE_NAZW}` : ''}.`, uwaga].filter(Boolean).join(' ')}</small></span><input type="checkbox" role="switch" name="${klucz}"${zaznacz(klucz === 'brakujace')}></label>`;
  };
  const jest = Object.values(roznice).some(l => l.length);
  return html`<form method="dialog" novalidate id="kopia">${oknoGora('Dane z pliku')}
    <p>${kiedy ? `Kopia: ${kiedy}. ` : ''}W pliku: ${opisRekordow(rekordy)}.</p>
    ${jest ? html`<div class="wybor-kopii">${wiersz('brakujace', 'Brakuje w telefonie')}${wiersz('usuniete', 'Usunięte w telefonie', 'Wrócą na listę.')}${wiersz('zmienione', 'Różnią się', 'Wersja z pliku zastąpi obecną.')}</div>
    <p class="blad" role="alert"></p><button class="guzik szeroki" value="tak">Przywróć zaznaczone</button>` : html`<p>Wszystko z tego pliku już jest w aplikacji. Nie ma czego odtwarzać.</p><button class="guzik szeroki" value="">Zamknij</button>`}</form>`;
}

// ───────── Ustawienia ─────────

export function stanMaila() {
  if (!S.set.url) return '';
  return html`<h2>Cotygodniowy mail</h2>${!umieMail() ? html`<p>Najpierw wklej w Arkuszu nową wersję pliku Kod.gs. Opis: README.md, część „Cotygodniowy mail”.</p>`
    : S.set.mail ? html`<p>Lista zakupów przychodzi w soboty między 16:00 a 16:30 na adres ${S.set.mail}.</p>
      ${umieRazem() ? '' : html`<p class="cicho">Podpowiedzi, co zamówić razem w jednym sklepie, pojawią się w mailu, gdy wkleisz w Arkuszu nową wersję pliku Kod.gs. Opis: README.md, część „Aktualizacje”.</p>`}<div class="akcje"><button class="guzik cichy" data-a="mail">Wyślij mi ją teraz</button></div>`
    : html`<p>Wyłączony. Włączysz go na komputerze: w Arkuszu wybierz Zakupy cykliczne → 3. Włącz cotygodniowy mail.</p>`}`;
}

export function stanPolaczenia() {
  const s = S.set;
  if (!s.url) return html`<p>Telefon nie jest połączony. Dane są tylko w nim.</p>
    <p class="cicho">Najprościej: otwórz na telefonie link z maila „Zakupy cykliczne: połącz telefon”. Jak go dostać, opisuje README.md.</p>
    <details><summary>Wpisz dane ręcznie</summary><form id="polaczenie" novalidate>
      <label class="pole">Adres skryptu<input name="url" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="pole">Klucz dostępu<input name="klucz" type="password" autocomplete="off"></label>
      <p class="blad" id="blad-polaczenia" role="alert"></p><button class="guzik">Połącz</button></form></details>`;
  const n = doWyslania().length, zdjec = wstrzymaneZdjecia();
  const kiedy = s.kiedy && new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Warsaw' }).format(s.kiedy);
  return html`<p>Połączono z arkuszem ${s.arkuszUrl ? html`<a href="${bezpiecznyLink(s.arkuszUrl)}" target="_blank" rel="noopener noreferrer">${s.arkusz}</a>` : s.arkusz}.</p>
    <p class="${sync.blad ? 'blad' : 'cicho'}">${sync.klucz ? 'Klucz dostępu się zmienił. Odłącz telefon i otwórz nowy link z maila.' : sync.trwa ? 'Wysyłam…' : sync.blad ? `${sync.blad} Spróbuję ponownie. Czeka zmian: ${n}.` : n ? `Czeka zmian: ${n}.` : kiedy ? `Wszystko zapisane, ostatnio ${kiedy}.` : ''}</p>
    ${zdjec ? html`<p class="pasek-stanu uwaga">Zdjęcia są na razie tylko w telefonie (${zdjec}). Żeby trafiły do Arkusza, wklej w nim nową wersję pliku Kod.gs. Opis: README.md, część „Aktualizacje”.</p>` : ''}
    <div class="akcje"><button class="guzik cichy" data-a="wyslij">Synchronizuj teraz</button><button class="guzik cichy" data-a="rozlacz">Odłącz telefon</button></div>`;
}

export const widokUstawien = () => html`<header class="gora"><h1>Ustawienia</h1></header>
  <h2>Arkusz Google</h2><div id="polaczono">${stanPolaczenia()}</div>
  <div id="o-mailu">${stanMaila()}</div>
  <h2>Historia zakupów</h2><p>Masz maile z zamówień albo historię ze sklepu? Aplikacja policzy z nich, na ile co starcza.</p>
  <div class="akcje"><a class="guzik cichy" href="#/import">Import historii</a></div>
  <h2>Excel i kopia danych</h2><p>Plik z produktami, zakupami, cyklami zużycia i wydatkami. Możesz też odtworzyć z niego dane.</p>
  <div class="akcje"><button class="guzik cichy" data-a="eksport">Eksportuj do Excela</button><button class="guzik cichy" data-a="wczytaj-kopie">Odtwórz z pliku</button></div>
  <input type="file" id="plik-kopii" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
  <h2>Kategorie</h2>
  <ul class="kategorie">${kategorie().map(k => html`<li><input value="${k.nazwa}" data-kat="${k.id}" maxlength="40" aria-label="Nazwa kategorii">${k.id !== 'inne' ? html`<button class="okragly" data-a="usun-kategorie" data-id="${k.id}" aria-label="Usuń kategorię ${k.nazwa}">${ik('kosz')}</button>` : ''}</li>`)}</ul>
  <form id="nowa-kategoria" class="dwa"><label class="pole">Nowa kategoria<input name="nazwa" maxlength="40" autocomplete="off"></label><button class="guzik cichy">Dodaj</button></form>
  <h2>Skaner kodów</h2>
  <form id="ustawienia-skanera">
    <label class="pole">Czytnik kodów<select name="czytnik">${opcje([{ id: 'auto', nazwa: 'Automatycznie – wbudowany, a w razie potrzeby ZXing' }, { id: 'zxing', nazwa: 'Tylko ZXing' }], skaner().czytnik)}</select></label>
    <p class="podpowiedz" id="stan-czytnika" role="status"></p>
    <label class="przelacznik"><span>Wibracja po odczycie</span><input type="checkbox" role="switch" name="wibracje"${zaznacz(skaner().wibracje)}></label>
    <label class="przelacznik"><span>Dźwięk po odczycie</span><input type="checkbox" role="switch" name="dzwiek"${zaznacz(skaner().dzwiek)}></label>
  </form>
  ${ostatniRaport() ? html`<p class="cicho">Skaner nie czyta kodów? Wyślij Claude'owi raport z ostatniego skanowania. Są w nim tylko dane o aparacie i przeglądarce.</p>
  <div class="akcje"><button class="guzik cichy" data-a="raport-skanera">Skopiuj raport</button></div>` : ''}
  <p class="cicho wersja">Nazwy leków: <a href="https://dane.gov.pl/pl/dataset/397" target="_blank" rel="noopener noreferrer">Rejestr Produktów Leczniczych</a> (licencja CC BY 4.0), stan na ${LEKI_Z_DNIA.split('-').reverse().join('.')}.</p>
  <p class="cicho">Zakupy cykliczne, wersja ${WERSJA}</p>`;
