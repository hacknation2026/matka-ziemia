# matka-ziemia

Projekt Hacknation 2026.

## Stack

| Część          | Technologia                                          | Katalog           |
| -------------- | ---------------------------------------------------- | ----------------- |
| Frontend + API | Next.js 16 (App Router), TypeScript, Tailwind CSS    | `apps/web`        |
| Kod wspólny    | typy/stałe TypeScript                                | `packages/shared` |
| Auth + baza    | Supabase (Auth: e-mail + hasło, Google)              | –                 |
| Hosting        | Vercel                                               | –                 |

## Wymagania

- Node.js 24.9+ (`.nvmrc`)
- pnpm z pola `packageManager` – najprościej `corepack enable`
- projekt w [Supabase](https://supabase.com)

## Start lokalnie

```bash
cp .env.example apps/web/.env.local   # uzupełnij URL i publishable key z Supabase
pnpm install
pnpm dev                              # http://localhost:3000
```

Skrypty z katalogu głównego: `pnpm dev | build | lint | test | format`.

## Konfiguracja Supabase

1. **Project Settings → API**: skopiuj `Project URL` i `Publishable key` do `.env.local`.
2. **Authentication → URL Configuration**:
   - Site URL: adres produkcyjny z Vercela,
   - Redirect URLs: `http://localhost:3000/auth/callback` oraz `https://<twoja-domena>/auth/callback`
     (dla preview deployów: `https://*-<team>.vercel.app/auth/callback`).
3. **Authentication → Providers**:
   - Email – domyślnie włączony (potwierdzanie e-maila można wyłączyć na czas hackathonu),
   - Google – Client ID/Secret z Google Cloud Console; jako redirect URI w Google wpisz
     `https://<projekt>.supabase.co/auth/v1/callback`,
4. **SQL Editor**: uruchom migracje z `supabase/migrations/` (po kolei, wg nazwy pliku)
   albo `npx supabase link --project-ref <id> && npx supabase db push`.

## Deploy na Vercel

1. Import repo w Vercelu, **Root Directory: `apps/web`** (framework wykryje się sam;
   `apps/web/vercel.json` buduje najpierw `packages/shared`).
2. Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Jak działa logowanie

- `src/lib/supabase/client.ts` / `server.ts` – klienci Supabase dla przeglądarki i serwera (`@supabase/ssr`, sesja w cookies).
- `src/proxy.ts` – odświeża sesję przy każdym żądaniu i przekierowuje niezalogowanych z `/dashboard` na `/login`.
  Nowe chronione ścieżki dopisz do `PROTECTED`.
- `src/app/auth/callback/route.ts` – powrót z OAuth i z linku potwierdzającego e-mail.

## Struktura (feature-based)

```
apps/web/src/
  app/              # tylko routing — cienkie strony importujące z features
  features/<nazwa>/ # wszystko danego feature'a: components/, actions/, hooks/…
    index.ts        # publiczne API — importuj tylko przez "@/features/<nazwa>"
  lib/              # infrastruktura współdzielona (np. supabase)
```
