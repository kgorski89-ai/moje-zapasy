// Stałe aplikacji. Klucza dostępu i adresu skryptu tu NIE ma: są tylko w pamięci telefonu.
export const WERSJA = '0.3.2';
// Ceneo nie znajduje niczego po samym kodzie EAN (sprawdzone 28.12.2026), dlatego szukamy po nazwie.
export const adresCeneo = nazwa => 'https://www.ceneo.pl/;szukaj-' + nazwa.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map(encodeURIComponent).join('+');
export const KATEGORIE = [
  { id: 'pies', nazwa: 'Pies' }, { id: 'suplementy', nazwa: 'Suplementy' }, { id: 'sport', nazwa: 'Sport' },
  { id: 'ekspres', nazwa: 'Ekspres' }, { id: 'chemia', nazwa: 'Chemia' }, { id: 'inne', nazwa: 'Inne' },
];
export const JEDNOSTKI = ['g', 'kg', 'ml', 'l', 'szt.', 'tabletki', 'porcje'];
// Na jaki czas jest wpisana dawka. „dzien” zapisujemy jako brak wartości, tak jak w produktach sprzed wersji 0.3.2.
export const OKRESY = [{ id: 'dzien', nazwa: 'dziennie' }, { id: 'tydzien', nazwa: 'tygodniowo' }, { id: 'miesiac', nazwa: 'miesięcznie' }];
export const okresSlownie = okres => OKRESY.find(o => o.id === (okres ?? 'dzien')).nazwa;
