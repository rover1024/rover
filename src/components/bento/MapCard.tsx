import { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import type { mapLayers, MapStyle } from "../../lib/mapTiles";
import { SITE_COPY, type Lang } from "../../config/copy";

interface MapCardProps {
  lang: Lang;
  isDark: boolean;
}

type MapMode = "satellite" | "street";

// Swasey Hall, Guangzhou South Campus (OpenStreetMap way 301319540).
const CAMPUS_WGS84 = [23.09826, 113.29275] as const;
// Amap renders the same landmark in GCJ-02 on its satellite and street layers.
const CAMPUS_AMAP: [number, number] = [23.09560, 113.29811];
const CAMPUS_ZOOM = 16;

function formatGuangzhouTime(): string {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const gz = new Date(utc + 8 * 3600000);
  const hh = String(gz.getHours()).padStart(2, "0");
  const mm = String(gz.getMinutes()).padStart(2, "0");
  const ss = String(gz.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function GuangzhouClock() {
  const [clock, setClock] = useState<string>("--:--:--");

  useEffect(() => {
    setClock(formatGuangzhouTime());
    const timer = window.setInterval(() => {
      setClock(formatGuangzhouTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <>{clock}</>;
}

export default function MapCard({ lang, isDark }: MapCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ map: L.Map; layers: typeof mapLayers } | null>(null);
  const [retry, setRetry] = useState(0);
  const [incomplete, setIncomplete] = useState(false);
  const [mapMode, setMapMode] = useState<MapMode>("satellite");
  const style: MapStyle = mapMode === "satellite" ? "satellite" : lang === "zh" ? "streetZh" : "streetEn";

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    let instance: L.Map | undefined;
    let hasUserMoved = false;

    const initLeaflet = async () => {
      const { leaflet, mapLayers } = await import("../../lib/mapTiles");
      if (cancelled || !containerRef.current) return;

      const map = leaflet.map(containerRef.current, {
        center: CAMPUS_AMAP,
        zoom: CAMPUS_ZOOM,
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
        .marker(CAMPUS_AMAP, { icon: pulseIcon, interactive: false })
        .addTo(map);

      instance = map;
      setView({ map, layers: mapLayers });

      // Keep map & center pin perfectly aligned only when container dimensions meaningfully change
      let lastW = 0;
      let lastH = 0;
      ro = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (rect && Math.abs(rect.width - lastW) < 1 && Math.abs(rect.height - lastH) < 1) {
          return;
        }
        if (rect) {
          lastW = rect.width;
          lastH = rect.height;
        }
        map.invalidateSize({ animate: false });
        if (!hasUserMoved) {
          map.setView(CAMPUS_AMAP, map.getZoom(), { animate: false });
        }
      });
      ro.observe(containerRef.current);

      window.setTimeout(() => {
        if (!cancelled) {
          map.invalidateSize({ animate: false });
          if (!hasUserMoved) {
            map.setView(CAMPUS_AMAP, CAMPUS_ZOOM, { animate: false });
          }
        }
      }, 450);
    };

    initLeaflet();

    return () => {
      cancelled = true;
      ro?.disconnect();
      instance?.remove();
    };
  }, []);

  useEffect(() => {
    if (!view) return;
    const missing = new Set<HTMLElement>();
    const onError = ({ tile }: L.TileErrorEvent) => {
      missing.add(tile);
      setIncomplete(true);
    };
    const onUnload = ({ tile }: L.TileEvent) => {
      if (missing.delete(tile)) setIncomplete(missing.size > 0);
    };
    setIncomplete(false);
    const layers = view.layers(style);
    for (const layer of layers) {
      layer.on("tileerror", onError).on("tileunload", onUnload).addTo(view.map);
    }
    return () => {
      for (const layer of layers) layer.off("tileerror", onError).off("tileunload", onUnload).remove();
    };
  }, [view, style, retry]);

  const handleRecenter = () => {
    view?.map.flyTo(CAMPUS_AMAP, CAMPUS_ZOOM, { duration: 0.65 });
  };

  const handleZoom = (delta: number) => {
    if (view) view.map.setZoom(view.map.getZoom() + delta);
  };

  const m = SITE_COPY[lang].map;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[22px]">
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
            className={`min-w-[42px] cursor-pointer rounded-full px-2.5 py-0.5 text-center font-mono text-[10px] font-medium transition-all ${
              mapMode === "satellite"
                ? "bg-white text-black"
                : "text-white/80 hover:text-white"
            }`}
          >
            {m.satMode}
          </button>
          <button
            type="button"
            onClick={() => setMapMode("street")}
            className={`min-w-[42px] cursor-pointer rounded-full px-2.5 py-0.5 text-center font-mono text-[10px] font-medium transition-all ${
              mapMode === "street"
                ? "bg-white text-black"
                : "text-white/80 hover:text-white"
            }`}
          >
            {m.mapMode}
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 font-mono text-[10px] font-medium text-white/95 backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <GuangzhouClock />
        </span>
      </div>

      {incomplete && (
        <div className="absolute left-3.5 top-12 z-10 rounded-lg bg-black/75 px-2.5 py-1.5 text-xs text-white">
          <span role="status">{m.incompleteMsg}</span>
          <button type="button" onClick={() => setRetry((n) => n + 1)} className="ml-2 underline">
            {m.retry}
          </button>
        </div>
      )}

      {/* Bottom HUD: SYSU South Campus Badge + Zoom & Recenter */}
      <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 z-10 flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-1 text-[15px] font-semibold tracking-tight text-white drop-shadow-sm">
            <span
              className={`col-start-1 row-start-1 w-full truncate transition-opacity duration-200 motion-reduce:transition-none ${
                lang === "zh"
                  ? "opacity-100 visible"
                  : "pointer-events-none invisible select-none opacity-0"
              }`}
              aria-hidden={lang !== "zh"}
            >
              {SITE_COPY.zh.map.location}
            </span>
            <span
              className={`col-start-1 row-start-1 w-full truncate transition-opacity duration-200 motion-reduce:transition-none ${
                lang === "en"
                  ? "opacity-100 visible"
                  : "pointer-events-none invisible select-none opacity-0"
              }`}
              aria-hidden={lang !== "en"}
            >
              {SITE_COPY.en.map.location}
            </span>
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] text-white/75">
            {CAMPUS_WGS84[0].toFixed(5)}° N, {CAMPUS_WGS84[1].toFixed(5)}° E · UTC+8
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
            title={m.recenterTip}
            aria-label={m.recenterTip}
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
