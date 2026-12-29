// Funkcja Supabase „ksiazka-z-linku” (Mój rok 0.19.0).
// Dostaje link do książki w Lubimyczytać, pobiera stronę i zwraca: tytuł, autora, liczbę stron, opis i okładkę (base64).
// Przeglądarka nie może pobrać tej strony sama (CORS), dlatego robi to serwer. Tylko adresy lubimyczytac.pl.
// Wdrożenie: panel Supabase → Edge Functions → Deploy a new function → Via Editor → nazwa: ksiazka-z-linku → wklej → Deploy.
// Zostaw włączone „Verify JWT” (domyślnie): funkcję wywołuje tylko zalogowana osoba z aplikacji.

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return odpowiedz({ blad: 'Tylko POST.' }, 405);
  let adres: URL;
  try {
    adres = new URL(String((await req.json())?.url ?? ''));
  } catch {
    return odpowiedz({ blad: 'To nie jest poprawny link.' }, 400);
  }
  if (adres.protocol !== 'https:' || !/(^|\.)lubimyczytac\.pl$/.test(adres.hostname)) {
    return odpowiedz({ blad: 'Obsługiwane są tylko linki do lubimyczytac.pl.' }, 400);
  }
  const strona = await fetch(adres, { headers: { 'User-Agent': 'Mozilla/5.0 (Moj rok; prywatna aplikacja)', 'Accept-Language': 'pl-PL,pl;q=0.9' }, redirect: 'follow' });
  if (!strona.ok) return odpowiedz({ blad: `Lubimyczytać odpowiada błędem ${strona.status}.` }, 502);
  const html = await strona.text();
  const ld = jsonLd(html);

  const tytul = tekst(ld.name ?? meta(html, 'og:title') ?? html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '').replace(/\s*\|\s*Lubimyczytać.*$/i, '');
  const autorLd = Array.isArray(ld.author) ? ld.author.map((a: any) => a?.name ?? a).join(', ') : ld.author?.name ?? ld.author;
  const autor = tekst(String(autorLd ?? meta(html, 'books:author') ?? html.match(/class=["'][^"']*author[^"']*["'][^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? ''));
  const strony = Number(ld.numberOfPages ?? html.match(/(\d{2,4})\s*(?:str\.|stron)/i)?.[1] ?? 0) || null;
  // Opis: pełny z bloku opisu na stronie, w drugiej kolejności z JSON-LD, na końcu skrót z og:description.
  const blok = html.match(/<div[^>]+(?:id|class)=["'][^"']*(?:book-description|collapse-content)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const opis = tekst(blok ?? ld.description ?? meta(html, 'og:description') ?? meta(html, 'description') ?? '').slice(0, 8000);
  const okladkaUrl = String(ld.image?.url ?? ld.image ?? meta(html, 'og:image') ?? '');

  let okladka: { mime: string, base64: string } | null = null;
  if (/^https:\/\//.test(okladkaUrl)) {
    try {
      const o = await fetch(okladkaUrl);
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
  if (!tytul) return odpowiedz({ blad: 'Nie udało się odczytać danych książki z tej strony.' }, 422);
  return odpowiedz({ tytul, autor: autor || null, strony, opis: opis || null, url: adres.toString(), okladka });
});
