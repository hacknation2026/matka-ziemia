-- Usunięcie własnego konta z poziomu aplikacji (Ustawienia → Usuń konto).
-- Zwykły użytkownik nie ma dostępu do auth.users, więc funkcja działa z uprawnieniami
-- właściciela (security definer) i usuwa wyłącznie wiersz wywołującego (auth.uid()).
-- Działki użytkownika i ich raporty znikają kaskadowo (on delete cascade).

create function public.delete_own_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
