"use client";

import { useEffect } from "react";

// Rejestruje /sw.js (tylko w produkcji, żeby nie przeszkadzał przy `next dev`).
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.error("Rejestracja service workera:", err));
  }, []);
  return null;
}
