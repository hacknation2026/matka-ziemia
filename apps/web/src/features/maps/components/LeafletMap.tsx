"use client";

import { useEffect, useRef, useState } from "react";
import {
  DomEvent,
  latLngBounds,
  type Bounds,
  type LatLng,
  type LatLngBounds,
  type LatLngBoundsExpression,
  type TileLayer as LeafletTileLayer,
} from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapContainer,
  Polygon,
  Polyline,
  TileLayer,
  useMap,
} from "react-leaflet";
import type { ParcelPositions } from "../lib/parcel";
import { POLAND_OUTLINE } from "../lib/polandOutline";
import { minZoomForCoverage } from "../lib/zoom";

// Esri World Imagery — zdjęcia lotnicze i satelitarne całego świata, bez klucza API.
const WORLD_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

// Prostokąt otaczający Polskę.
const INITIAL_BOUNDS = latLngBounds([49.0, 14.1], [54.9, 24.2]);

type Props = {
  parcel?: ParcelPositions;
  className?: string;
  /** Zwraca wysokość (px) zasłoniętego dołu mapy, pomijaną przy przybliżaniu do działki. */
  fitPaddingBottom?: () => number;
};

type InternalTileLayer = LeafletTileLayer & {
  _getTiledPixelBounds: (center: LatLng) => Bounds;
  _update: () => void;
};

// Przybliża mapę do działki po każdej jej zmianie. `getPaddingBottom` zwraca (w chwili
// przybliżania) wysokość w px zasłoniętego dołu mapy (arkusz z formularzem na telefonie),
// żeby działka wylądowała nad nim. Funkcja z refa: samo zwinięcie arkusza nie przesuwa mapy.
function FitParcel({
  parcel,
  getPaddingBottom,
}: {
  parcel: ParcelPositions;
  getPaddingBottom?: () => number;
}) {
  const map = useMap();
  const paddingRef = useRef(getPaddingBottom);
  useEffect(() => {
    paddingRef.current = getPaddingBottom;
  }, [getPaddingBottom]);
  useEffect(() => {
    map.fitBounds(latLngBounds(parcel.flat(2)), {
      paddingBottomRight: [0, paddingRef.current?.() ?? 0],
    });
  }, [map, parcel]);
  return null;
}

// Leaflet sam wykrywa tylko zmianę rozmiaru okna. Kontener mapy zmienia się też
// przy zwijaniu panelu i na telefonie (mapa nad formularzem albo na cały ekran),
// więc po każdej zmianie przeliczamy rozmiar (to wywołuje też "resize" dla LimitZoomOut).
function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

// Nie pozwala oddalić mapy tak, żeby Polska zajmowała mniej niż połowę widoku.
// shortcut: liczy prostokąt otaczający Polskę, nie jej obrys; sam kraj to ~70% prostokąta.
function LimitZoomOut({ bounds }: { bounds: LatLngBounds }) {
  const map = useMap();
  useEffect(() => {
    const update = () => {
      const size = map
        .project(bounds.getSouthEast(), 0)
        .subtract(map.project(bounds.getNorthWest(), 0));
      map.setMinZoom(minZoomForCoverage(size, map.getSize()));
    };
    update();
    map.on("resize", update);
    return () => {
      map.off("resize", update);
    };
  }, [map, bounds]);
  return null;
}

// Esri wymaga widocznego przypisania źródła zdjęć, więc go nie usuwamy, tylko zwijamy
// do małego „©” w lewym dolnym rogu (prawy zajmuje Matka Ziemia); tekst po kliknięciu.
const ATTRIBUTION =
  "Zdjęcia © Esri — źródło: Esri, Maxar, Earthstar Geographics i GIS User Community · obrys Polski: Natural Earth";

function CompactAttribution() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Blokuje przenikanie kliknięć i scrolla pod spód do samej mapy.
  useEffect(() => {
    if (!containerRef.current) return;
    DomEvent.disableClickPropagation(containerRef.current);
    DomEvent.disableScrollPropagation(containerRef.current);
  }, []);

  // leaflet-bottom: ta sama pozycja co wbudowane kontrolki, więc działa też podnoszenie
  // dolnych kontrolek nad arkusz na telefonie (DashboardView).
  return (
    <div ref={containerRef} className="leaflet-bottom leaflet-left">
      <div className="leaflet-control flex max-w-[calc(100vw-1.5rem)] items-center gap-1.5 rounded-full bg-white/85 p-0.5 text-[11px] text-soil shadow-sm">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? "Ukryj źródło mapy" : "Pokaż źródło mapy"}
          title="Źródło mapy"
          className="grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-bold transition hover:bg-rail"
        >
          ©
        </button>
        {open && <span className="pr-2.5 leading-snug">{ATTRIBUTION}</span>}
      </div>
    </div>
  );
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
    // left-[54px]: tuż na prawo od kontrolki zoomu Leafleta (10px marginesu + 34px szerokości + odstęp)
    <div ref={containerRef} className="absolute top-2.5 left-[54px] z-[1000]">
      <button
        type="button"
        onClick={() => map.fitBounds(bounds)}
        title="Przywróć widok początkowy"
        className="btn-ghost gap-2 px-4 py-2 text-sm shadow-md"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
        </svg>
        Resetuj widok
      </button>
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
    />
  );
}

export default function LeafletMap({
  parcel,
  className = "h-full w-full",
  fitPaddingBottom,
}: Props) {
  return (
    <MapContainer
      bounds={INITIAL_BOUNDS}
      maxBounds={INITIAL_BOUNDS}
      maxBoundsViscosity={1}
      maxZoom={21}
      attributionControl={false}
      className={className}
    >
      <BufferedTileLayer bufferTiles={2} />
      {/* obrys lądu Polski (bez wód terytorialnych); nieklikalny, pod obrysem działki */}
      <Polyline
        positions={[...POLAND_OUTLINE, POLAND_OUTLINE[0]]}
        interactive={false}
        pathOptions={{ color: "#ff2d87", weight: 2.5, opacity: 0.9 }}
      />
      <InvalidateOnResize />
      <LimitZoomOut bounds={INITIAL_BOUNDS} />
      <ResetViewButton bounds={INITIAL_BOUNDS} />
      <CompactAttribution />
      {parcel && (
        <>
          <Polygon positions={parcel} />
          <FitParcel parcel={parcel} getPaddingBottom={fitPaddingBottom} />
        </>
      )}
    </MapContainer>
  );
}
