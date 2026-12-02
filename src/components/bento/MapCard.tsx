import { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapCardProps {
  lang: "zh" | "en";
  isDark: boolean;
}

type MapMode = "satellite" | "street";

// Guangzhou Zhujiang New Town / Pearl River core (Canton Tower & Haixinsha)
const GUANGZHOU_COORDS: [number, number] = [23.1195, 113.3212];

// Free, high-speed, zero-token tile servers verified HTTP 200 in China & globally
const TILE_SOURCES = {
  satelliteBase: "https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}",
  satelliteLabels: "https://webst0{s}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}",
  streetZh: "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=2&style=8&x={x}&y={y}&z={z}",
  streetEn: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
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
  const layersRef = useRef<L.TileLayer[]>([]);
  const leafletRef = useRef<typeof L | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>("satellite");
  const [clock, setClock] = useState<string>(() => formatGuangzhouTime());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(formatGuangzhouTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const applyLayers = (mode: MapMode, currentLang: "zh" | "en") => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet) return;

    layersRef.current.forEach((layer) => map.removeLayer(layer));
    layersRef.current = [];

    if (mode === "satellite") {
      const sat = leaflet
        .tileLayer(TILE_SOURCES.satelliteBase, {
          subdomains: ["1", "2", "3", "4"],
          maxZoom: 18,
        })
        .addTo(map);
      const labels = leaflet
        .tileLayer(TILE_SOURCES.satelliteLabels, {
          subdomains: ["1", "2", "3", "4"],
          maxZoom: 18,
          opacity: 0.92,
        })
        .addTo(map);
      layersRef.current = [sat, labels];
    } else if (currentLang === "zh") {
      const street = leaflet
        .tileLayer(TILE_SOURCES.streetZh, {
          subdomains: ["1", "2", "3", "4"],
          maxZoom: 18,
        })
        .addTo(map);
      layersRef.current = [street];
    } else {
      const streetEn = leaflet
        .tileLayer(TILE_SOURCES.streetEn, {
          maxZoom: 18,
        })
        .addTo(map);
      layersRef.current = [streetEn];
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    let hasUserMoved = false;

    const initLeaflet = async () => {
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      leafletRef.current = leaflet;

      const map = leaflet.map(containerRef.current, {
        center: GUANGZHOU_COORDS,
        zoom: 12,
        minZoom: 4,
        maxZoom: 18,
        zoomControl: false,
        attributionControl: false,
        scrollWheelZoom: true,
      });

      map.on("dragstart zoomstart", () => {
        hasUserMoved = true;
      });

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

      leaflet
        .marker(GUANGZHOU_COORDS, { icon: pulseIcon, interactive: false })
        .addTo(map);

      mapRef.current = map;
      applyLayers(mapMode, lang);

      // Keep map & center pin perfectly aligned after entrance animation & window resizes
      ro = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
        if (!hasUserMoved) {
          map.setView(GUANGZHOU_COORDS, map.getZoom(), { animate: false });
        }
      });
      ro.observe(containerRef.current);

      window.setTimeout(() => {
        if (!cancelled) {
          map.invalidateSize({ animate: false });
          if (!hasUserMoved) {
            map.setView(GUANGZHOU_COORDS, 12, { animate: false });
          }
        }
      }, 450);
    };

    initLeaflet();

    return () => {
      cancelled = true;
      ro?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      layersRef.current = [];
    };
  }, []);

  useEffect(() => {
    applyLayers(mapMode, lang);
  }, [mapMode, lang]);

  const handleRecenter = () => {
    mapRef.current?.flyTo(GUANGZHOU_COORDS, 12, { duration: 0.65 });
  };

  const handleZoom = (delta: number) => {
    if (!mapRef.current) return;
    mapRef.current.setZoom(mapRef.current.getZoom() + delta);
  };

  return (
    <div className="relative h-full min-h-[290px] w-full overflow-hidden rounded-[22px]">
      {/* Live Interactive Leaflet Satellite / Street Map */}
      <div
        ref={containerRef}
        className="absolute inset-0 z-0 h-full w-full"
        style={{
          filter:
            mapMode === "satellite" && isDark
              ? "contrast(1.06) brightness(0.92)"
              : "none",
        }}
      />

      {/* Subtle bottom legibility gradient ONLY (keeps satellite imagery vibrant!) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-24"
        style={{
          background:
            "linear-gradient(to top, rgba(7, 9, 14, 0.84) 0%, rgba(7, 9, 14, 0.42) 55%, transparent 100%)",
        }}
      />

      {/* Top HUD: Satellite / Map Toggle + Live Guangzhou Clock */}
      <div className="pointer-events-none absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center rounded-full border border-white/20 bg-black/55 p-0.5 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setMapMode("satellite")}
            className={`cursor-pointer rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium transition-all ${
              mapMode === "satellite"
                ? "bg-white text-black"
                : "text-white/80 hover:text-white"
            }`}
          >
            {lang === "zh" ? "卫星" : "SAT"}
          </button>
          <button
            type="button"
            onClick={() => setMapMode("street")}
            className={`cursor-pointer rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium transition-all ${
              mapMode === "street"
                ? "bg-white text-black"
                : "text-white/80 hover:text-white"
            }`}
          >
            {lang === "zh" ? "地图" : "MAP"}
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 font-mono text-[10px] font-medium text-white/95 backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          {clock}
        </span>
      </div>

      {/* Bottom HUD: Guangzhou Location Badge + Zoom & Recenter */}
      <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-10 flex items-end justify-between gap-2">
        <div>
          <div className="text-[16px] font-semibold tracking-tight text-white drop-shadow-sm">
            {lang === "zh" ? "广州 · 珠江新城" : "Guangzhou, China"}
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] text-white/75">
            23.12° N, 113.32° E · UTC+8
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="Zoom in"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/55 font-mono text-xs text-white backdrop-blur-md transition hover:bg-black/80"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="Zoom out"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/55 font-mono text-xs text-white backdrop-blur-md transition hover:bg-black/80"
          >
            −
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            title={lang === "zh" ? "回到广州中心" : "Recenter Guangzhou"}
            aria-label="Recenter map"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
