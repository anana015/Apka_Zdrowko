// Funkcja Supabase „ksiazka-z-linku” (Mój rok 0.22.0: także seria, tom i gatunek).
// Dostaje link do książki w Lubimyczytać, pobiera stronę i zwraca: tytuł, autora, liczbę stron, opis i okładkę (base64).
// Przeglądarka nie może pobrać tej strony sama (CORS), dlatego robi to serwer. Tylko adresy lubimyczytac.pl.
// Gdy Lubimyczytać odrzuci zapytanie albo strona nie ma opisu, funkcja szuka tej samej książki w Google Books
// (po tytule ze strony albo z adresu linku) i zwraca dane stamtąd, z informacją o źródle.
// Wdrożenie: panel Supabase → Edge Functions → Deploy a new function → Via Editor → nazwa: ksiazka-z-linku → wklej → Deploy.
// Od 0.19.3 funkcja sama sprawdza, czy wywołuje ją zalogowana osoba (pyta serwer logowania Supabase o sesję).
// Dzięki temu można WYŁĄCZYĆ „Verify JWT” w ustawieniach funkcji. Ten przełącznik odrzuca poprawne sesje
// w projektach na nowych kluczach podpisu (błąd 401 „Invalid JWT”), a bez niego i tak nikt niezalogowany nic nie pobierze.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const odpowiedz = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

const ENCJE: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', bdquo: '„', rdquo: '”', ldquo: '“', oacute: 'ó' };
function tekst(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENCJE[n.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
const meta = (html: string, nazwa: string) =>
  html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${nazwa}["'][^>]*content=["']([^"']*)["']`, 'i'))?.[1]
  ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${nazwa}["']`, 'i'))?.[1];

/**
 * Pełny opis, gdy nie ma znanego bloku: szukamy na stronie początku skróconego og:description
 * i bierzemy cały element, w którym stoi (akapity opisu).
 */
function blokZOpisem(html: string, skrot: string | undefined): string | undefined {
  const poczatek = tekst(skrot ?? '').replace(/\.{3}|…$/, '').slice(0, 40).trim();
  if (poczatek.length < 15) return undefined;
  const slowa = poczatek.split(/\s+/).slice(0, 5).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:\\s|&nbsp;|<[^>]+>)+');
  // Szukamy w treści strony (po <body>), a nie w meta w nagłówku, gdzie ten sam tekst stoi w atrybucie.
  const wzor = new RegExp(slowa, 'g');
  wzor.lastIndex = Math.max(0, html.search(/<body[\s>]/i));
  const m = wzor.exec(html);
  if (!m) return undefined;
  const start = html.lastIndexOf('<div', m.index);
  const koniec = html.indexOf('</div>', m.index);
  if (start < 0 || koniec < 0 || koniec - start > 20000) return undefined;
  return html.slice(html.indexOf('>', start) + 1, koniec);
}

/** Dane z JSON-LD (schema.org Book), jeśli strona je ma. */
function jsonLd(html: string): Record<string, any> {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const dane = JSON.parse(m[1].trim());
      const lista = Array.isArray(dane) ? dane : dane['@graph'] ?? [dane];
      const ksiazka = lista.find((x: any) => /Book/i.test(String(x?.['@type'])));
      if (ksiazka) return ksiazka;
    } catch { /* inny skrypt */ }
  }
  return {};
}

/** Klucz publiczny projektu do zapytania o sesję (stary anon albo nowy publishable). */
function kluczPubliczny(): string {
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  if (anon) return anon;
  try { return String(Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}'))[0] ?? ''); } catch { return ''; }
}

/** Czy zapytanie niesie ważną sesję zalogowanej osoby. Sprawdza ją serwer logowania Supabase (działa z każdym rodzajem kluczy). */
async function zalogowany(req: Request): Promise<boolean> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token || token.startsWith('sb_') || token.split('.').length !== 3) return false;
  try {
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: kluczPubliczny() } });
    return r.ok;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return odpowiedz({ blad: 'Tylko POST.' }, 405);
  if (!(await zalogowany(req))) return odpowiedz({ blad: 'Sesja wygasła albo brak zalogowania. Wyloguj się i zaloguj ponownie, potem spróbuj jeszcze raz.' }, 401);
  let adres: URL;
  try {
    adres = new URL(String((await req.json())?.url ?? ''));
  } catch {
    return odpowiedz({ blad: 'To nie jest poprawny link.' }, 400);
  }
  if (adres.protocol !== 'https:' || !/(^|\.)lubimyczytac\.pl$/.test(adres.hostname)) {
    return odpowiedz({ blad: 'Obsługiwane są tylko linki do lubimyczytac.pl.' }, 400);
  }
  const wynik = { tytul: '', autor: null as string | null, strony: null as number | null, opis: null as string | null, url: adres.toString(), okladkaUrl: '', zrodlo: 'lubimyczytac', uwaga: null as string | null,
    seria: null as string | null, tom: null as number | null, gatunek: null as string | null };
  try {
    const strona = await fetch(adres, { redirect: 'follow', headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'pl-PL,pl;q=0.9,en;q=0.6',
    } });
    if (!strona.ok) throw new Error(`Lubimyczytać odpowiada błędem ${strona.status}`);
    const html = await strona.text();
    const ld = jsonLd(html);
    // og:title ma postać „Tytuł | Autor” (np. „Dwanaście świątecznych randek | Ruby Winter”).
    const [tytulOg, autorOg] = tekst(meta(html, 'og:title') ?? '').replace(/\s*[|–-]\s*Lubimyczytać.*$/i, '').split(/\s+\|\s+/);
    wynik.tytul = tekst(ld.name ?? tytulOg ?? html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
    const autorLd = Array.isArray(ld.author) ? ld.author.map((a: any) => a?.name ?? a).join(', ') : ld.author?.name ?? ld.author;
    const autorLink = html.match(/href=["'](?:https:\/\/lubimyczytac\.pl)?\/autor\/\d+\/[^"']*["'][^>]*>\s*([^<]{2,120}?)\s*</i)?.[1];
    wynik.autor = tekst(String(autorLd ?? autorOg ?? meta(html, 'books:author') ?? autorLink ?? '')) || null;
    wynik.strony = Number(ld.numberOfPages ?? html.match(/Liczba stron:?\s*(?:<[^>]+>\s*)*(\d{1,4})/i)?.[1] ?? html.match(/(\d{2,4})\s*(?:str\.|stron)/i)?.[1] ?? 0) || null;
    const blok = html.match(/<div[^>]+(?:id|class)=["'][^"']*(?:book-description|collapse-content)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? blokZOpisem(html, meta(html, 'og:description'));
    wynik.opis = tekst(blok ?? ld.description ?? meta(html, 'og:description') ?? meta(html, 'description') ?? '').slice(0, 8000) || null;
    wynik.okladkaUrl = String(ld.image?.url ?? ld.image ?? meta(html, 'og:image') ?? '');
    // Szczegóły książki: „Cykl: Harry Potter (tom 1)”, „Kategoria: fantasy, science fiction” (tekst po etykiecie, przez znaczniki).
    const tresc = html.slice(Math.max(0, html.search(/<body[\s>]/i)));
    const poEtykiecie = (etykieta: string) => tekst(tresc.match(new RegExp(`${etykieta}:\\s*(?:<[^>]+>\\s*)*([^<]{2,200}?)\\s*<`, 'i'))?.[1] ?? '');
    const cykl = poEtykiecie('Cykl').match(/^(.+?)\s*\(tom\s*([\d.,]+)[^)]*\)\s*$/i);
    if (cykl) { wynik.seria = cykl[1].trim().slice(0, 160); wynik.tom = Number(cykl[2].replace(',', '.')) || null; }
    else if (poEtykiecie('Cykl')) wynik.seria = poEtykiecie('Cykl').slice(0, 160);
    wynik.gatunek = poEtykiecie('Kategoria').slice(0, 60) || (typeof ld.genre === 'string' && !/^https?:/.test(ld.genre) ? ld.genre.slice(0, 60) : null);
  } catch (e) {
    wynik.uwaga = `${(e as Error).message}. Dane z Google Books.`;
  }

  // Zapas: Google Books (gdy brak tytułu, opisu albo okładki).
  if (!wynik.tytul || !wynik.opis || !wynik.okladkaUrl) {
    const zAdresu = decodeURIComponent(adres.pathname.split('/').filter(Boolean).pop() ?? '').replace(/[-_]+/g, ' ').replace(/\b\d+\b/g, '').trim();
    const szukaj = wynik.tytul || zAdresu;
    if (szukaj) {
      try {
        const q = `intitle:${szukaj}${wynik.autor ? ` inauthor:${wynik.autor.split(',')[0]}` : ''}`;
        const g = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5&printType=books&langRestrict=pl`);
        const lista = g.ok ? (await g.json()).items ?? [] : [];
        const v = (lista.find((x: any) => x.volumeInfo?.description) ?? lista[0])?.volumeInfo;
        if (v) {
          if (!wynik.tytul) { wynik.tytul = [v.title, v.subtitle].filter(Boolean).join(': '); wynik.zrodlo = 'google'; }
          wynik.autor ??= (v.authors ?? []).join(', ') || null;
          wynik.strony ??= v.pageCount || null;
          if (!wynik.opis && v.description) { wynik.opis = tekst(v.description).slice(0, 8000); wynik.zrodlo = wynik.zrodlo === 'google' ? 'google' : 'mieszane'; }
          if (!wynik.okladkaUrl && v.imageLinks) wynik.okladkaUrl = String(v.imageLinks.thumbnail ?? v.imageLinks.smallThumbnail ?? '').replace(/^http:/, 'https:').replace('&edge=curl', '');
        }
      } catch { /* bez zapasu */ }
    }
  }

  let okladka: { mime: string, base64: string } | null = null;
  if (/^https:\/\//.test(wynik.okladkaUrl)) {
    try {
      const o = await fetch(wynik.okladkaUrl, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://lubimyczytac.pl/' } });
      const mime = o.headers.get('content-type') ?? '';
      if (o.ok && /^image\//.test(mime)) {
        const bajty = new Uint8Array(await o.arrayBuffer());
        if (bajty.length < 3_000_000) {
          let s = '';
          for (let i = 0; i < bajty.length; i += 0x8000) s += String.fromCharCode(...bajty.subarray(i, i + 0x8000));
          okladka = { mime, base64: btoa(s) };
        }
      }
    } catch { /* bez okładki */ }
  }
  if (!wynik.tytul) return odpowiedz({ blad: wynik.uwaga ?? 'Nie udało się odczytać danych książki z tej strony.' }, 422);
  const { okladkaUrl: _, ...reszta } = wynik;
  return odpowiedz({ ...reszta, okladka });
});
