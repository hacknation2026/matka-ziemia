"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ParcelPanel } from "@/features/dashboard";
import { buildMapUrl, validateAnalysis } from "../lib/analysis";

// Podłącza formularz ParcelPanel do strony /map-parcel.
// Pozostałe propsy (np. zapisywanie działki) trafiają prosto do ParcelPanel.
type Props = Omit<
  React.ComponentProps<typeof ParcelPanel>,
  "onSubmit" | "submitting" | "error"
>;

export default function ParcelAnalysisPanel(props: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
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
    router.push(buildMapUrl(result.params));
  };

  return (
    <ParcelPanel
      {...props}
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
    />
  );
}
