// Wspólne narzędzia testów ekranów: klikanie, wypełnianie pól, czysty podgląd.
export const cz = ms => new Promise(r => setTimeout(r, ms));
export const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];

export async function klik(s, ms = 60) {
  const e = typeof s === 'string' ? q(s) : s;
  if (!e) throw new Error(`Brak ${s}`);
  const zamkniecie = e.closest('#okno') && e.type !== 'button' ? new Promise((r, zle) => { q('#okno').addEventListener('close', r, { once: true }); setTimeout(() => zle(new Error('Okno się nie zamknęło')), 5000); }) : null;
  e.click();
  // Gdy panel przeglądarki jest schowany, Chrome zamyka okno, ale nie wysyła zdarzenia „close”.
  if (zamkniecie && !await Promise.race([zamkniecie.then(() => true, () => true), cz(400)]) && !q('#okno').open) q('#okno').dispatchEvent(new Event('close'));
  await zamkniecie; await cz(ms);
}
export const idz = async h => { location.hash = h; await cz(80); };
export const wpisz = (form, dane) => Object.entries(dane).forEach(([k, v]) => {
  const e = form.elements[k];
  if (e.type === 'checkbox') e.checked = v; else e.value = v;
  (e.length && !e.tagName ? e[0] : e).dispatchEvent(new Event('input', { bubbles: true }));
});
export const dymek = t => { const b = qa('#dymek button').find(x => x.textContent === t); if (!b) throw new Error(`Brak w dymku: ${t}`); return b; };
export const karta = nazwa => qa('.karta').find(k => k.querySelector('strong')?.textContent === nazwa);
export const dzien = async d => { globalThis.__dzis = d; await idz('#/ustawienia'); await idz('#/'); };

/** Wyniki testów: ok(nazwa, jest, ma) porównuje i dopisuje linię. */
export function wyniki() {
  const w = [];
  const ok = (n, jest, ma) => { const z = JSON.stringify(jest) === JSON.stringify(ma); w.push(`${z ? 'OK  ' : 'BŁĄD'} ${n}${z ? '' : ` – jest ${JSON.stringify(jest)}, miało być ${JSON.stringify(ma)}`}`); };
  return { w, ok };
}

/** Czyści dane podglądu. Działa tylko na localhost. */
export async function czystyPodglad(D, Y) {
  if (location.hostname !== 'localhost') throw new Error('Tylko na localhost');
  await Y.rozlacz(); D.S.rek.clear(); D.S.kolejka.clear();
  await new Promise(r => { const o = indexedDB.open('zakupy-cykliczne'); o.onsuccess = () => { const t = o.result.transaction(['rekordy', 'kolejka'], 'readwrite'); t.objectStore('rekordy').clear(); t.objectStore('kolejka').clear(); t.oncomplete = r; }; });
}
