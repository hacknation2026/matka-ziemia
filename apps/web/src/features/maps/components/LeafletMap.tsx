"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, WMSTileLayer } from "react-leaflet";

// Ortofotomapa GUGiK — darmowa, bez klucza API.
const ORTO_WMS =
  "https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/StandardResolution";

export default function LeafletMap() {
  return (
    <MapContainer
      bounds={[
        [49.0, 14.1],
        [54.9, 24.2],
      ]}
      className="h-screen w-full"
    >
      <WMSTileLayer
        url={ORTO_WMS}
        layers="Raster"
        format="image/jpeg"
        attribution='Ortofotomapa &copy; <a href="https://www.geoportal.gov.pl">GUGiK</a>'
      />
    </MapContainer>
  );
}
