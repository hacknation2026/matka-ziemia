import { parseParcel } from "./parcel";

// Pobiera obrys działki z /apidzialki i zamienia go na pozycje dla mapy.
export async function requestParcel(id: string, signal: AbortSignal) {
  const res = await fetch(`/apidzialki?id=${encodeURIComponent(id)}`, {
    signal,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Nie udało się pobrać działki.");
  }
  return parseParcel(await res.text());
}

export function parcelErrorMessage(err: unknown) {
  return err instanceof TypeError
    ? "Problem z połączeniem. Spróbuj ponownie."
    : err instanceof Error
      ? err.message
      : "Nie udało się pobrać działki.";
}
