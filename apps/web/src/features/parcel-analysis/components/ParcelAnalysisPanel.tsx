"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ParcelPanel } from "@/features/dashboard";
import { buildMapUrl, validateAnalysis } from "../lib/analysis";

// Podłącza formularz ParcelPanel do strony /map-parcel.
export default function ParcelAnalysisPanel({ email }: { email?: string }) {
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
      email={email}
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
    />
  );
}
