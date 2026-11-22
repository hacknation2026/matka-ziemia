// Inicjały do awatara: „Jan Kowalski” → „JK”, „jan.kowalski@x.pl” → „JK”, „jan” → „J”.
export function initials(nameOrEmail: string) {
  const words = nameOrEmail
    .split("@")[0]
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? words[0][0] + words[1][0] : (words[0]?.[0] ?? "?");
  return letters.toUpperCase();
}

// Nazwa do menu konta: display_name ustawia użytkownik w Ustawieniach (osobny klucz, bo
// full_name/name Google nadpisuje przy każdym logowaniu), rejestracja e-mailem daje username.
export function displayName(
  meta: Record<string, unknown> | undefined,
): string | undefined {
  for (const value of [
    meta?.display_name,
    meta?.full_name,
    meta?.name,
    meta?.username,
  ]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}
