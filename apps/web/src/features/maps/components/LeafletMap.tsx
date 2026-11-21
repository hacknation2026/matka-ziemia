"use client";

import { useEffect } from "react";
import { latLngBounds } from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Polygon, useMap, WMSTileLayer } from "react-leaflet";
import type { ParcelPositions } from "../lib/parcel";

// Ortofotomapa GUGiK — darmowa, bez klucza API.
const ORTO_WMS =
  "https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/StandardResolution";

type Props = {
  parcel?: ParcelPositions;
  className?: string;
};

// Przybliża mapę do działki po każdej jej zmianie.
function FitParcel({ parcel }: { parcel: ParcelPositions }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(latLngBounds(parcel.flat(2)));
  }, [map, parcel]);
  return null;
}

export default function LeafletMap({
  parcel,
  className = "h-screen w-full",
}: Props) {
  return (
    <MapContainer
      bounds={[
        [49.0, 14.1],
        [54.9, 24.2],
      ]}
      className={className}
    >
      <WMSTileLayer
        url={ORTO_WMS}
        layers="Raster"
        format="image/jpeg"
        attribution='Ortofotomapa &copy; <a href="https://www.geoportal.gov.pl">GUGiK</a>'
      />
      {parcel && (
        <>
          <Polygon positions={parcel} />
          <FitParcel parcel={parcel} />
        </>
      )}
    </MapContainer>
  );
}
