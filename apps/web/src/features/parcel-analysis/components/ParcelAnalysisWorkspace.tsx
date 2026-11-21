"use client";

import { useEffect, useRef, useState } from "react";
import { ParcelPanel } from "@/features/dashboard";
import {
  parcelErrorMessage,
  PolandMap,
  requestParcel,
  type ParcelPositions,
} from "@/features/maps";
import { validateAnalysis } from "../lib/analysis";

// Formularz + mapa na dashboardzie: pobiera obrys z /apidzialki i przekazuje
// go do mapy, która rysuje go i przybliża widok. Bez zmiany adresu URL.
export default function ParcelAnalysisWorkspace({
  email,
  children,
}: {
  email?: string;
  children?: React.ReactNode;
}) {
  const [parcel, setParcel] = useState<ParcelPositions>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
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
      if (!controller.signal.aborted) setParcel(positions);
    } catch (err) {
      if (!controller.signal.aborted) setError(parcelErrorMessage(err));
    } finally {
      busy.current = false;
      if (!controller.signal.aborted) setSubmitting(false);
    }
  };

  return (
    <>
      <ParcelPanel
        email={email}
        onSubmit={handleSubmit}
        submitting={submitting}
        error={error}
      />
      <main className="relative min-h-[70vh] flex-1 overflow-hidden bg-night md:min-h-0 [&_.leaflet-container]:h-full!">
        <PolandMap parcel={parcel} />
        {children}
      </main>
    </>
  );
}
