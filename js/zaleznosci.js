// @ts-check
/** Liczenie zależności w Web Workerze, a gdy Worker niedostępny (stara przeglądarka, błąd) — w głównym wątku. */
import { analizujZaleznosci } from './korelacje.js';

/** @type {Worker|null} */
let worker = null;
let licznik = 0;
/** @type {Map<number, { ok: (w: any) => void, zle: (e: Error) => void }>} */
const czekajace = new Map();

function pobierzWorkera() {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('./zaleznosci-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const c = czekajace.get(e.data.id);
      if (!c) return;
      czekajace.delete(e.data.id);
      if (e.data.blad) c.zle(new Error(e.data.blad)); else c.ok(e.data.wynik);
    };
    worker.onerror = () => {
      for (const c of czekajace.values()) c.zle(new Error('Worker przerwał pracę'));
      czekajace.clear();
      worker?.terminate();
      worker = null;
    };
    return worker;
  } catch {
    return null;
  }
}

/**
 * Jak analizujZaleznosci, ale asynchronicznie i poza głównym wątkiem.
 * @param {Parameters<typeof analizujZaleznosci>[0]} dane
 * @returns {Promise<ReturnType<typeof analizujZaleznosci>>}
 */
export function liczZaleznosci(dane) {
  const w = pobierzWorkera();
  if (!w) return Promise.resolve(analizujZaleznosci(dane));
  const id = ++licznik;
  return new Promise((ok, zle) => {
    czekajace.set(id, { ok, zle });
    w.postMessage({ id, dane });
  }).catch(() => analizujZaleznosci(dane));
}
