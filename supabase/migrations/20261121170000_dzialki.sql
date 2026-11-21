-- Działki użytkowników i raporty.
-- auth.users 1:n dzialki_uzytkownika n:1 dzialki
-- dzialki_uzytkownika 1:n raporty

create table public.dzialki (
  id         text primary key,           -- ID ULDK, np. 141201_1.0001.6509
  geometria  jsonb not null,             -- odpowiedź /apidzialki
  created_at timestamptz not null default now()
);

create table public.dzialki_uzytkownika (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dzialka_id text not null references public.dzialki(id),
  nazwa      text,
  created_at timestamptz not null default now(),
  unique (user_id, dzialka_id)
);

create table public.raporty (
  id                     uuid primary key default gen_random_uuid(),
  dzialka_uzytkownika_id uuid not null references public.dzialki_uzytkownika(id) on delete cascade,
  tresc                  jsonb not null,
  created_at             timestamptz not null default now()
);

create index on public.dzialki_uzytkownika (user_id);
create index on public.dzialki_uzytkownika (dzialka_id);
create index on public.raporty (dzialka_uzytkownika_id);

alter table public.dzialki             enable row level security;
alter table public.dzialki_uzytkownika enable row level security;
alter table public.raporty             enable row level security;

-- Działki to wspólny słownik: każdy zalogowany czyta i dodaje, nikt nie edytuje ani nie usuwa.
-- shortcut: klient może wstawić dowolną geometrię; jeśli to problem, zapisuj z serwera kluczem service role i usuń politykę insert.
create policy "dzialki: odczyt" on public.dzialki
  for select to authenticated using (true);
create policy "dzialki: dodawanie" on public.dzialki
  for insert to authenticated with check (true);

create policy "dzialki_uzytkownika: własne" on public.dzialki_uzytkownika
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "raporty: własnych działek" on public.raporty
  for all to authenticated
  using (exists (
    select 1 from public.dzialki_uzytkownika du
    where du.id = dzialka_uzytkownika_id and du.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.dzialki_uzytkownika du
    where du.id = dzialka_uzytkownika_id and du.user_id = (select auth.uid())
  ));
