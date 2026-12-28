// @ts-check
/**
 * Logowanie: e-mail + hasło. Kod z aplikacji (TOTP) usunięty w 0.11.0 razem z wymogiem w bazie (migracja 0009).
 * Wylogowanie po nieaktywności — limity sesji Supabase są tylko w planie Pro, więc pilnuje tego aplikacja.
 * Dostęp do danych pilnuje baza (RLS: każdy widzi tylko swoje wiersze), ten moduł tylko prowadzi użytkownika.
 */
import { SUPABASE_URL, SUPABASE_KLUCZ_PUBLIKOWALNY } from './konfiguracja.js';
import { $, pokazBlad } from './utils.js';

/** Po tylu minutach bez dotknięcia aplikacji trzeba zalogować się ponownie. */
export const LIMIT_NIEAKTYWNOSCI_MIN = 30;
const KLUCZ_AKTYWNOSCI = 'dziennik:ostatniaAktywnosc';

/** @type {any} */
export let klient = null;
export const skonfigurowano = Boolean(SUPABASE_URL && SUPABASE_KLUCZ_PUBLIKOWALNY && /** @type {any} */ (globalThis).supabase);
/** Zdarzenia: 'zalogowano' (detail: użytkownik), 'wylogowano'. */
export const zdarzeniaAuth = new EventTarget();

/** @type {any} */ let uzytkownik = null;

export const biezacyUzytkownik = () => uzytkownik;

function utworzKlienta() {
  if (!klient && skonfigurowano) {
    klient = /** @type {any} */ (globalThis).supabase.createClient(SUPABASE_URL, SUPABASE_KLUCZ_PUBLIKOWALNY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'dziennik-auth' },
    });
  }
  return klient;
}

// ---------- Nieaktywność ----------
const czytajAktywnosc = () => { try { return Number(localStorage.getItem(KLUCZ_AKTYWNOSCI)) || 0; } catch { return 0; } };
let ostatniZapis = 0;
function zarejestrujAktywnosc() {
  const teraz = Date.now();
  if (teraz - ostatniZapis < 15000) return;
  ostatniZapis = teraz;
  try { localStorage.setItem(KLUCZ_AKTYWNOSCI, String(teraz)); } catch { /* tryb prywatny: tylko w pamięci */ }
}
const przekroczono = () => {
  const ost = czytajAktywnosc();
  return ost > 0 && Date.now() - ost > LIMIT_NIEAKTYWNOSCI_MIN * 60000;
};
function pilnujNieaktywnosci() {
  for (const z of ['pointerdown', 'keydown', 'scroll', 'touchstart']) window.addEventListener(z, zarejestrujAktywnosc, { passive: true });
  const sprawdz = () => { if (uzytkownik && przekroczono()) wyloguj(`Wylogowano po ${LIMIT_NIEAKTYWNOSCI_MIN} minutach bez aktywności.`); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sprawdz(); });
  setInterval(sprawdz, 60000);
}

// ---------- Ekran logowania ----------
const ekran = () => $('#logowanie');
function pokazEkran(powod = '') {
  document.body.classList.add('zablokowane');
  ekran().hidden = false;
  $('#log-powod').textContent = powod || 'Zaloguj się, aby zobaczyć swoje wpisy.';
  pokazBlad($('#log-blad'), '');
}
function przygotujFormularz() {
  /** @type {HTMLInputElement} */ ($('#log-haslo')).value = '';
  /** @type {HTMLInputElement} */ ($('#log-email')).focus();
}

function komunikatBledu(/** @type {any} */ e) {
  const t = String(e?.message ?? e ?? '');
  if (!navigator.onLine) return 'Brak internetu. Logowanie wymaga połączenia.';
  if (/failed to fetch|network/i.test(t)) return 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.';
  if (/invalid login credentials/i.test(t)) return 'Nieprawidłowy e-mail lub hasło.';
  if (/rate limit|too many/i.test(t)) return 'Zbyt wiele prób. Odczekaj kilka minut.';
  return `Nie udało się: ${t}`;
}

async function zakoncz() {
  const { data } = await klient.auth.getSession();
  uzytkownik = data.session?.user ?? null;
  if (!uzytkownik) { pokazEkran(); przygotujFormularz(); return; }
  ostatniZapis = 0;
  zarejestrujAktywnosc();
  ekran().hidden = true;
  document.body.classList.remove('zablokowane');
  zdarzeniaAuth.dispatchEvent(new CustomEvent('zalogowano', { detail: uzytkownik }));
}

function podlaczFormularze() {
  $('#log-form-haslo').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = /** @type {HTMLInputElement} */ ($('#log-email')).value.trim();
    const haslo = /** @type {HTMLInputElement} */ ($('#log-haslo')).value;
    if (!email || !haslo) { pokazBlad($('#log-blad'), 'Podaj e-mail i hasło.'); return; }
    pokazBlad($('#log-blad'), '');
    try {
      const { error } = await klient.auth.signInWithPassword({ email, password: haslo });
      if (error) throw error;
      await zakoncz();
    } catch (err) { pokazBlad($('#log-blad'), komunikatBledu(err)); }
  });
}

/** Wylogowanie (ręczne albo po nieaktywności). Dane lokalne zostają, ale są zasłonięte ekranem logowania. */
export async function wyloguj(powod = '') {
  uzytkownik = null;
  try { localStorage.removeItem(KLUCZ_AKTYWNOSCI); } catch { /* brak */ }
  await klient?.auth.signOut({ scope: 'local' }).catch(() => {});
  zdarzeniaAuth.dispatchEvent(new Event('wylogowano'));
  pokazEkran(powod);
  przygotujFormularz();
}

/**
 * Start: przywraca sesję albo pokazuje ekran logowania. Zwraca obietnicę rozwiązywaną po zalogowaniu.
 * @returns {Promise<any>}
 */
export async function zainicjujLogowanie() {
  utworzKlienta();
  podlaczFormularze();
  pilnujNieaktywnosci();
  const zalogowany = new Promise((resolve) => zdarzeniaAuth.addEventListener('zalogowano', (e) => resolve(/** @type {CustomEvent} */ (e).detail), { once: true }));

  if (przekroczono()) await klient.auth.signOut({ scope: 'local' }).catch(() => {});
  const { data } = await klient.auth.getSession();
  if (data.session) {
    await zakoncz();
  } else {
    pokazEkran(przekroczono() ? `Wylogowano po ${LIMIT_NIEAKTYWNOSCI_MIN} minutach bez aktywności.` : '');
    przygotujFormularz();
  }
  return zalogowany;
}
