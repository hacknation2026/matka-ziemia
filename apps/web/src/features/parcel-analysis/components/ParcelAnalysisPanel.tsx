"use client";

import { useEffect, useRef, useState } from "react";
import { ParcelPanel } from "@/features/dashboard";
import {
  parcelErrorMessage,
  requestParcel,
  type ParcelPositions,
} from "@/features/maps";
import { buildReportUrl, validateAnalysis } from "../lib/analysis";

// Podłącza formularz ParcelPanel do pobierania obrysu z /apidzialki.
// Obrys trafia do rodzica przez `onParcel` (mapa rysuje go i przybliża widok),
// bez zmiany adresu URL. Pozostałe propsy (np. zapisywanie działki) trafiają
// prosto do ParcelPanel.
type Props = Omit<
  React.ComponentProps<typeof ParcelPanel>,
  "onSubmit" | "submitting" | "error" | "report"
> & {
  onParcel: (positions: ParcelPositions) => void;
};

export default function ParcelAnalysisPanel({ onParcel, ...props }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<{ href: string; label: string }>();
  const busy = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    const result = validateAnalysis(
      Object.fromEntries(new FormData(e.currentTarget)),
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    busy.current = true;
    setError("");
    setSubmitting(true);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const positions = await requestParcel(
        result.params.id,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        onParcel(positions);
        const { crop, analysisDate } = result.params;
        setReport({
          href: buildReportUrl(result.params),
          label: `${crop}, ${analysisDate.split("-").reverse().join(".")}`,
        });
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(parcelErrorMessage(err));
    } finally {
      busy.current = false;
      if (!controller.signal.aborted) setSubmitting(false);
    }
  };

  return (
    <ParcelPanel
      {...props}
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
      report={report}
    />
  );
}
