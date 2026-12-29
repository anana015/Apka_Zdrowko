// @ts-check
/**
 * Eksport i import danych (specyfikacja, sekcja 4.9).
 * Funkcje formatujące są czyste i testowane; pobieranie pliku dotyka DOM.
 */

export const FORMAT = 'dziennik-zdrowia';
export const WERSJA_FORMATU = 1;

/** Kolumny jak w schemacie PostgreSQL (sekcja 7), bez user_id. */
export const KOLUMNY = Object.freeze({
  daily_entries: ['id', 'entry_date', 'sleep_start', 'sleep_end', 'sleep_hours', 'sleep_quality', 'awakenings', 'mood', 'energy', 'stress', 'tags', 'note', 'created_at', 'updated_at'],
  symptom_episodes: ['id', 'kind', 'custom_name', 'started_at', 'ended_at', 'intensity', 'location', 'temperature', 'features', 'triggers', 'relief', 'note', 'created_at', 'updated_at'],
  medications: ['id', 'name', 'kind', 'dose_text', 'schedule', 'start_date', 'end_date', 'active', 'note', 'created_at', 'updated_at'],
  medication_intakes: ['id', 'medication_id', 'taken_at', 'scheduled_time', 'dose_text', 'reason', 'episode_id', 'helped', 'created_at', 'updated_at'],
  lab_results: ['id', 'taken_on', 'test_name', 'value', 'comparator', 'unit', 'ref_low', 'ref_high', 'lab_name', 'document_id', 'note', 'created_at', 'updated_at'],
  goals: ['id', 'year', 'title', 'area', 'top', 'description', 'status', 'progress_mode', 'progress_manual', 'metric', 'metric_target', 'deadline', 'done_at', 'created_at', 'updated_at'],
  milestones: ['id', 'goal_id', 'title', 'due_date', 'done_at', 'sort', 'created_at', 'updated_at'],
  projects: ['id', 'goal_id', 'title', 'start_date', 'end_date', 'created_at', 'updated_at'],
  habits: ['id', 'name', 'icon', 'color', 'frequency', 'target', 'unit', 'cue', 'goal_id', 'special', 'active', 'sort', 'start_date', 'created_at', 'updated_at'],
  habit_logs: ['id', 'habit_id', 'log_date', 'value', 'skipped', 'created_at', 'updated_at'],
  tasks: ['id', 'title', 'due_date', 'due_time', 'duration_min', 'done_at', 'goal_id', 'note', 'created_at', 'updated_at'],
  vision_items: ['id', 'kind', 'title', 'body', 'author', 'storage_path', 'area', 'goal_id', 'color', 'sort', 'created_at', 'updated_at'],
  books: ['id', 'title', 'author', 'status', 'format', 'pages_total', 'pages_read', 'started_on', 'finished_on', 'rating', 'color', 'note', 'cover_path', 'url', 'description', 'history', 'series', 'series_no', 'genre', 'created_at', 'updated_at'],
  book_quotes: ['id', 'book_id', 'body', 'page', 'comment', 'created_at', 'updated_at'],
  gratitude_entries: ['id', 'entry_date', 'items', 'prompt', 'created_at', 'updated_at'],
  weight_entries: ['id', 'measured_on', 'weight_kg', 'note', 'created_at', 'updated_at'],
  reviews: ['id', 'kind', 'period_start', 'answers', 'created_at', 'updated_at'],
});

/** @typedef {keyof typeof KOLUMNY} Tabela */
export const TABELE_EKSPORTU = /** @type {Tabela[]} */ (Object.keys(KOLUMNY));

/**
 * @param {Record<string, any[]>} dane @param {Record<string, any>} meta @param {Date} [kiedy]
 */
export function zbudujEksport(dane, meta, kiedy = new Date()) {
  /** @type {Record<string, any[]>} */
  const tabele = {};
  for (const t of TABELE_EKSPORTU) tabele[t] = dane[t] ?? [];
  return { format: FORMAT, wersja: WERSJA_FORMATU, eksportowano: kiedy.toISOString(), dane: tabele, meta };
}

/** Pola, bez których widoki i synchronizacja nie działają. */
const WYMAGANE = Object.freeze({
  daily_entries: { entry_date: /^\d{4}-\d{2}-\d{2}$/ },
  symptom_episodes: { kind: /^(headache|migraine|back|pelvic|herpes|infection|other)$/, started_at: /^\d{4}-\d{2}-\d{2}T/ },
  medications: { name: /\S/, kind: /^(medication|supplement)$/ },
  medication_intakes: { medication_id: /\S/, taken_at: /^\d{4}-\d{2}-\d{2}T/ },
  lab_results: { test_name: /\S/, taken_on: /^\d{4}-\d{2}-\d{2}$/ },
  goals: { title: /\S/, area: /^[a-z]+$/ },
  milestones: { goal_id: /\S/, title: /\S/ },
  projects: { title: /\S/, start_date: /^\d{4}-\d{2}-\d{2}$/, end_date: /^\d{4}-\d{2}-\d{2}$/ },
  habits: { name: /\S/ },
  habit_logs: { habit_id: /\S/, log_date: /^\d{4}-\d{2}-\d{2}$/ },
  tasks: { title: /\S/ },
  vision_items: { kind: /^(image|quote|word)$/ },
  books: { title: /\S/, status: /^(want|reading|done|dropped)$/ },
  book_quotes: { book_id: /\S/, body: /\S/ },
  gratitude_entries: { entry_date: /^\d{4}-\d{2}-\d{2}$/ },
  weight_entries: { measured_on: /^\d{4}-\d{2}-\d{2}$/ },
  reviews: { kind: /^(week|quarter|wheel)$/, period_start: /^\d{4}-\d{2}-\d{2}$/ },
});

/**
 * Sprawdza plik importu. Zwraca dane albo czytelny błąd.
 * @param {unknown} obj
 * `tabele`: tabele obecne w pliku. Starsza kopia (np. sprzed celów i nawyków) nie kasuje danych, których nie zawiera.
 * @returns {{ ok: true, dane: Record<string, any[]>, meta: Record<string, any>, tabele: string[] } | { ok: false, blad: string }}
 */
export function sprawdzImport(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, blad: 'Plik nie zawiera danych JSON.' };
  const o = /** @type {any} */ (obj);
  if (o.format !== FORMAT) return { ok: false, blad: 'To nie jest kopia z Dziennika zdrowia.' };
  if (typeof o.wersja !== 'number' || o.wersja > WERSJA_FORMATU) {
    return { ok: false, blad: 'Kopia pochodzi z nowszej wersji aplikacji. Zaktualizuj aplikację.' };
  }
  if (!o.dane || typeof o.dane !== 'object') return { ok: false, blad: 'W pliku brakuje sekcji z danymi.' };
  /** @type {Record<string, any[]>} */
  const dane = {};
  for (const t of TABELE_EKSPORTU) {
    const wiersze = o.dane[t] ?? [];
    if (!Array.isArray(wiersze)) return { ok: false, blad: `Tabela ${t} ma niepoprawny format.` };
    for (const w of wiersze) {
      if (!w || typeof w !== 'object' || typeof w.id !== 'string') {
        return { ok: false, blad: `W tabeli ${t} jest wiersz bez identyfikatora.` };
      }
    }
    for (const [pole, wzor] of Object.entries(WYMAGANE[t])) {
      const zly = wiersze.findIndex((w) => typeof w[pole] !== 'string' || !wzor.test(w[pole]));
      if (zly >= 0) return { ok: false, blad: `Tabela ${t}, wiersz ${zly + 1}: brakuje pola „${pole}” albo ma zły format.` };
    }
    if (t === 'daily_entries' && new Set(wiersze.map((w) => w.entry_date)).size !== wiersze.length) {
      return { ok: false, blad: 'W pliku są dwa wpisy z tego samego dnia.' };
    }
    dane[t] = wiersze;
  }
  return { ok: true, dane, meta: o.meta && typeof o.meta === 'object' ? o.meta : {}, tabele: TABELE_EKSPORTU.filter((t) => Array.isArray(o.dane[t])) };
}

/** Pole CSV (separator „;”, przecinek dziesiętny — wygodne w polskim Excelu). @param {unknown} v */
export function poleCSV(v) {
  if (v == null) return '';
  let t;
  if (typeof v === 'number') t = String(v).replace('.', ',');
  else if (typeof v === 'boolean') t = v ? 'tak' : 'nie';
  else if (Array.isArray(v)) t = v.join(', ');
  else if (typeof v === 'object') t = JSON.stringify(v);
  else t = String(v);
  // Ochrona przed wstrzyknięciem formuł przy otwieraniu w arkuszu.
  if (typeof v === 'string' && /^[=+@\t\r]/.test(t)) t = `'${t}`;
  if (/[";\n\r]/.test(t) || /^\s|\s$/.test(t)) t = `"${t.replace(/"/g, '""')}"`;
  return t;
}

/** @param {Record<string, any>[]} wiersze @param {readonly string[]} kolumny */
export function doCSV(wiersze, kolumny) {
  const linie = [kolumny.join(';'), ...wiersze.map((w) => kolumny.map((k) => poleCSV(w[k])).join(';'))];
  return `\uFEFF${linie.join('\r\n')}\r\n`;
}

/** Pobranie pliku w przeglądarce. @param {string} nazwa @param {string} tresc @param {string} mime */
export function pobierzPlik(nazwa, tresc, mime) {
  const url = URL.createObjectURL(new Blob([tresc], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nazwa;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
