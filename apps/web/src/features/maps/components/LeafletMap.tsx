"use client";

import { useEffect, useRef } from "react";
import {
  DomEvent,
  latLngBounds,
  type Bounds,
  type LatLng,
  type LatLngBoundsExpression,
  type TileLayer as LeafletTileLayer,
} from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Polygon, TileLayer, useMap } from "react-leaflet";
import type { ParcelPositions } from "../lib/parcel";

// Esri World Imagery — zdjęcia lotnicze i satelitarne całego świata, bez klucza API.
const WORLD_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const INITIAL_BOUNDS: LatLngBoundsExpression = [
  [49.0, 14.1],
  [54.9, 24.2],
];

type Props = {
  parcel?: ParcelPositions;
  className?: string;
};

type InternalTileLayer = LeafletTileLayer & {
  _getTiledPixelBounds: (center: LatLng) => Bounds;
  _update: () => void;
};

// Przybliża mapę do działki po każdej jej zmianie.
function FitParcel({ parcel }: { parcel: ParcelPositions }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(latLngBounds(parcel.flat(2)));
  }, [map, parcel]);
  return null;
}

// Przycisk przywracający widok początkowy.
function ResetViewButton({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Blokuje przenikanie kliknięć i scrolla pod spód do samej mapy.
  useEffect(() => {
    if (!containerRef.current) return;
    DomEvent.disableClickPropagation(containerRef.current);
    DomEvent.disableScrollPropagation(containerRef.current);
  }, []);

  return (
    <div ref={containerRef} className="leaflet-top leaflet-right">
      <div className="leaflet-control">
        <button
          type="button"
          onClick={() => map.fitBounds(bounds)}
          title="Przywróć widok początkowy"
          className="cursor-pointer rounded bg-white px-3 py-1.5 text-sm font-medium text-gray-800 shadow hover:bg-gray-100"
        >
          Resetuj widok
        </button>
      </div>
    </div>
  );
}

// Warstwa kafelkowa, która dociąga dodatkowe kafelki poza widocznym obszarem.
function BufferedTileLayer({ bufferTiles = 2 }: { bufferTiles?: number }) {
  const layerRef = useRef<LeafletTileLayer | null>(null);

  useEffect(() => {
    const layer = layerRef.current as InternalTileLayer | null;
    if (!layer) return;

    const originalGetTiledPixelBounds = layer._getTiledPixelBounds;

    layer._getTiledPixelBounds = function (center: LatLng) {
      const bounds = originalGetTiledPixelBounds.call(this, center);
      const pad = this.getTileSize().multiplyBy(bufferTiles);
      if (bounds.min && bounds.max) {
        bounds.min = bounds.min.subtract(pad);
        bounds.max = bounds.max.add(pad);
      }
      return bounds;
    };

    layer._update();

    return () => {
      layer._getTiledPixelBounds = originalGetTiledPixelBounds;
    };
  }, [bufferTiles]);

  return (
    <TileLayer
      ref={layerRef}
      url={WORLD_IMAGERY_URL}
      maxNativeZoom={18}
      maxZoom={21}
      keepBuffer={bufferTiles + 4}
      updateWhenIdle={false}
      attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
    />
  );
}

export default function LeafletMap({
  parcel,
  className = "h-screen w-full",
}: Props) {
  return (
    <MapContainer bounds={INITIAL_BOUNDS} maxZoom={21} className={className}>
      <BufferedTileLayer bufferTiles={2} />
      <ResetViewButton bounds={INITIAL_BOUNDS} />
      {parcel && (
        <>
          <Polygon positions={parcel} />
          <FitParcel parcel={parcel} />
        </>
      )}
    </MapContainer>
  );
}
