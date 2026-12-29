// @ts-check
/**
 * Web Worker: liczenie zależności (testy permutacyjne, bootstrap) poza głównym wątkiem, żeby przy rocznej historii
 * interfejs nie zamierał na kilka sekund (audyt 0.17.0). Dane przychodzą jako kopia; wynik to zwykły obiekt.
 */
import { analizujZaleznosci } from './korelacje.js';

self.onmessage = (/** @type {MessageEvent} */ e) => {
  const { id, dane } = e.data;
  try {
    self.postMessage({ id, wynik: analizujZaleznosci(dane) });
  } catch (blad) {
    self.postMessage({ id, blad: String(/** @type {any} */ (blad)?.message ?? blad) });
  }
};
