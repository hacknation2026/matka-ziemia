"use client";

import dynamic from "next/dynamic";

// Leaflet wymaga `window`, więc mapa renderuje się tylko w przeglądarce.
export default dynamic(() => import("./LeafletMap"), { ssr: false });
