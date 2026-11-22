// Wspólne typy dla pobierania danych źródłowych.

import { type RetryOptions, withRetry } from "@/lib/retry";

export type DataSource = {
  name: string;
  url: string;
  /** Kiedy dane zostały pobrane (ISO) – wymóg raportu (pkt 3.3.5). */
  retrievedAt: string;
  detail?: string;
};

export class DataSourceError extends Error {
  constructor(
    readonly source: string,
    message: string,
    /** Błąd przejściowy (timeout, brak połączenia, HTTP 5xx/429) – warto ponowić. */
    readonly transient = false,
  ) {
    super(message);
  }
}

export const isTransient = (e: unknown) =>
  e instanceof DataSourceError && e.transient;

/** Ponawianie zapytań do źródeł danych (krok 5 walidacji: usługi bywają chwilowo niedostępne). */
export type SourceRetry = Omit<RetryOptions, "retryOn">;

export function retrySource<T>(fn: () => Promise<T>, retry: SourceRetry) {
  return withRetry(fn, { ...retry, retryOn: isTransient });
}

export async function fetchJson<T>(
  source: string,
  url: string,
  init: RequestInit & { next?: { revalidate?: number | false } } = {},
  timeoutMs = 15_000,
  retry: SourceRetry = { attempts: 1 },
): Promise<T> {
  return retrySource(
    () => fetchJsonOnce<T>(source, url, init, timeoutMs),
    retry,
  );
}

async function fetchJsonOnce<T>(
  source: string,
  url: string,
  init: RequestInit & { next?: { revalidate?: number | false } },
  timeoutMs: number,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const timeout = err instanceof Error && err.name === "TimeoutError";
    throw new DataSourceError(
      source,
      timeout ? "przekroczono czas oczekiwania" : "usługa niedostępna",
      true,
    );
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const reason =
      body && typeof body === "object" && "reason" in body
        ? String((body as { reason: unknown }).reason)
        : `HTTP ${res.status}`;
    throw new DataSourceError(
      source,
      reason,
      res.status >= 500 || res.status === 429,
    );
  }
  if (body === null) throw new DataSourceError(source, "niepoprawna odpowiedź");
  return body as T;
}
