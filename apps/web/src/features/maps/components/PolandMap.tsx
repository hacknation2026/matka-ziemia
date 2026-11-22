"use client";

import dynamic from "next/dynamic";
import MapLoading from "./MapLoading";

// Leaflet wymaga `window`, więc mapa renderuje się tylko w przeglądarce.
export default dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <MapLoading />,
});
