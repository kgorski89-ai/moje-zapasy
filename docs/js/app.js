import {
  S, wczytaj, zapisz, zapiszUstawienia, dzis, produkt, produkty, kategorie, parametry, prognoza, zdarzenia, noweId, noweZdarzenie, poprawnyKod, produktZKodem,
  sklepProduktu, sklepZLinku, ujednolicSklep, uzupelnioneSklepy,
} from './dane.js';
import * as Y from './synchronizacja.js';
import * as W from './widoki.js';
import { wstaw } from './html.js';
import { skanuj, zamknijSkaner, przygotujCzytnik, zapiszUstawieniaSkanera, ostatniRaport } from './skaner.js';
import { znajdzNazwe } from './bazy.js';
import { zmniejsz, idZdjecia } from './zdjecia.js';
import { plikExcela, nazwaPliku, wczytajKopie, porownaj, doZapisania } from './kopia.js';
import { bladHistorii, wpisyZHistorii, promptDlaClaude, czytajTekst, ustawCel, ulozImport } from './historia.js';

const P = globalThis.Prognoza;
const $ = s => document.querySelector(s);
const ekran = $('#ekran'), okno = $('#okno'), dymek = $('#dymek');

// ───────── Nawigacja ─────────

const trasa = () => location.hash.replace(/^#\/?/, '').split('/');
const przewiniecia = new Map(), stos = [];
let miesiac = null; // wybrany na ekranie wydatków, null = bieżący

function rysuj() {
  clearTimeout(zegarRysowania); zegarRysowania = null;
  const [a = '', b] = trasa();
  const widoki = { '': W.widokGlowny, produkt: () => W.widokProduktu(b), nowy: () => W.widokFormularza(), edytuj: () => W.widokFormularza(b), ustawienia: W.widokUstawien, wydatki: () => W.widokWydatkow(miesiac), import: () => W.widokImportu(imp) };
  wstaw(ekran, (widoki[a] ?? W.widokGlowny)());
  for (const l of document.querySelectorAll('#menu a')) l.toggleAttribute('aria-current', l.dataset.m === a);
  if ($('#formularz')) dopasujFormularz();
}

function przejscie() {
  if (stos.length) przewiniecia.set(stos.at(-1), scrollY);
  const wstecz = stos.at(-2) === location.hash;
  if (wstecz) stos.pop(); else stos.push(location.hash);
  const [a, b] = trasa();
  if (a === 'polacz') return polaczZLinku(b);
  if (okno.open) okno.close('');
  zamknijSkaner();
  rysuj();
  scrollTo(0, wstecz ? przewiniecia.get(location.hash) ?? 0 : 0);
}

const idz = h => { if (location.hash === h) rysuj(); else location.hash = h; };
// Po zapisie wracamy, zamiast dokładać kolejny ekran do historii.
const wroc = h => { if (stos.length > 1 && stos.at(-2) === h) history.back(); else location.replace(h); };

let zegarRysowania = null;
/** Po „Kupione” lista układa się od nowa dopiero po chwili, żeby drugi dotyk nie trafił w inny produkt. */
function rysujZaChwile() { clearTimeout(zegarRysowania); zegarRysowania = setTimeout(rysuj, 900); }

// Zmiany z tła nie mogą skasować tego, co właśnie wpisujesz.
const wpisuje = () => ['nowy', 'edytuj', 'import'].includes(trasa()[0]) || ekran.contains(document.activeElement) && document.activeElement.matches('input, textarea, select');
function odswiez() { if (!wpisuje() && !zegarRysowania) rysuj(); }

// ───────── Dymek i okna ─────────

let zegarDymka;
function powiedz(tekst, ...akcje) {
  dymek.replaceChildren(Object.assign(document.createElement('span'), { textContent: tekst }),
    ...akcje.map(a => Object.assign(document.createElement('button'), { textContent: a.n, onclick: () => { dymek.classList.remove('widac'); a.fn(); } })));
  dymek.classList.add('widac');
  clearTimeout(zegarDymka);
  zegarDymka = setTimeout(() => dymek.classList.remove('widac'), akcje.length ? 8000 : 3500);
}

function otworz(tresc) {
  wstaw(okno, tresc);
  okno.returnValue = '';
  okno.showModal();
  return new Promise(r => okno.addEventListener('close', () => r({ wynik: okno.returnValue, f: Object.fromEntries(new FormData(okno.querySelector('form'))), form: okno.querySelector('form') }), { once: true }));
}
okno.addEventListener('click', e => {
  if (e.target === okno) return okno.close('');
  if (e.target.closest('[data-dodaj-date]')) { const d = $('#daty'); d.insertAdjacentHTML('beforeend', W.wierszHistorii().__html); d.lastElementChild.querySelector('input').focus(); return; }
  const usun = e.target.closest('[data-usun-date]');
  if (usun) return usun.closest('.para-dat').remove();
  if (wybranoSklep(e)) return;
  zmienOKrok(e);
});
okno.addEventListener('input', e => { if (e.target.name === 'sklep') zaznaczSklep(e.target); });
/** Przyciski − i + obok liczby. */
function zmienOKrok(e) {
  const k = e.target.closest('[data-krok]');
  if (!k) return;
  const i = k.parentElement.querySelector('input');
  i.value = Math.min(99, Math.max(+(i.dataset.min ?? 1), (parseInt(i.value, 10) || 0) + +k.dataset.krok));
  i.dispatchEvent(new Event('input', { bubbles: true }));
}
okno.addEventListener('change', e => { if (e.target.name === 'tryb') e.target.form.dataset.tryb = e.target.value; });
okno.addEventListener('submit', e => {
  if (e.submitter?.value !== 'tak') return;
  if (e.target.id === 'historia') {
    const blad = bladHistorii(datyZOkna(e.target));
    e.target.querySelector('.blad').textContent = blad;
    if (blad) e.preventDefault();
    return;
  }
  if (e.target.id === 'kopia' && !e.target.querySelector(':checked')) { e.preventDefault(); e.target.querySelector('.blad').textContent = 'Zaznacz, co przywrócić.'; return; }
  const zla = [...okno.querySelectorAll('input[type=date]')].find(d => !d.checkValidity());
  if (zla) { e.preventDefault(); zla.reportValidity(); }
});

const naLiczbe = t => { const n = parseFloat(String(t ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
const naCalkowita = (t, min, max, domyslnie) => { const n = parseInt(t, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : domyslnie; };
const naKwote = t => { const n = naLiczbe(t); return n && Math.round(n * 100) / 100; };
const tekst = t => String(t ?? '').trim();

// ───────── Zdarzenia produktu ─────────

const cofnijWpis = (...z) => ({ n: 'Cofnij', fn: () => { zapisz(...z.map(x => ({ ...S.rek.get(x.id), usun: 1 }))); rysuj(); } });

function kup(p, dane = {}, opoznij) {
  const z = noweZdarzenie(p.id, 'zakup', dzis(), { ile: 1, sklep: sklepProduktu(p), ...dane });
  zapisz(z);
  const w = prognoza(p);
  const wynik = w.naZapas ? (w.zapas ? `W zapasie: ${w.zapas}.` : '') : w.koniec ? `Starczy do ${W.data(w.koniec)}.` : '';
  const dodatkowa = !w.naZapas && w.zapas && !z.stareKoniec ? { n: 'Stare już się skończyło', fn: () => { zapisz({ ...S.rek.get(z.id), stareKoniec: true }); rysuj(); powiedz(`Nowe liczę od ${W.data(z.data)}.`); } }
    : w.naZapas && !w.otwarteOd ? { n: 'Otwieram od razu', fn: () => { zapisz(noweZdarzenie(p.id, 'otwarte', z.data)); rysuj(); } }
    : !z.cena ? { n: 'Dodaj cenę', fn: () => poprawWpis(z.id) } : null;
  if (opoznij) rysujZaChwile(); else rysuj();
  powiedz(`Kupione: ${p.nazwa}. ${wynik}`, ...[dodatkowa, cofnijWpis(z)].filter(Boolean));
  navigator.vibrate?.(15);
  return z;
}

const zFormularzaZakupu = f => ({
  ile: naCalkowita(f.ile, 1, 99, 1), cena: naKwote(f.cena), data: f.data, sklep: ujednolicSklep(f.sklep), stareKoniec: f.stareKoniec === 'on',
});

async function kupSzczegolowo(p) {
  const { wynik, f } = await otworz(W.oknoZakupu(p));
  if (wynik !== 'tak') return;
  const z = kup(p, zFormularzaZakupu(f));
  if (f.otwieram === 'on') { zapisz(noweZdarzenie(p.id, 'otwarte', z.data)); rysuj(); }
}

function dopisz(p, rodzaj, data, reszta, komunikat) {
  const z = noweZdarzenie(p.id, rodzaj, data, reszta);
  zapisz(z); rysuj();
  powiedz(komunikat, cofnijWpis(z));
}

async function poprawWpis(id) {
  const z = S.rek.get(id), p = z && produkt(z.pid);
  if (!p) return;
  const { wynik, f } = await otworz(z.rodzaj === 'zakup' ? W.oknoZakupu(p, z) : z.rodzaj === 'stan' ? W.oknoZapasu(p, z.zapas, true)
    : W.oknoDaty({ otwarte: 'Otwarte', koniec: 'Skończyło się', trwa: 'Jeszcze nie otwarte', cykl: 'Koniec cyklu' }[z.rodzaj], { data: z.data, usun: true, min: z.od }));
  if (wynik === 'usun') {
    zapisz({ ...z, usun: 1 }); rysuj();
    powiedz('Usunięto wpis.', { n: 'Cofnij', fn: () => { zapisz({ ...S.rek.get(id), usun: 0 }); rysuj(); } });
  } else if (wynik === 'tak') {
    zapisz({ ...z, ...(z.rodzaj === 'zakup' ? zFormularzaZakupu(f) : z.rodzaj === 'stan' ? { zapas: naCalkowita(f.zapas, 0, 99, z.zapas) } : { data: f.data }) });
    rysuj();
  }
}

async function zapytajODate(p, rodzaj, opcje, komunikat, reszta) {
  const { wynik, f } = await otworz(W.oknoDaty(opcje.tytul, opcje));
  if (wynik === 'tak') dopisz(p, rodzaj, f.data, reszta, komunikat(f.data));
}

// Data przed otwarciem obecnego opakowania cofnęłaby się w poprzedni cykl.
const odOtwarcia = p => prognoza(p).otwarteOd ?? '';

const akcje = {
  kupione: (p, b) => { if (b.classList.contains('jest')) return; b.classList.add('jest'); kup(p, {}, true); },
  'kupione-wiecej': kupSzczegolowo,
  potwierdz: (p, b) => dopisz(p, 'otwarte', b.dataset.d, { potwierdza: true }, `Zapisane: otwarte ${W.dzienSlownie(b.dataset.d)}.`),
  'potwierdz-data': p => {
    const c = prognoza(p).cykle.at(-1);
    return zapytajODate(p, 'otwarte', { tytul: 'Kiedy otworzyłeś nowe?', data: prognoza(p).prosba.data, min: c ? P.dodaj(c.od, 1) : '' }, d => `Zapisane: otwarte ${W.dzienSlownie(d)}.`, { potwierdza: true });
  },
  trwa: p => dopisz(p, 'trwa', dzis(), {}, 'Dobrze, zapytam znowu za 3 dni.'),
  koniec: p => zapytajODate(p, 'koniec', { tytul: 'Kiedy się skończyło?', min: odOtwarcia(p) }, d => `Zapisane: skończyło się ${W.dzienSlownie(d)}.`),
  otwarte: p => zapytajODate(p, 'otwarte', { tytul: 'Kiedy otwarte?', opis: prognoza(p).otwarteOd ? 'Poprzednie opakowanie uznam za skończone tego samego dnia.' : '', min: odOtwarcia(p) }, d => `Zapisane: otwarte ${W.dzienSlownie(d)}.`),
  stan: async p => {
    const { wynik, f } = await otworz(W.oknoZapasu(p, prognoza(p).zapas));
    if (wynik === 'tak') { const zapas = naCalkowita(f.zapas, 0, 99, 0); dopisz(p, 'stan', dzis(), { zapas }, `Zapisane: w zapasie ${zapas}.`); }
  },
  'usun-produkt': async p => {
    const { wynik } = await otworz(W.oknoPytania(`Usunąć „${p.nazwa}”?`, 'Produkt zniknie z listy razem z historią i wydatkami. W Arkuszu zostanie z oznaczeniem „usunięte”.', 'Usuń'));
    if (wynik !== 'tak') return;
    zapisz({ ...p, usun: 1 });
    idz('#/');
    powiedz(`Usunięto: ${p.nazwa}.`, { n: 'Cofnij', fn: () => { zapisz({ ...S.rek.get(p.id), usun: 0 }); rysuj(); } });
  },
};

// ───────── Historia i import ─────────

const datyZOkna = form => ({ tryb: form.elements.tryb.value, wiersze: [...form.querySelectorAll('.para-dat')].map(w => ({ od: w.querySelector('[name=od]').value, do: w.querySelector('[name=do]').value })) });
const cofnijWszystkie = rekordy => ({ n: 'Cofnij', fn: () => { zapisz(...rekordy.map(r => ({ ...S.rek.get(r.id), usun: 1 }))); rysuj(); } });
const skadPrognoza = p => { const w = prognoza(p); return w.zrodlo === 'historia' ? ` Starcza na ok. ${w.naIle} dni, ${P.opisZrodla(w)}.` : ''; };

akcje.historia = async p => {
  const { wynik, form } = await otworz(W.oknoHistorii({}, true));
  if (wynik === 'import') return idz('#/import');
  if (wynik !== 'tak') return;
  const { wpisy, pominiete } = wpisyZHistorii(p.id, datyZOkna(form)), bylo = pominiete ? ` Pominięte, bo już są: ${pominiete}.` : '';
  if (!wpisy.length) return powiedz('Te daty są już w historii.');
  zapisz(...wpisy); rysuj();
  powiedz(`Dopisane wpisy: ${wpisy.length}.${bylo}${skadPrognoza(p)}`, cofnijWszystkie(wpisy));
};

/** Przy nowym produkcie daty czekają w formularzu i zapisują się razem z nim. */
async function historiaNowego(formularz) {
  const { wynik, form } = await otworz(W.oknoHistorii(formularz.historia));
  if (wynik !== 'tak' || !formularz.isConnected) return;
  const daty = datyZOkna(form);
  daty.wiersze = daty.wiersze.filter(w => w.od);
  formularz.historia = daty;
  $('#info-historii').textContent = `Wpisane z historii: ${daty.wiersze.length}. Zapiszą się razem z produktem.`;
  dopasujFormularz();
}

const pustyImport = () => ({ tekst: '', grupy: null, bledy: [], uwagi: [] });
let imp = pustyImport();
const rysujImport = () => wstaw($('#import'), W.podgladImportu(imp));

async function kopiujDlaClaude(tekst) {
  try { await navigator.clipboard.writeText(tekst); powiedz('Skopiowane. Wklej w rozmowie z Claude\'em.'); } catch { await otworz(W.oknoKopiowania(tekst)); }
}

const akcjeImportu = {
  'kopiuj-prompt': () => kopiujDlaClaude(promptDlaClaude()),
  'raport-skanera': () => kopiujDlaClaude(ostatniRaport()),
  'podglad-importu': () => {
    const wynik = czytajTekst(imp.tekst);
    if (!wynik.grupy.length) { $('#blad-importu').textContent = !imp.tekst.trim() ? 'Najpierw wklej odpowiedź Claude\'a.' : wynik.bledy[0] ? `Nie znalazłem żadnego zakupu. ${wynik.bledy[0].powod} Linia: ${wynik.bledy[0].linia}` : 'Nie znalazłem żadnego zakupu w tym tekście.'; return; }
    Object.assign(imp, wynik);
    rysuj(); scrollTo(0, 0);
  },
  'popraw-tekst': () => { imp.grupy = null; rysuj(); scrollTo(0, 0); },
  'zapisz-import': () => {
    const { nowe, zakupy } = ulozImport(imp);
    if (!zakupy.length) return;
    zapisz(...nowe, ...zakupy);
    navigator.storage?.persist?.();
    imp = pustyImport();
    location.replace('#/');
    powiedz(`Zapisane zakupy: ${zakupy.length}${nowe.length ? `, nowe produkty: ${nowe.length}` : ''}.`, cofnijWszystkie([...nowe, ...zakupy]));
  },
};

/** Zmiana w podglądzie od razu przelicza prognozę, a nic jeszcze nie zapisuje. */
function zmianaImportu(pole) {
  const { cel, nazwaGrupy, kategoriaGrupy, zakup } = pole.dataset;
  if (cel) ustawCel(imp, +cel, pole.value);
  else if (nazwaGrupy) imp.grupy[nazwaGrupy].nazwa = tekst(pole.value) || imp.grupy[nazwaGrupy].nazwa;
  else if (kategoriaGrupy) imp.grupy[kategoriaGrupy].kategoria = pole.value;
  else if (zakup) { const [i, j] = zakup.split(':'); imp.grupy[i].wiersze[j].wybor = pole.checked; } else return;
  rysujImport();
}

// ───────── Excel i kopia danych ─────────

async function eksportuj() {
  if (!produkty().length) return powiedz('Nie ma jeszcze czego zapisać. Dodaj pierwszy produkt.');
  try {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await plikExcela()), download: nazwaPliku() });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    powiedz(`Zapisuję ${a.download} w folderze Pobrane.`);
  } catch (e) { powiedz(`Nie udało się zrobić pliku: ${e.message}`); }
}

async function odtworz(pole) {
  const plik = pole.files[0];
  pole.value = ''; // żeby ten sam plik dało się wybrać drugi raz
  if (!plik) return;
  let kopia;
  try { kopia = await wczytajKopie(await plik.arrayBuffer()); } catch (e) { return powiedz(/[.]$/.test(e.message) ? e.message : 'Nie umiem odczytać tego pliku. Wybierz plik .xlsx zapisany w tej aplikacji.'); }
  const roznice = porownaj(kopia.rekordy), { wynik, f } = await otworz(W.oknoKopii(kopia, roznice));
  if (wynik !== 'tak') return;
  const wybrane = Object.keys(roznice).flatMap(k => (f[k] === 'on' ? roznice[k] : [])), zapis = doZapisania(wybrane, kopia.rekordy);
  const przed = zapis.map(r => S.rek.get(r.id) ?? (r.id === 'kategorie' ? { ...r, lista: kategorie() } : { ...r, usun: 1 }));
  zapisz(...zapis); rysuj();
  navigator.storage?.persist?.();
  powiedz(`Przywrócone: ${W.opisRekordow(wybrane)}.`, { n: 'Cofnij', fn: () => { zapisz(...przed.map(r => ({ ...r }))); rysuj(); } });
}

// ───────── Formularz produktu ─────────

const dni = f => { const n = naLiczbe(f.szacunek); return n && n * (f.szacunekJedn === 'tyg' ? 7 : 1); };

function parametryZFormularza(f) {
  // „Nie wiem” to tryb czasu bez szacunku: prognoza powstaje dopiero z historii.
  const wiem = f.tryb !== 'niewiem';
  return {
    tryb: wiem ? f.tryb : 'czas', szacunek: wiem ? dni(f) : null, szacunekIle: wiem ? naLiczbe(f.szacunek) : null, szacunekJedn: f.szacunekJedn, wielkosc: naLiczbe(f.wielkosc), jednostka: f.jednostka,
    dawka: naLiczbe(f.dawka), jednostkaDawki: f.jednostkaDawki, okres: f.okres === 'dzien' ? null : f.okres, naZapas: f.naZapas === 'on', tylkoSzacunek: wiem && f.tylkoSzacunek === 'on',
  };
}

/** Opakowanie w tabletkach oznacza dawkę w tabletkach. Pary jak kg i g zostają bez zmian. */
function dopasujJednostkeDawki(form) {
  const { jednostka, jednostkaDawki } = form.elements;
  if (P.MIARY[jednostka.value][0] !== P.MIARY[jednostkaDawki.value][0]) jednostkaDawki.value = jednostka.value;
}

function dopasujFormularz() {
  const form = $('#formularz'), f = Object.fromEntries(new FormData(form)), dawka = f.tryb === 'dawka';
  form.querySelectorAll('.tylko-czas').forEach(e => { e.hidden = f.tryb !== 'czas'; });
  form.querySelectorAll('.tylko-niewiem').forEach(e => { e.hidden = f.tryb !== 'niewiem'; });
  $('#tylko-szacunek').hidden = f.tryb === 'niewiem';
  form.querySelectorAll('.tylko-dawka').forEach(e => { e.hidden = !dawka; });
  const teraz = parametryZFormularza(f), a = P.bazowa(teraz.wielkosc, teraz.jednostka), b = P.dzienna(teraz), n = a && b && a.typ === b.typ ? Math.max(1, Math.floor(a.ile / b.ile + 1e-6)) : 0;
  $('#wynik-dawki').textContent = !dawka ? '' : a && b && a.typ !== b.typ ? 'Opakowanie i dawka muszą być w tej samej mierze, np. kg i g.' : n ? `Opakowanie starczy na ${n} ${n === 1 ? 'dzień' : 'dni'}.` : '';
  const p = produkt(form.dataset.id);
  if (p) {
    const s = parametry(p), n2 = teraz;
    $('#dawka-od').hidden = !(dawka && s.tryb === 'dawka' && s.dawka && n2.dawka && (n2.dawka !== s.dawka || n2.jednostkaDawki !== s.jednostkaDawki || n2.okres !== (s.okres ?? null)));
    $('#wielkosc-dotyczy').hidden = !(prognoza(p).otwarteOd && s.wielkosc && n2.wielkosc && (n2.wielkosc !== s.wielkosc || n2.jednostka !== s.jednostka));
    return;
  }
  const kupione = naCalkowita(f.ile, 0, 99, 0) > 0, naZapas = teraz.naZapas;
  form.querySelectorAll('.tylko-zakup').forEach(e => { e.hidden = !kupione; });
  $('#info-otwarcia').textContent = kupione && !naZapas ? 'Zostaw puste, jeśli używasz od dnia zakupu.' : 'Zostaw puste, jeśli nic nie jest otwarte. Wystarczy data w przybliżeniu.';
  const start = startowe(form, f, { id: '', parametry: [{ od: '', ...teraz }] }), w = start.length ? P.policz({ przypomnij: naCalkowita(f.przypomnij, 0, 365, 7), parametry: [{ od: '', ...teraz }] }, start, dzis()) : null;
  const paczek = naCalkowita(f.ile, 0, 99, 0);
  $('#wynik-startu').textContent = !w ? '' : !w.koniec && !naZapas && paczek > 1 ? `„Skończyło się” kliknij dopiero po ostatnim z ${paczek} opakowań. Chcesz liczyć każde osobno? Włącz „Kupuję na zapas”.` : [w.naZapas && `W zapasie: ${w.zapas}.`, w.koniec && (w.dni > 0 ? `Razem starczy do ${W.data(w.koniec)}.` : `Według tego skończyło się ${W.data(w.koniec)}.`)].filter(Boolean).join(' ');
}

/** Zakup, otwarte opakowanie i historia wpisane przy dodawaniu produktu. */
function startowe(form, f, p) {
  const wpisy = [], utw = Date.now(), ile = naCalkowita(f.ile, 0, 99, 0), przeszle = d => d && d <= dzis();
  const dodaj = (rodzaj, data, reszta) => wpisy.push({ ...noweZdarzenie(p.id, rodzaj, data, reszta), utw: utw + wpisy.length });
  const zakup = ile && przeszle(f.kupione) ? f.kupione : null, otwarte = przeszle(f.otwarteOd) ? f.otwarteOd : null;
  const zHistorii = form.historia ? wpisyZHistorii(p.id, form.historia).wpisy : [];
  if (zakup) {
    // Gdy są też daty wcześniejszych zakupów, ten jest po prostu ostatnim z nich i zamyka poprzedni cykl.
    const hist = zHistorii.some(z => z.rodzaj === 'zakup') && !(otwarte && otwarte < zakup);
    dodaj('zakup', zakup, { ile, cena: naKwote(f.cena), sklep: ujednolicSklep(f.sklep), ...(hist && { hist }) });
  }
  if (otwarte) dodaj('otwarte', otwarte, { obecne: true });
  // Dane z tego formularza są pewniejsze niż to samo wpisane w historii.
  wpisy.push(...zHistorii.filter(z => !(z.rodzaj === 'otwarte' && otwarte) && !(z.rodzaj === 'zakup' && z.data === zakup)));
  return wpisy;
}

function bladKodu(kod) {
  if (!kod || poprawnyKod(kod)) return '';
  return /^(\d{8}|\d{12,13})$/.test(kod) ? 'Ostatnia cyfra się nie zgadza – sprawdź numer.' : 'Kod kreskowy ma 8, 12 albo 13 cyfr.';
}

// ───────── Sklep: wybór z użytych i nazwa z linku ─────────

/** Podświetla na liście sklep, który jest w polu, a podpowiedź czyści, bo dotyczyła poprzedniej treści. */
function zaznaczSklep(pole, podpowiedz = '') {
  const cale = pole.closest('.pole-sklepu'), klucz = P.kluczSklepu(pole.value);
  cale.querySelectorAll('[data-sklep]').forEach(b => b.setAttribute('aria-pressed', String(P.kluczSklepu(b.dataset.sklep) === klucz)));
  cale.querySelector('[data-info-sklep]').textContent = podpowiedz;
}

function wybranoSklep(e) {
  const b = e.target.closest('[data-sklep]');
  if (!b) return false;
  const pole = b.closest('.pole-sklepu').querySelector('input');
  pole.value = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.sklep;
  zaznaczSklep(pole);
  return true;
}

/** Wpisuje sklep z linku, ale nigdy nie zmienia tego, co wpisałeś sam. */
function wpisanoLink(form) {
  const pole = form.elements.sklep, nazwa = sklepZLinku(form.elements.link.value), teraz = P.kluczSklepu(pole.value);
  if (!teraz || teraz === P.kluczSklepu(form.dataset.sklepZLinku)) {
    pole.value = nazwa; form.dataset.sklepZLinku = nazwa;
    zaznaczSklep(pole, nazwa && 'Nazwa z linku. Możesz ją zmienić.');
  } else zaznaczSklep(pole, nazwa && teraz !== P.kluczSklepu(nazwa) ? `Ten link prowadzi do sklepu ${nazwa}. Zostawiam Twoją nazwę.` : '');
}

/** Jednorazowo: produkty sprzed wersji 0.6 mają linki, ale nie mają sklepu. Najpierw pobieramy zmiany z Arkusza, żeby ich nie nadpisać. */
async function uzupelnijSklepy() {
  if (S.set.sklepyZLinkow || (S.set.url && (Y.stan.blad || Y.stan.trwa))) return;
  await zapiszUstawienia({ sklepyZLinkow: 1 });
  const nowe = uzupelnioneSklepy(), przed = nowe.map(p => p.id);
  if (!nowe.length) return;
  zapisz(...nowe); odswiez();
  powiedz(`Uzupełniłem sklep z linku w produktach: ${nowe.length}.`, { n: 'Cofnij', fn: () => { zapisz(...przed.map(id => ({ ...S.rek.get(id), sklep: '' }))); rysuj(); } });
}

// ───────── Kod kreskowy i nazwa z baz ─────────

function wstrzasnij(pole) { pole.classList.remove('trzesie'); void pole.offsetWidth; pole.classList.add('trzesie'); }

let zegarKodu;
/** Pełny, poprawny kod przyjmuje się sam. Przy 8 i 12 cyfrach chwilę czekamy, bo to może być dopiero początek dłuższego. */
function wpisanoKod(pole) {
  const kod = pole.value.replace(/\D/g, ''), pelny = kod.length === 13;
  if (kod !== pole.value) pole.value = kod;
  clearTimeout(zegarKodu);
  $('#info-ean').textContent = '';
  $('#blad-ean').textContent = pelny ? bladKodu(kod) : '';
  if (pelny && bladKodu(kod)) return wstrzasnij(pole);
  if (kod && poprawnyKod(kod)) zegarKodu = setTimeout(() => przyjmijKod(pole.form, kod), pelny ? 0 : 1200);
}

/** Wpisuje nazwę i wielkość z bazy, ale nigdy nie zmienia tego, co już wpisałeś. */
async function przyjmijKod(form, kod) {
  const pole = form.elements.ean, info = $('#info-ean'), aktualny = () => form.isConnected && pole.value === kod;
  if (!aktualny() || form.dataset.kod === kod) return;
  form.dataset.kod = kod;
  $('#blad-ean').textContent = '';
  const jest = produktZKodem(kod, form.dataset.id);
  if (jest) {
    const { wynik } = await otworz(W.oknoPytania('Masz już ten produkt', `Ten kod ma na Twojej liście „${jest.nazwa}”.`, 'Pokaż produkt'));
    if (wynik === 'tak') return location.replace(`#/produkt/${jest.id}`);
    if (!aktualny()) return;
  }
  info.textContent = 'Szukam nazwy w bazach…';
  let znalezione;
  try { znalezione = await znajdzNazwe(kod); } catch {
    if (!aktualny()) return;
    if (navigator.onLine) wstaw(info, W.brakNazwy(kod, 'Bazy produktów nie odpowiadają.')); else info.textContent = 'Brak internetu. Wpisz nazwę ręcznie.';
    delete form.dataset.kod;
    return;
  }
  if (!aktualny()) return;
  const { nazwa, wielkosc, jednostka } = form.elements;
  if (!znalezione) { wstaw(info, W.brakNazwy(kod, 'Tego kodu nie ma w bazach.')); if (!nazwa.value) nazwa.focus(); return; }
  const wolna = !tekst(nazwa.value) || nazwa.value === form.dataset.nazwaZBazy;
  if (wolna) { nazwa.value = znalezione.nazwa; form.dataset.nazwaZBazy = znalezione.nazwa; }
  if (znalezione.wielkosc && !wielkosc.value) { wielkosc.value = String(znalezione.wielkosc.ile).replace('.', ','); jednostka.value = znalezione.wielkosc.jednostka; dopasujJednostkeDawki(form); }
  info.textContent = wolna ? `Nazwa z bazy ${znalezione.baza}. Popraw ją, jeśli trzeba.` : `W bazie ${znalezione.baza}: „${znalezione.nazwa}”. Zostawiam Twoją nazwę.`;
  dopasujFormularz();
}

// ───────── Zdjęcie ─────────

/** form.zdjecie: brak = bez zmian, tekst = nowe zdjęcie, null = usunięte. Zapisuje się razem z formularzem. */
function pokazZdjecie(form, dane) { form.zdjecie = dane; wstaw($('#pole-zdjecia'), W.poleZdjecia(dane)); }

function rekordZdjecia(form, pid) {
  if (form.zdjecie === undefined) return [];
  const id = idZdjecia(pid), stare = S.rek.get(id);
  if (form.zdjecie) return [{ id, typ: 'zdjecie', pid, dane: form.zdjecie, usun: 0 }];
  return stare && !stare.usun ? [{ ...stare, usun: 1 }] : [];
}

const akcjeFormularza = {
  skanuj: async form => {
    const wynik = await skanuj();
    if (!form.isConnected || !wynik) return;
    const pole = form.elements.ean;
    if (wynik.recznie) return pole.focus();
    pole.value = wynik.kod;
    clearTimeout(zegarKodu);
    przyjmijKod(form, wynik.kod);
  },
  'zrob-zdjecie': () => { const p = $('#plik-zdjecia'); p.setAttribute('capture', 'environment'); p.click(); },
  'z-galerii': () => { const p = $('#plik-zdjecia'); p.removeAttribute('capture'); p.click(); },
  'usun-zdjecie': form => pokazZdjecie(form, null),
  'historia-nowego': historiaNowego,
};

async function wybranoZdjecie(pole) {
  const form = pole.form, plik = pole.files[0];
  pole.value = '';
  if (!plik) return;
  try {
    const dane = await zmniejsz(plik);
    if (form.isConnected) pokazZdjecie(form, dane);
  } catch { powiedz('Nie udało się otworzyć tego zdjęcia. Spróbuj zrobić nowe.'); }
}

function noweParametry(p, nowe, f) {
  const lista = structuredClone(p.parametry), ost = lista.at(-1);
  const rozne = () => Object.keys(nowe).some(k => (nowe[k] ?? null) !== (lista.at(-1)[k] ?? null));
  if (!rozne()) return lista;
  const otwarteOd = prognoza(p).otwarteOd;
  if (otwarteOd && ost.wielkosc && !$('#wielkosc-dotyczy').hidden && f.dotyczy === 'obecnego') {
    const od = lista.filter(x => x.od <= otwarteOd).at(-1) ?? lista[0];
    lista.slice(lista.indexOf(od)).forEach(x => Object.assign(x, { wielkosc: nowe.wielkosc, jednostka: nowe.jednostka }));
    if (!rozne()) return lista;
  }
  const odDnia = !$('#dawka-od').hidden && f.dawkaOd >= ost.od && f.dawkaOd <= dzis() ? f.dawkaOd : dzis();
  // Poprawki w dniu dodania produktu to jeszcze wpisywanie, a nie zmiana zużycia.
  const swiezy = lista.length === 1 && dzis() === p.dodano;
  if (swiezy || ost.od === odDnia) Object.assign(ost, nowe); else lista.push({ od: odDnia, ...nowe });
  return lista;
}

function zapiszFormularz(form) {
  const f = Object.fromEntries(new FormData(form)), p = produkt(form.dataset.id), nowe = parametryZFormularza(f);
  const stop = (nazwa, t) => { $('#blad-formularza').textContent = t; form.elements[nazwa].focus(); form.elements[nazwa].scrollIntoView({ block: 'center' }); };
  if (!tekst(f.nazwa)) return stop('nazwa', 'Wpisz nazwę produktu.');
  if (nowe.tryb === 'dawka') {
    const a = P.bazowa(nowe.wielkosc, nowe.jednostka), b = P.dzienna(nowe);
    if (!a) return stop('wielkosc', 'Wpisz wielkość opakowania.');
    if (!b) return stop('dawka', 'Wpisz zużycie.');
    if (a.typ !== b.typ) return stop('jednostkaDawki', 'Opakowanie i dawka muszą być w tej samej mierze, np. kg i g.');
  }
  const kod = f.ean.replace(/\D/g, '');
  if (bladKodu(kod)) return stop('ean', bladKodu(kod));
  let link = tekst(f.link);
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
  if (link && !URL.canParse(link)) return stop('link', 'Ten link jest niepoprawny. Skopiuj go z paska adresu w przeglądarce.');

  const wspolne = { nazwa: tekst(f.nazwa), kategoria: f.kategoria, sklep: ujednolicSklep(f.sklep), link, ean: kod, przypomnij: naCalkowita(f.przypomnij, 0, 365, 7), notatka: tekst(f.notatka) };
  if (p) {
    zapisz({ ...p, ...wspolne, parametry: noweParametry(p, nowe, f) }, ...rekordZdjecia(form, p.id));
    powiedz('Zapisano zmiany.');
    return wroc(`#/produkt/${p.id}`);
  }
  const nowy = { id: noweId(), typ: 'produkt', dodano: dzis(), ...wspolne, parametry: [{ od: '', ...nowe }] };
  if (naCalkowita(f.ile, 0, 99, 0) && !(f.kupione && f.kupione <= dzis())) return stop('kupione', 'Wpisz datę zakupu, najpóźniej dzisiejszą.');
  zapisz(nowy, ...startowe(form, f, nowy), ...rekordZdjecia(form, nowy.id));
  navigator.storage?.persist?.();
  powiedz(`Dodano: ${nowy.nazwa}.`, { n: 'Dodaj następny', fn: () => idz('#/nowy') });
  location.replace('#/');
}

// ───────── Połączenie z Arkuszem ─────────

async function polacz(url, klucz) {
  if (!Y.poprawnyAdres(url)) throw new Error('Adres powinien zaczynać się od https://script.google.com/macros/s/ i kończyć na /exec.');
  const arkusz = await Y.sprawdz(url, klucz);
  // Link mógł przysłać ktoś obcy, dlatego zawsze pytamy, dokąd mają iść dane.
  const { wynik } = await otworz(W.oknoPytania('Połączyć z tym arkuszem?', `Arkusz „${arkusz.nazwa}”, produktów: ${arkusz.produktow}. Dane z telefonu i z arkusza zostaną połączone. Zgódź się tylko wtedy, gdy to Twój arkusz.`, 'Połącz'));
  if (wynik !== 'tak') return false;
  await Y.polacz(url, klucz, arkusz);
  powiedz('Połączono z Arkuszem.');
  return true;
}

async function polaczZLinku(kod) {
  // Klucz nie może zostać w pasku adresu ani w historii.
  history.replaceState(null, '', '#/ustawienia');
  stos[stos.length - 1] = '#/ustawienia';
  rysuj();
  try {
    const d = Y.danePolaczenia(kod);
    powiedz('Łączę z Arkuszem…');
    await polacz(d.url, d.klucz);
  } catch (e) { powiedz(e.message || 'Ten link jest niepełny. Otwórz go jeszcze raz z maila.'); }
  rysuj();
}

// ───────── Kategorie ─────────

const zapiszKategorie = lista => zapisz({ ...(S.rek.get('kategorie') ?? { id: 'kategorie', typ: 'ustawienia' }), lista });

// ───────── Obsługa dotyku ─────────

ekran.addEventListener('click', async e => {
  if (wybranoSklep(e)) return;
  const b = e.target.closest('[data-a]');
  if (!b) return zmienOKrok(e);
  const { a, id } = b.dataset;
  if (akcjeImportu[a]) return akcjeImportu[a]();
  if (akcjeFormularza[a]) return akcjeFormularza[a]($('#formularz'));
  if (akcje[a]) { const p = produkt(id); if (p) akcje[a](p, b); return; }
  if (a === 'wstecz' && stos.length > 1) { e.preventDefault(); history.back(); }
  if (a === 'wpis') poprawWpis(id);
  if (a === 'eksport') { b.disabled = true; await eksportuj(); b.disabled = false; }
  if (a === 'wczytaj-kopie') $('#plik-kopii').click();
  if (a === 'miesiac') { miesiac = b.dataset.m; rysuj(); (ekran.querySelector(`.slupki [data-m="${miesiac}"]`) ?? ekran.querySelector('[data-a=miesiac]'))?.focus({ preventScroll: true }); }
  if (a === 'mail') {
    b.disabled = true; powiedz('Wysyłam mail…');
    try { await Y.odRazu(); powiedz(`Mail poszedł na adres ${(await Y.wyslijMail()).adres}.`); } catch (x) { powiedz(x.message); }
    b.disabled = false;
  }
  if (a === 'wyslij') { await Y.odRazu(); powiedz(Y.stan.blad ?? 'Wszystko zapisane w Arkuszu.'); }
  if (a === 'rozlacz') {
    const { wynik } = await otworz(W.oknoPytania('Odłączyć telefon?', S.kolejka.size ? `Uwaga: ${S.kolejka.size} zmian nie dotarło jeszcze do Arkusza. Zostaną w telefonie.` : 'Dane zostaną i w telefonie, i w Arkuszu, ale przestaną się synchronizować.', 'Odłącz'));
    if (wynik === 'tak') { await Y.rozlacz(); rysuj(); }
  }
  if (a === 'usun-kategorie') {
    const k = kategorie().find(x => x.id === id), n = produkty().filter(p => p.kategoria === id).length, przed = kategorie();
    zapiszKategorie(przed.filter(x => x.id !== id)); rysuj();
    powiedz(`Usunięto kategorię „${k.nazwa}”.${n ? ` Jej produkty są teraz w „Inne” (${n}).` : ''}`, { n: 'Cofnij', fn: () => { zapiszKategorie(przed); rysuj(); } });
  }
});

ekran.addEventListener('input', e => {
  if (e.target.id === 'tekst-importu') { imp.tekst = e.target.value; $('#blad-importu').textContent = ''; return; }
  if (!e.target.closest('#formularz')) return;
  $('#blad-formularza').textContent = '';
  if (e.target.name === 'ean') wpisanoKod(e.target);
  if (e.target.name === 'jednostka') dopasujJednostkeDawki(e.target.form);
  if (e.target.name === 'link') wpisanoLink(e.target.form);
  if (e.target.name === 'sklep') zaznaczSklep(e.target);
  dopasujFormularz();
});

ekran.addEventListener('change', async e => {
  if (e.target.id === 'plik-zdjecia') return wybranoZdjecie(e.target);
  if (e.target.id === 'plik-kopii') return odtworz(e.target);
  if (e.target.closest('#import')) return zmianaImportu(e.target);
  if (e.target.closest('#ustawienia-skanera')) {
    const f = Object.fromEntries(new FormData(e.target.form)), stan = $('#stan-czytnika');
    zapiszUstawieniaSkanera({ czytnik: f.czytnik, wibracje: f.wibracje === 'on', dzwiek: f.dzwiek === 'on' });
    if (e.target.name !== 'czytnik') return;
    stan.textContent = 'Uruchamiam czytnik…';
    try { stan.textContent = await przygotujCzytnik() === 'zxing' ? 'Działa czytnik ZXing.' : 'Działa czytnik wbudowany w telefon.'; } catch { stan.textContent = 'Czytnik się nie uruchomił. Sprawdź internet i wybierz go jeszcze raz.'; }
    return;
  }
  if (e.target.name === 'ean') { // po wyjściu z pola wiadomo już, że kod jest cały
    const blad = bladKodu(e.target.value);
    $('#blad-ean').textContent = blad;
    if (blad) wstrzasnij(e.target);
    return;
  }
  const id = e.target.dataset.kat;
  if (!id) return;
  const nazwa = tekst(e.target.value);
  if (!nazwa) { e.target.value = kategorie().find(k => k.id === id).nazwa; return; }
  zapiszKategorie(kategorie().map(k => (k.id === id ? { ...k, nazwa } : k)));
  powiedz('Zapisano nazwę kategorii.');
});

ekran.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'formularz') zapiszFormularz(e.target);
  if (e.target.id === 'nowa-kategoria') {
    const nazwa = tekst(new FormData(e.target).get('nazwa'));
    if (nazwa) { zapiszKategorie([...kategorie(), { id: noweId(), nazwa }]); document.activeElement.blur(); rysuj(); }
  }
  if (e.target.id === 'polaczenie') {
    const f = Object.fromEntries(new FormData(e.target)), b = $('#blad-polaczenia');
    b.textContent = 'Łączę…';
    try { if (await polacz(tekst(f.url), tekst(f.klucz))) { document.activeElement.blur(); rysuj(); } else b.textContent = ''; } catch (x) { b.textContent = x.message; }
  }
});

// ───────── Start i praca w tle ─────────

addEventListener('hashchange', przejscie);
addEventListener('zmiana-danych', () => { Y.synchronizujZaChwile(); });
addEventListener('dane-z-arkusza', odswiez);
addEventListener('stan-synchronizacji', () => {
  const a = $('#wysylka'), b = $('#polaczono'), c = $('#o-mailu');
  if (a) wstaw(a, W.stanWysylki());
  if (b && !b.contains(document.activeElement)) wstaw(b, W.stanPolaczenia());
  if (c && !c.contains(document.activeElement)) wstaw(c, W.stanMaila());
});
addEventListener('online', () => Y.odRazu());

let dzienEkranu = dzis();
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') { if (Y.doWyslania().length) Y.synchronizuj(); return; }
  // Mogła zacząć się nowa doba albo druga karta zapisała coś nowego.
  await wczytaj();
  if (dzienEkranu !== dzis() || !wpisuje()) { dzienEkranu = dzis(); odswiez(); }
  Y.odRazu();
});

try {
  await wczytaj();
  przejscie();
  Y.odRazu().then(uzupelnijSklepy);
} catch (e) {
  ekran.textContent = `Nie mogę otworzyć pamięci telefonu (${e?.message ?? e}). Sprawdź, czy to nie karta incognito.`;
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  await navigator.serviceWorker.register('sw.js');
  (await navigator.serviceWorker.ready).active?.postMessage('sprawdz');
}
