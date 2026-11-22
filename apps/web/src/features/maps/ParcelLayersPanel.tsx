"use client";

import { useState } from "react";
import {
  LAYERS,
  type LayerName,
  type ParcelLayers,
} from "@/features/parcel/ParcelMap";

const LAYER_LABELS: Record<LayerName, string> = {
  meteo: "Pogoda",
  satellite: "Satelita",
  soil: "Gleba",
  terrain: "Teren",
  water: "Wody",
};

// Opcjonalny słownik: tutaj mapujesz konkretne klucze z API na ładne nazwy i jednostki
const FIELD_FORMATTERS: Record<string, { label: string; unit?: string }> = {
  temperature: { label: "Temperatura", unit: "°C" },
  precipitation: { label: "Opady", unit: "mm" },
  elevation: { label: "Wysokość", unit: "m n.p.m." },
  slope: { label: "Nachylenie", unit: "°" },
  ndvi: { label: "NDVI" },
  ph: { label: "pH gleby" },
};

function humanizeKey(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatPrimitive(value: unknown, unit?: string): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Tak" : "Nie";
  if (typeof value === "number") {
    const formatted = Number.isInteger(value)
      ? value.toLocaleString("pl-PL")
      : value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
    return unit ? `${formatted} ${unit}` : formatted;
  }
  const str = String(value);
  return unit ? `${str} ${unit}` : str;
}

type DisplayRow = { key: string; label: string; value: string };

function extractRows(data: unknown, prefix = "", depth = 0): DisplayRow[] {
  if (data === null || data === undefined) return [];

  if (typeof data !== "object") {
    return [
      {
        key: prefix || "value",
        label: "Wartość",
        value: formatPrimitive(data),
      },
    ];
  }

  if (Array.isArray(data)) {
    const label = prefix ? humanizeKey(prefix) : "Elementy";
    const isPrimitiveList = data.every(
      (item) => item === null || typeof item !== "object",
    );
    const value =
      isPrimitiveList && data.length <= 4
        ? data.map((v) => formatPrimitive(v)).join(", ")
        : `${data.length} elem.`;
    return [{ key: prefix || "array", label, value }];
  }

  const rows: DisplayRow[] = [];

  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    const meta = FIELD_FORMATTERS[k];
    const label = meta?.label ?? humanizeKey(k);

    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      if (depth < 1) {
        rows.push(...extractRows(v, fullKey, depth + 1));
      } else {
        rows.push({
          key: fullKey,
          label,
          value: `${Object.keys(v).length} pól`,
        });
      }
      continue;
    }

    if (Array.isArray(v)) {
      const isPrimitiveList = v.every(
        (item) => item === null || typeof item !== "object",
      );
      rows.push({
        key: fullKey,
        label,
        value:
          isPrimitiveList && v.length <= 4
            ? v.map((item) => formatPrimitive(item)).join(", ")
            : `${v.length} elem.`,
      });
      continue;
    }

    rows.push({
      key: fullKey,
      label,
      value: formatPrimitive(v, meta?.unit),
    });
  }

  return rows;
}

type Props = {
  layers?: ParcelLayers;
  loading: boolean;
};

export default function ParcelLayersPanel({ layers, loading }: Props) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="border-t border-gray-200 bg-gray-50 px-4 py-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-800">Dane działki</h2>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {expanded ? "Zwiń" : "Rozwiń"}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LAYERS.map((layer) => {
            const result = layers?.[layer];
            const rows = result?.data ? extractRows(result.data) : [];

            return (
              <div
                key={layer}
                className="rounded-lg border border-gray-200 bg-white p-3 shadow-xs"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {LAYER_LABELS[layer]}
                  </h3>
                  {result?.error && (
                    <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-600">
                      Błąd
                    </span>
                  )}
                </div>

                {loading ? (
                  <p className="text-sm text-gray-400">Ładowanie…</p>
                ) : result?.error ? (
                  <p className="text-sm text-red-600">{result.error}</p>
                ) : rows.length === 0 ? (
                  <p className="text-sm text-gray-400">Brak danych</p>
                ) : (
                  <dl className="space-y-1 text-sm">
                    {rows.slice(0, 6).map((row) => (
                      <div
                        key={row.key}
                        className="flex items-baseline justify-between gap-2"
                      >
                        <dt className="truncate text-gray-500">{row.label}</dt>
                        <dd className="shrink-0 font-medium text-gray-900">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
