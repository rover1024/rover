import { useEffect, useRef } from "react";

interface AmbientBackgroundProps {
  enabled: boolean;
  isDark: boolean;
}

interface SnowFlake {
  x: number;
  y: number;
  size: number;
  depth: number;
  vx: number;
  vy: number;
  rotation: number;
  rotSpeed: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  kind: 0 | 1 | 2; // 0 = distant speck, 1 = soft snow orb, 2 = 6-branch crystal
  alpha: number;
}

const SNOW_BACKDROP = {
  light: `
    radial-gradient(ellipse 74% 52% at 50% -4%, rgba(186, 230, 253, 0.58), transparent 64%),
    radial-gradient(ellipse 58% 46% at 88% 84%, rgba(224, 231, 255, 0.54), transparent 64%),
    radial-gradient(ellipse 54% 44% at 10% 72%, rgba(207, 250, 254, 0.42), transparent 64%),
    linear-gradient(170deg, #e8f1fc 0%, #f1f6fc 50%, #ebf1fa 100%)
  `,
  dark: `
    radial-gradient(ellipse 68% 46% at 50% -6%, rgba(56, 189, 248, 0.17), transparent 66%),
    radial-gradient(ellipse 54% 44% at 86% 88%, rgba(99, 102, 241, 0.15), transparent 64%),
    linear-gradient(175deg, #050a14 0%, #081120 55%, #060912 100%)
  `,
} as const;

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function createCrystalSprite(isDark: boolean): HTMLCanvasElement {
  const size = 64;
  const half = size / 2;
  const r = 24;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const c = off.getContext("2d");
  if (!c) return off;

  c.translate(half, half);

  // Subtle icy halo behind crystal so it stays crisp on both light and dark skies
  const halo = c.createRadialGradient(0, 0, 2, 0, 0, r + 4);
  if (isDark) {
    halo.addColorStop(0, "rgba(224, 242, 254, 0.35)");
    halo.addColorStop(1, "rgba(224, 242, 254, 0)");
  } else {
    halo.addColorStop(0, "rgba(255, 255, 255, 0.65)");
    halo.addColorStop(0.65, "rgba(147, 197, 253, 0.22)");
    halo.addColorStop(1, "rgba(147, 197, 253, 0)");
  }
  c.fillStyle = halo;
  c.beginPath();
  c.arc(0, 0, r + 4, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = isDark
    ? "rgba(224, 242, 254, 0.94)"
    : "rgba(96, 165, 250, 0.68)";
  c.lineWidth = 2.2;
  c.lineCap = "round";

  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -r);
    c.moveTo(0, -r * 0.54);
    c.lineTo(-r * 0.26, -r * 0.76);
    c.moveTo(0, -r * 0.54);
    c.lineTo(r * 0.26, -r * 0.76);
    c.moveTo(0, -r * 0.3);
    c.lineTo(-r * 0.16, -r * 0.44);
    c.moveTo(0, -r * 0.3);
    c.lineTo(r * 0.16, -r * 0.44);
    c.stroke();
  }

  c.beginPath();
  c.arc(0, 0, 3.2, 0, Math.PI * 2);
  c.fillStyle = "#ffffff";
  c.fill();

  return off;
}

function createOrbSprite(isDark: boolean, size: number): HTMLCanvasElement {
  const half = size / 2;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const c = off.getContext("2d");
  if (!c) return off;

  const grad = c.createRadialGradient(half, half, 0, half, half, half);
  if (isDark) {
    grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    grad.addColorStop(0.45, "rgba(186, 230, 253, 0.52)");
    grad.addColorStop(1, "rgba(186, 230, 253, 0)");
  } else {
    grad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
    grad.addColorStop(0.5, "rgba(147, 197, 253, 0.48)");
    grad.addColorStop(1, "rgba(147, 197, 253, 0)");
  }
  c.fillStyle = grad;
  c.beginPath();
  c.arc(half, half, half, 0, Math.PI * 2);
  c.fill();

  return off;
}

function computeFlakeCount(width: number, height: number): number {
  const area = width * height;
  // ~44 on iPhone (390x844), ~70 on iPad (768x1024), ~92 on laptop (1280x800), ~108 on desktop (1440x900)
  return Math.round(Math.min(120, Math.max(40, area / 11_800)));
}

function createFlake(width: number, height: number, index: number, randomY: boolean): SnowFlake {
  const roll = index % 10;
  const kind: 0 | 1 | 2 = roll < 4 ? 0 : roll < 7 ? 1 : 2;
  const depth =
    kind === 0 ? rand(0.35, 0.65) : kind === 1 ? rand(0.6, 0.98) : rand(0.75, 1.2);
  const size =
    kind === 0
      ? rand(4.5, 8) * depth
      : kind === 1
        ? rand(8.5, 15) * depth
        : rand(12, 22) * depth;

  return {
    x: rand(-20, width + 20),
    y: randomY ? rand(0, height) : rand(-30, -8),
    size,
    depth,
    vx: rand(-11, 11) * depth,
    vy: rand(18, 44) * depth,
    rotation: rand(0, Math.PI * 2),
    rotSpeed: rand(-0.65, 0.65),
    swayPhase: rand(0, Math.PI * 2),
    swayFreq: rand(0.65, 1.25),
    swayAmp: rand(10, 22) * depth,
    kind,
    alpha:
      kind === 0
        ? rand(0.38, 0.68)
        : kind === 1
          ? rand(0.5, 0.85)
          : rand(0.48, 0.82),
  };
}

export default function AmbientBackground({
  enabled,
  isDark,
}: AmbientBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // Pre-rendered offscreen sprites (zero gradient/path allocations per frame)
    const speckSprite = createOrbSprite(isDark, 24);
    const orbSprite = createOrbSprite(isDark, 48);
    const crystalSprite = createCrystalSprite(isDark);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const flakes: SnowFlake[] = [];
    const syncPool = (initial: boolean) => {
      const target = computeFlakeCount(width, height);
      while (flakes.length < target) {
        flakes.push(createFlake(width, height, flakes.length, initial));
      }
      if (flakes.length > target) {
        flakes.length = target;
      }
    };

    const resize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (
        canvas.width === Math.floor(nextW * nextDpr) &&
        canvas.height === Math.floor(nextH * nextDpr)
      ) {
        return;
      }
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      syncPool(flakes.length === 0);
    };
    resize();

    let pointerWind = 0;
    const hasFinePointer = window.matchMedia("(pointer: fine)").matches;
    const onPointerMove = (e: PointerEvent) => {
      pointerWind = (e.clientX / Math.max(1, width) - 0.5) * 24;
    };
    if (hasFinePointer) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }
    window.addEventListener("resize", resize, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (dt: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const s = flakes[i];
        s.swayPhase += dt * s.swayFreq;
        s.x += (s.vx + Math.sin(s.swayPhase) * s.swayAmp + pointerWind * 0.25 * s.depth) * dt;
        s.y += s.vy * dt;

        if (s.y > height + s.size) {
          s.y = -s.size;
          s.x = rand(-16, width + 16);
        }
        if (s.x < -s.size - 12) s.x = width + s.size;
        else if (s.x > width + s.size + 12) s.x = -s.size;

        ctx.globalAlpha = s.alpha;
        const half = s.size * 0.5;

        if (s.kind === 2) {
          s.rotation += dt * s.rotSpeed;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rotation);
          ctx.drawImage(crystalSprite, -half, -half, s.size, s.size);
          ctx.restore();
        } else {
          const sprite = s.kind === 1 ? orbSprite : speckSprite;
          ctx.drawImage(sprite, s.x - half, s.y - half, s.size, s.size);
        }
      }
      ctx.globalAlpha = 1;
    };

    if (reducedMotion) {
      drawFrame(0);
      return () => {
        if (hasFinePointer) window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("resize", resize);
      };
    }

    const tick = (now: number) => {
      if (document.visibilityState === "hidden") {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      drawFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisChange = () => {
      if (document.visibilityState === "visible" && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      } else if (document.visibilityState === "hidden" && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    document.addEventListener("visibilitychange", onVisChange);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisChange);
      if (hasFinePointer) window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
    };
  }, [enabled, isDark]);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
        style={{
          background: isDark ? SNOW_BACKDROP.dark : SNOW_BACKDROP.light,
          opacity: enabled ? 1 : 0,
        }}
      />
      {enabled ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[1]"
        />
      ) : null}
    </>
  );
}
