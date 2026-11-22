// Polskie komunikaty dla błędów Supabase Auth (SDK zwraca je po angielsku).
const MESSAGES: Record<string, string> = {
  same_password: "Nowe hasło musi być inne niż obecne.",
  weak_password: "Hasło jest za słabe. Użyj co najmniej 6 znaków.",
  over_request_rate_limit: "Za dużo prób. Spróbuj ponownie za chwilę.",
  session_expired: "Sesja wygasła. Zaloguj się ponownie.",
  session_not_found: "Sesja wygasła. Zaloguj się ponownie.",
};

// `fallback` — tekst dla błędów spoza listy (np. brak sieci).
export function authErrorMessage(error: { code?: string }, fallback: string) {
  return MESSAGES[error.code ?? ""] ?? fallback;
}
