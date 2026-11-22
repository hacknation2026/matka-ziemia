// Ponawianie zapytań do usług zewnętrznych (ULDK, IUNG, Open-Meteo), które bywają chwilowo
// niedostępne lub odpowiadają na granicy limitu czasu. Ponawiamy tylko błędy przejściowe.

export type RetryOptions = {
  /** Łączna liczba prób (1 = bez ponawiania). */
  attempts: number;
  /** Przerwa przed 2. próbą [ms]; każda kolejna jest 2× dłuższa. */
  baseDelayMs?: number;
  /** Nie zaczynamy nowej próby, jeśli od startu minęło więcej [ms] – pilnuje limitu czasu endpointu. */
  deadlineMs?: number;
  /** Czy błąd jest przejściowy (warto ponowić). */
  retryOn: (err: unknown) => boolean;
  /** Wywoływane przed każdą kolejną próbą (np. do logów / pomiaru). */
  onRetry?: (attempt: number, err: unknown) => void;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function withRetry<T>(
  fn: () => Promise<T>,
  {
    attempts,
    baseDelayMs = 500,
    deadlineMs = Infinity,
    retryOn,
    onRetry,
  }: RetryOptions,
): Promise<T> {
  const start = Date.now();
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const delay = baseDelayMs * 2 ** (attempt - 1);
      const outOfTime = Date.now() - start + delay > deadlineMs;
      if (attempt >= attempts || outOfTime || !retryOn(err)) throw err;
      onRetry?.(attempt + 1, err);
      await sleep(delay);
    }
  }
}
