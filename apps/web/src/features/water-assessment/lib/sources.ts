// Wspólne typy dla pobierania danych źródłowych.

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
  ) {
    super(message);
  }
}

export async function fetchJson<T>(
  source: string,
  url: string,
  init: RequestInit & { next?: { revalidate?: number | false } } = {},
  timeoutMs = 15_000,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const timeout = err instanceof Error && err.name === "TimeoutError";
    throw new DataSourceError(
      source,
      timeout ? "przekroczono czas oczekiwania" : "usługa niedostępna",
    );
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const reason =
      body && typeof body === "object" && "reason" in body
        ? String((body as { reason: unknown }).reason)
        : `HTTP ${res.status}`;
    throw new DataSourceError(source, reason);
  }
  if (body === null) throw new DataSourceError(source, "niepoprawna odpowiedź");
  return body as T;
}
