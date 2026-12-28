// Zdjęcia produktów, tylko do podglądu. Są zmniejszane tak, żeby zmieściły się w jednej komórce Arkusza (50 000 znaków).
import { S } from './dane.js';

const LIMIT = 44000;
const PROBY = [[720, 0.72], [640, 0.66], [560, 0.6], [480, 0.55], [400, 0.5], [320, 0.45], [240, 0.4]];

/** Zdjęcie z aparatu → mały obraz jako tekst. Przerysowanie usuwa też dane ukryte w pliku, np. miejsce zrobienia zdjęcia. */
export async function zmniejsz(plik) {
  const obraz = await createImageBitmap(plik);
  try {
    for (const [bok, jakosc] of PROBY) {
      const s = Math.min(1, bok / Math.max(obraz.width, obraz.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(obraz.width * s)), height: Math.max(1, Math.round(obraz.height * s)) });
      const p = c.getContext('2d');
      p.fillStyle = '#fff'; p.fillRect(0, 0, c.width, c.height);
      p.drawImage(obraz, 0, 0, c.width, c.height);
      let d = c.toDataURL('image/webp', jakosc);
      if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', jakosc);
      if (d.length <= LIMIT) return d;
    }
  } finally { obraz.close(); }
  throw new Error('Zdjęcia nie da się zmniejszyć.');
}

export const idZdjecia = pid => `zdjecie-${pid}`;

const adresy = new Map(); // id → { zm, url }
/** Krótki adres obrazka z pamięci telefonu, żeby lista nie przepisywała całych zdjęć przy każdym rysowaniu. */
export function adresZdjecia(pid) {
  const id = idZdjecia(pid), z = S.rek.get(id), jest = adresy.get(id);
  if (jest && jest.zm === z?.zm) return jest.url;
  if (jest) { URL.revokeObjectURL(jest.url); adresy.delete(id); }
  const m = !z?.usun && /^data:(image\/(?:webp|jpeg));base64,([\w+/=]+)$/.exec(z?.dane ?? '');
  if (!m) return null;
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] }));
  adresy.set(id, { zm: z.zm, url });
  return url;
}
