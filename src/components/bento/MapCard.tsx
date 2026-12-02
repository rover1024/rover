import { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapCardProps {
  lang: "zh" | "en";
  isDark: boolean;
}

const GUANGZHOU_COORDS: [number, number] = [23.1291, 113.2644];

const TILE_URLS = {
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
  light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
};

function formatGuangzhouTime(): string {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const gz = new Date(utc + 8 * 3600000);
  const hh = String(gz.getHours()).padStart(2, "0");
  const mm = String(gz.getMinutes()).padStart(2, "0");
  const ss = String(gz.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export default function MapCard({ lang, isDark }: MapCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [clock, setClock] = useState<string>(() => formatGuangzhouTime());
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(formatGuangzhouTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;

    const initLeaflet = async () => {
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      const map = leaflet.map(containerRef.current, {
        center: GUANGZHOU_COORDS,
        zoom: 12,
        minZoom: 4,
        maxZoom: 17,
        zoomControl: false,
        attributionControl: false,
        scrollWheelZoom: true,
      });

      const layer = leaflet
        .tileLayer(isDark ? TILE_URLS.dark : TILE_URLS.light, {
          subdomains: "abcd",
          maxZoom: 19,
        })
        .addTo(map);

      const pulseIcon = leaflet.divIcon({
        className: "rover-map-marker",
        html: `
          <div class="rover-pin-wrap">
            <span class="rover-pin-ring"></span>
            <span class="rover-pin-ring rover-pin-ring-2"></span>
            <span class="rover-pin-core"></span>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });

      leaflet.marker(GUANGZHOU_COORDS, { icon: pulseIcon, interactive: false }).addTo(map);

      mapRef.current = map;
      tileLayerRef.current = layer;
      setMapReady(true);

      // Ensure crisp tiles after Bento entry animation finishes
      window.setTimeout(() => {
        map.invalidateSize();
      }, 350);
    };

    initLeaflet();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Swap CartoDB basemap tiles smoothly on Light/Dark theme switch
  useEffect(() => {
    if (!tileLayerRef.current) return;
    tileLayerRef.current.setUrl(isDark ? TILE_URLS.dark : TILE_URLS.light);
  }, [isDark]);

  const handleRecenter = () => {
    mapRef.current?.flyTo(GUANGZHOU_COORDS, 12, { duration: 0.7 });
  };

  return (
    <div className="relative h-full w-full min-h-[270px] overflow-hidden rounded-[22px]">
      {/* Live Interactive Free Leaflet Map */}
      <div
        ref={containerRef}
        className={`absolute inset-0 z-0 transition-opacity duration-500 ${
          mapReady ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Soft edge vignette so overlays stay crystal clear */}
      <div
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background: isDark
            ? "linear-gradient(180deg, rgba(11,13,17,0.68) 0%, rgba(11,13,17,0.06) 36%, rgba(11,13,17,0.08) 62%, rgba(11,13,17,0.82) 100%)"
            : "linear-gradient(180deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.04) 36%, rgba(255,255,255,0.06) 62%, rgba(255,255,255,0.86) 100%)",
        }}
      />

      {/* Top HUD: Label + Live Guangzhou Clock */}
      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-2.5 py-1 font-mono text-[10.5px] font-medium tracking-wider text-[var(--ink-secondary)] backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          {lang === "zh" ? "实时坐标" : "LOCATION"}
        </span>
        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-secondary)] backdrop-blur-md">
          {clock} UTC+8
        </span>
      </div>

      {/* Bottom HUD: City Name + Recenter Button */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex items-end justify-between gap-2">
        <div>
          <div className="text-[17px] font-semibold tracking-tight text-[var(--ink-primary)]">
            {lang === "zh" ? "广州 · 珠江之畔" : "Guangzhou, China"}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
            23.1291° N, 113.2644° E
          </div>
        </div>
        <button
          type="button"
          onClick={handleRecenter}
          title={lang === "zh" ? "回到广州中心" : "Recenter Guangzhou"}
          aria-label="Recenter map"
          className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass)] text-[var(--ink-secondary)] backdrop-blur-md transition-all hover:scale-105 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        </button>
      </div>
    </div>
  );
}
