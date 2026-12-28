// Szablony, które same zabezpieczają tekst wstawiany do strony.
const zam = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const fmt = v => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(fmt).join('')
  : v.__html !== undefined ? v.__html : String(v).replace(/[&<>"']/g, z => zam[z]));
export const html = (cz, ...w) => ({ __html: cz.reduce((o, s, i) => o + s + (i < w.length ? fmt(w[i]) : ''), '') });
export const wstaw = (el, h) => { el.innerHTML = fmt(h); };

const rys = {
  wstecz: '<path d="M15 5l-7 7 7 7"/>',
  wdol: '<path d="m6 9.5 6 6 6-6"/>',
  ptaszek: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  olowek: '<path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z"/>',
  koszyk: '<path d="M3.5 5h2.6l2 10.5h9.4l2-7.5H7"/><circle cx="9.5" cy="19" r="1.2"/><circle cx="16.5" cy="19" r="1.2"/>',
  metka: '<path d="M4 4.5h7.5l8 8-7 7-8.5-8.5z"/><path d="M8.2 8.7h.1"/>',
  krzyzyk: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  kosz: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',
};
export const ik = n => html`<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${{ __html: rys[n] }}</svg>`;
