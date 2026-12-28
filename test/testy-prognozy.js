// Testy logiki prognozy. Otwórz http://localhost:8766/test/ albo wpisz w konsoli podglądu:
//   (await import('/test/testy-prognozy.js')).default()
const P = globalThis.Prognoza;

let nr = 0;
const z = (rodzaj, data, reszta = {}) => ({ rodzaj, data, utw: ++nr, ...reszta });
const czas = (dni, reszta = {}) => ({ przypomnij: 7, parametry: [{ od: '', tryb: 'czas', szacunek: dni, ...reszta }] });
const KARMA = { od: '', tryb: 'dawka', wielkosc: 12, jednostka: 'kg', dawka: 250, jednostkaDawki: 'g', naZapas: true };
const karma = (...zmiany) => ({ przypomnij: 7, parametry: [KARMA, ...zmiany.map(x => ({ ...KARMA, ...x }))] });

export default function testy() {
  const w = [];
  const ok = (nazwa, jest, ma) => {
    const zgoda = JSON.stringify(jest) === JSON.stringify(ma);
    w.push(`${zgoda ? 'OK  ' : 'BŁĄD'} ${nazwa}${zgoda ? '' : ` – jest ${JSON.stringify(jest)}, miało być ${JSON.stringify(ma)}`}`);
  };
  const wyb = (o, ...k) => k.map(x => o[x]);

  // ── Scenariusz 1: karma, dawka, na zapas
  const k1 = [z('zakup', '2026-12-01', { ile: 2 }), z('otwarte', '2026-12-01')];
  let s = P.policz(karma(), k1, '2026-12-01');
  ok('1. pierwszy worek kończy się 18.01.2027', [s.koniecOtwartego, s.naIle, s.zapas], ['2027-01-18', 48, 1]);
  ok('1. koniec razem z zapasem 7.03.2027', s.koniec, '2027-03-07');
  ok('1. przypomnienie od 28.02.2027', s.przypomnijOd, '2027-02-28');
  s = P.policz(karma(), k1, '2027-01-17');
  ok('1. dzień wcześniej bez pytania i bez „kup teraz”', [s.prosba, s.zapas, s.status], [null, 1, 'ok']);
  s = P.policz(karma(), k1, '2027-01-18');
  ok('1. 18.01 samo otwiera drugi i pyta', [s.prosba, s.zapas, s.koniecOtwartego], [{ data: '2027-01-18' }, 0, '2027-03-07']);
  ok('1. 21.02 żółty', P.policz(karma(), k1, '2027-02-21').status, 'wkrotce');
  ok('1. 27.02 jeszcze nie przypomina', P.policz(karma(), k1, '2027-02-27').status, 'wkrotce');
  ok('1. 28.02 kup teraz', P.policz(karma(), k1, '2027-02-28').status, 'kup');
  s = P.policz(karma(), [...k1, z('otwarte', '2027-01-18', { potwierdza: true })], '2027-01-20');
  ok('1. po potwierdzeniu nie pyta', [s.prosba, s.koniecOtwartego, s.nauka.length], [null, '2027-03-07', 1]);
  s = P.policz(karma(), [...k1, z('otwarte', '2027-01-22', { potwierdza: true })], '2027-01-25');
  ok('1. poprawiona data otwarcia', [s.prosba, s.otwarteOd, s.koniecOtwartego, s.zapas, s.nauka[0].dni], [null, '2027-01-22', '2027-03-11', 0, 52]);
  s = P.policz(karma(), [...k1, z('otwarte', '2027-01-10', { potwierdza: true })], '2027-01-25');
  ok('1. otwarty wcześniej niż prognoza', [s.prosba, s.otwarteOd, s.zapas, s.nauka[0].dni], [null, '2027-01-10', 0, 40]);
  s = P.policz(karma(), [...k1, z('trwa', '2027-01-19')], '2027-01-19');
  ok('1. „Jeszcze nie” cofa otwarcie', [s.prosba, s.zapas, s.otwarteOd, s.koniecOtwartego], [null, 1, '2026-12-01', '2027-01-22']);
  ok('1. „Jeszcze nie” – pyta znowu po 3 dniach', P.policz(karma(), [...k1, z('trwa', '2027-01-19')], '2027-01-22').prosba, { data: '2027-01-22' });

  // ── Scenariusz 2: kreatyna, czas, bez zapasu
  const kr = [z('zakup', '2026-12-10')];
  s = P.policz(czas(56), kr, '2026-12-28');
  ok('2. koniec 4.02.2027, przypomnienie 28.01.2027', wyb(s, 'koniec', 'przypomnijOd', 'status'), ['2027-02-04', '2027-01-28', 'ok']);
  ok('2. źródło', P.opisZrodla(s), 'z Twojego szacunku');
  ok('2. 27.01 żółty, 28.01 czerwony', ['2027-01-27', '2027-01-28'].map(d => P.policz(czas(56), kr, d).status), ['wkrotce', 'kup']);
  ok('2. po terminie dni ujemne', P.policz(czas(56), kr, '2027-02-06').dni, -2);

  // ── Scenariusz 3: odkamieniacz, same daty zakupów
  const od = [z('zakup', '2026-08-01', { hist: true }), z('zakup', '2026-09-29', { hist: true }), z('zakup', '2026-11-29', { hist: true })];
  s = P.policz(czas(90), od, '2026-12-28');
  ok('3. ok. 60 dni z historii', [s.naIle, P.opisZrodla(s), s.koniec], [60, 'na podstawie 2 ostatnich cykli', '2027-01-28']);
  s = P.policz(czas(null), od.slice(0, 2), '2026-10-05');
  ok('3. bez szacunku wystarczy 1 cykl', [s.naIle, P.opisZrodla(s)], [59, 'na podstawie 1 cyklu']);
  s = P.policz(czas(90, { tylkoSzacunek: true }), od, '2026-12-28');
  ok('3. „Zawsze używaj mojego szacunku”', [s.naIle, P.opisZrodla(s)], [90, 'z Twojego szacunku']);
  s = P.policz(czas(90), [z('cykl', '2026-03-01', { od: '2026-01-01' }), z('cykl', '2026-05-01', { od: '2026-03-01' }), z('zakup', '2026-05-01')], '2026-05-02');
  ok('3. pary dat z historii', [s.naIle, P.opisZrodla(s)], [60, 'na podstawie 2 ostatnich cykli']);

  // ── Scenariusz 4: zmiana dawki w trakcie
  const k4 = [z('zakup', '2026-12-01'), z('otwarte', '2026-12-01')];
  // Po 20 dniach ubyło 5 kg, zostaje 7 kg po 300 g = 23,3 dnia.
  s = P.policz(karma({ od: '2026-12-21', dawka: 300 }), k4, '2026-12-28');
  ok('4. pozostała ilość od dnia zmiany', [s.koniec, s.naIle], ['2027-01-13', 40]);
  ok('4. przed zmianą stara prognoza', P.policz(karma({ od: '2026-12-21', dawka: 300 }), k4, '2026-12-20').koniec, '2027-01-18');
  ok('4. dawka w kg liczy tak samo', P.policz({ przypomnij: 7, parametry: [{ ...KARMA, dawka: 0.25, jednostkaDawki: 'kg' }] }, k4, '2026-12-02').koniec, '2027-01-18');
  const hist = [z('cykl', '2026-02-10', { od: '2026-01-01' }), z('cykl', '2026-03-22', { od: '2026-02-10' }), z('zakup', '2026-03-22'), z('otwarte', '2026-03-22')];
  s = P.policz(karma(), hist, '2026-03-23');
  ok('4. historia poprawia dawkę: 40 dni zamiast 48', [s.naIle, P.opisZrodla(s)], [40, 'na podstawie 2 ostatnich cykli']);
  ok('4. historia po podwojeniu dawki: 20 dni', P.policz(karma({ od: '2026-03-22', dawka: 500 }), hist, '2026-03-23').naIle, 20);
  ok('4. historia po zmianie worka na 6 kg: 20 dni', P.policz(karma({ od: '2026-03-22', wielkosc: 6 }), hist, '2026-03-23').naIle, 20);

  // ── Scenariusz 5: „Skończyło się” wcześniej
  s = P.policz(czas(56), [...kr, z('koniec', '2027-01-20')], '2027-01-22');
  ok('5. cykl z prawdziwą datą', [s.cykle, s.skonczone, s.status, s.dni], [[{ od: '2026-12-10', do: '2027-01-20', sztuk: 1, pewny: true }], true, 'kup', -2]);
  s = P.policz(czas(56), [...kr, z('koniec', '2027-01-19'), z('zakup', '2027-01-20'), z('koniec', '2027-03-01'), z('zakup', '2027-03-02')], '2027-03-02');
  ok('5. dwa krótsze cykle skracają prognozę', [s.naIle, P.opisZrodla(s), s.koniec], [40, 'na podstawie 2 ostatnich cykli', '2027-04-11']);
  s = P.policz(karma(), [...k1, z('koniec', '2027-01-08')], '2027-01-09');
  ok('5. przy zapasie rusza następne i pyta', [s.prosba, s.zapas, s.cykle[0].pewny], [{ data: '2027-01-08' }, 0, true]);
  s = P.policz(karma(), [...k1, z('koniec', '2027-01-08'), z('trwa', '2027-01-09')], '2027-01-09');
  ok('5. „Jeszcze nie” po „Skończyło się”', [s.prosba, s.zapas, s.otwarteOd, s.status], [null, 1, null, 'ok']);
  s = P.policz(karma(), [...k1, z('koniec', '2027-01-18')], '2027-01-18');
  ok('5. „Skończyło się” w dniu przewidywanego końca', [s.otwarteOd, s.zapas, s.nauka.length, s.nauka[0].dni], ['2027-01-18', 0, 1, 48]);

  // ── Wcześniejszy zakup produktu bez zapasu (ustalenie 2)
  s = P.policz(czas(56), [...kr, z('zakup', '2027-01-28')], '2027-01-28');
  ok('6. nowe liczy się od końca starego', [s.koniec, s.status, s.nauka.length, s.prosba], ['2027-04-01', 'ok', 0, null]);
  s = P.policz(czas(56), [...kr, z('zakup', '2027-01-28', { stareKoniec: true })], '2027-01-28');
  ok('6. „Stare już się skończyło”', [s.koniec, s.nauka[0].dni], ['2027-03-25', 49]);
  // Dwa lata kupowania zawsze w dniu przypomnienia nie mogą skracać prognozy.
  const zawsze = [z('zakup', '2026-12-10')];
  let zakupow = 0;
  for (let d = '2026-12-11'; d < '2028-12-10'; d = P.dodaj(d, 1)) if (P.policz(czas(56), zawsze, d).status === 'kup') { zawsze.push(z('zakup', d)); zakupow++; }
  s = P.policz(czas(56), zawsze, '2028-12-10');
  ok('6. po 2 latach prognoza się nie skurczyła', [s.naIle, zakupow], [56, 13]);
  s = P.policz(czas(56), [z('zakup', '2026-01-01'), z('zakup', '2026-02-20'), z('koniec', '2026-04-11')], '2026-04-11');
  ok('6. „Skończyło się” uczy średniej z obu opakowań', [s.nauka.length, s.nauka[0].dni / s.nauka[0].sztuk], [1, 50]);
  s = P.policz(czas(56), [z('zakup', '2026-12-10', { ile: 2 })], '2026-12-10');
  ok('6. dwa opakowania naraz', s.koniec, '2027-04-01');
  s = P.policz(czas(56), [z('zakup', '2026-12-10'), z('zakup', '2027-02-10')], '2027-02-10');
  ok('6. zakup po terminie zamyka cykl', [s.otwarteOd, s.nauka[0].dni], ['2027-02-10', 62]);

  // ── Przypadki brzegowe
  s = P.policz(czas(56), [], '2026-12-28');
  ok('7. produkt bez zdarzeń', wyb(s, 'status', 'dni', 'prosba'), ['nieznany', null, null]);
  s = P.policz(karma(), [z('zakup', '2026-12-01', { ile: 2 })], '2026-12-28');
  ok('7. kupione, ale nieotwarte', [s.zapas, s.otwarteOd, s.dni, s.status], [2, null, 96, 'ok']);
  s = P.policz(karma(), [...k4, z('zakup', '2027-01-20')], '2027-01-20');
  ok('7. zakup karmy po terminie otwiera od dnia zakupu', [s.prosba, s.zapas], [{ data: '2027-01-20' }, 0]);
  s = P.policz(karma(), [...k1, z('stan', '2026-12-10', { zapas: 3 })], '2026-12-10');
  ok('7. poprawiony zapas', s.zapas, 3);
  ok('7. zmiana czasu nie przesuwa dat', [P.dodaj('2026-10-24', 2), P.dodaj('2027-03-27', 2), P.roznica('2026-10-24', '2026-10-26')], ['2026-10-26', '2027-03-29', 2]);
  s = P.policz(czas(56), [z('zakup', '2026-12-10', { usun: 1 }), z('zakup', '2027-05-01')], '2026-12-28');
  ok('7. usunięte i przyszłe zdarzenia pomijane', s.status, 'nieznany');
  s = P.policz(czas(5, { naZapas: true }), [z('zakup', '2026-12-01', { ile: 3 }), z('otwarte', '2026-12-01')], '2026-12-28');
  ok('7. krótki cykl: kilka otwarć pod rząd', [s.otwarteOd, s.zapas, s.dni], ['2026-12-11', 0, -12]);
  // Zmiana produktu na „na zapas” nie może zepsuć wcześniejszych zakupów.
  const zm = { przypomnij: 7, parametry: [{ od: '', tryb: 'czas', szacunek: 56 }, { od: '2026-12-20', tryb: 'czas', szacunek: 56, naZapas: true }] };
  s = P.policz(zm, [z('zakup', '2026-12-10'), z('zakup', '2026-12-22')], '2026-12-28');
  ok('7. przełączenie na zapas', [s.otwarteOd, s.zapas], ['2026-12-10', 1]);
  // Szacunek poprawiony, gdy opakowanie trwa dłużej.
  s = P.policz({ przypomnij: 7, parametry: [{ od: '', tryb: 'czas', szacunek: 56 }, { od: '2027-02-10', tryb: 'czas', szacunek: 80 }] }, kr, '2027-02-10');
  ok('7. poprawiony szacunek działa też na otwarte opakowanie', s.koniec, '2027-02-28');

  // ── Historia dopisana do produktu, który już ma wpisy
  const h = (data, reszta) => z('zakup', data, { hist: true, ...reszta });
  s = P.policz(czas(90), [z('otwarte', '2026-12-05'), h('2026-08-01'), h('2026-09-29'), h('2026-11-29')], '2026-12-28');
  ok('8. otwarte 6 dni po zakupie to nie cykl 6-dniowy', [s.nauka.map(x => x.dni), s.otwarteOd, s.naIle, s.zapas], [[59, 61], '2026-12-05', 60, 0]);
  s = P.policz(czas(90), [z('otwarte', '2026-11-29'), h('2026-08-01'), h('2026-09-29'), h('2026-11-29')], '2026-12-28');
  ok('8. zakup i otwarcie tego samego dnia', [s.nauka.map(x => x.dni), s.otwarteOd, s.zapas, s.koniec], [[59, 61], '2026-11-29', 0, '2027-01-28']);
  s = P.policz(czas(60), [z('otwarte', '2026-12-05'), h('2026-08-01'), h('2026-09-29'), h('2026-12-10')], '2026-12-28');
  ok('8. zakup zaraz po otwarciu to następne opakowanie', [s.nauka.map(x => x.dni), s.otwarteOd, s.zapas], [[59], '2026-12-05', 1]);
  s = P.policz(czas(null), [h('2026-06-01'), h('2026-07-31'), h('2026-08-04'), h('2026-11-28')], '2026-12-28');
  ok('8. dokupione po 4 dniach nie skraca prognozy', [s.nauka.map(x => x.dni / x.sztuk), s.naIle], [[60, 60], 60]);
  s = P.policz(czas(null), [h('2026-08-01'), h('2026-08-01'), h('2026-11-29')], '2026-12-28');
  ok('8. dwa zakupy jednego dnia', s.nauka.map(x => [x.dni, x.sztuk]), [[120, 2]]);
  s = P.policz(czas(null), [h('2026-08-01', { ile: 2 }), h('2026-11-29', { ile: 2 })], '2026-12-28');
  ok('8. po 2 sztuki w zamówieniu', [s.naIle, s.koniec], [60, '2027-03-29']);
  s = P.policz(karma(), [h('2026-08-01'), h('2026-09-18'), h('2026-11-05', { ile: 2 })], '2026-11-20');
  ok('8. na zapas: druga sztuka leży', [s.otwarteOd, s.zapas, s.koniecOtwartego], ['2026-11-05', 1, '2026-12-23']);
  s = P.policz(karma(), [h('2026-11-01', { ile: 2 }), z('otwarte', '2026-11-05')], '2026-11-20');
  ok('8. na zapas: otwarte 4 dni po zakupie', [s.nauka.length, s.otwarteOd, s.zapas], [0, '2026-11-05', 1]);
  s = P.policz(karma(), [h('2026-11-01', { ile: 2 }), z('otwarte', '2026-12-20')], '2026-12-28');
  ok('8. na zapas: otwarte 49 dni po zakupie to druga sztuka', [s.nauka.map(x => x.dni), s.otwarteOd, s.zapas, s.prosba], [[49], '2026-12-20', 0, null]);
  s = P.policz(karma(), [...k1, h('2026-09-01'), h('2026-10-15')], '2026-12-02');
  ok('8. historia sprzed prawdziwych wpisów', [s.nauka.map(x => x.dni), s.otwarteOd, s.zapas], [[44, 47], '2026-12-01', 1]);
  s = P.policz(czas(90), [...kr, z('cykl', '2026-10-01', { od: '2026-08-01' }), z('cykl', '2026-12-08', { od: '2026-10-03' })], '2026-12-28');
  ok('8. pary dat dopisane później', [s.naIle, s.otwarteOd, s.nauka.length], [64, '2026-12-10', 2]);
  s = P.policz(czas(56), [h('2026-10-01'), z('zakup', '2026-11-20')], '2026-11-20');
  ok('8. prawdziwy wcześniejszy zakup po historii', [s.otwarteOd, s.zapas, s.nauka.length], ['2026-10-01', 1, 0]);

  // ── Zużycie na tydzień i miesiąc
  const tabl = (dawka, okres, reszta) => ({ przypomnij: 7, parametry: [{ od: '', tryb: 'dawka', wielkosc: 100, jednostka: 'tabletki', dawka, jednostkaDawki: 'tabletki', okres, ...reszta }] });
  s = P.policz(tabl(2, 'tydzien'), [z('zakup', '2026-12-28')], '2026-12-28');
  ok('9. kofeina: 100 tabletek po 2 tygodniowo to 350 dni', [s.naIle, s.koniec, P.opisZrodla(s)], [350, '2027-12-13', 'z dawki']);
  ok('9. 2 opakowania kofeiny', P.policz(tabl(2, 'tydzien'), [z('zakup', '2026-12-28', { ile: 2 })], '2026-12-28').dni, 700);
  ok('9. 12 tabletek po 1 miesięcznie to rok', P.policz(tabl(1, 'miesiac', { wielkosc: 12 }), [z('zakup', '2026-12-28')], '2026-12-28').naIle, 365);
  ok('9. bez okresu nadal dziennie', P.policz(tabl(2), [z('zakup', '2026-12-28')], '2026-12-28').naIle, 50);
  const zmOkres = tabl(1); zmOkres.parametry.push({ ...zmOkres.parametry[0], od: '2026-12-11', dawka: 2, okres: 'tydzien' });
  ok('9. z 1 dziennie na 2 tygodniowo w trakcie: 10 dni + 90 tabletek', P.policz(zmOkres, [z('zakup', '2026-12-01')], '2026-12-28').naIle === 350 && P.policz(zmOkres, [z('zakup', '2026-12-01')], '2026-12-28').koniec, P.dodaj('2026-12-01', 10 + 315));

  // ── „Od kiedy używasz” po zakupie, wpisane przy dodawaniu produktu
  s = P.policz(czas(30), [z('zakup', '2026-12-01', { ile: 3 }), z('otwarte', '2026-12-10', { obecne: true })], '2026-12-28');
  ok('10. zaczęte 9 dni po zakupie: nie jest to cykl, zostają 3', [s.nauka.length, s.otwarteOd, s.koniec], [0, '2026-12-10', '2027-03-10']);
  s = P.policz(czas(30), [z('zakup', '2026-10-01', { ile: 3 }), z('otwarte', '2026-12-01', { obecne: true })], '2026-12-28');
  ok('10. kupione 3 dwa miesiące temu, używam ostatniego', [s.nauka.length, s.koniec], [0, '2026-12-31']);
  s = P.policz(czas(30), [z('zakup', '2026-12-28', { ile: 3 }), z('otwarte', '2026-12-10', { obecne: true })], '2026-12-28');
  ok('10. nowe czekają, aż skończy się stare', [s.otwarteOd, s.zapas, s.koniec], ['2026-12-10', 3, '2027-04-09']);

  return w;
}
