import * as THREE from 'three';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

export interface CarSceneProps {
  isDark?: boolean;
  lightsOn?: boolean;
  wingUp?: boolean;
  autoRotate?: boolean;
  resetTrigger?: number;
}

/**
 * Parametric lofted body mesh for the 2025/2026 XPENG Next P7 (E29) fastback coupe.
 * Real dimensions scaled 1 unit = 1m: length ~5.02m, width ~1.97m, height ~1.42m.
 * Oriented with front nose at -X and rear tail at +X.
 */
function buildP7BodyGeometry(): THREE.BufferGeometry {
  // Each station defines cross-section parameters along longitudinal X
  interface Station {
    x: number;
    halfW: number;      // max body half-width at shoulder
    sillY: number;      // bottom rocker / bumper height
    beltY: number;      // shoulder beltline height
    crownY: number;     // center hood / roof / deck height
    crownHalfW: number; // width of upper deck / roof before curve drops
    tumble: number;     // inward tuck of lower sill
  }

  const keyStations: Station[] = [
    { x: -2.48, halfW: 0.66, sillY: 0.22, beltY: 0.45, crownY: 0.49, crownHalfW: 0.44, tumble: 0.14 },
    { x: -2.38, halfW: 0.84, sillY: 0.16, beltY: 0.50, crownY: 0.56, crownHalfW: 0.62, tumble: 0.10 },
    { x: -2.10, halfW: 0.94, sillY: 0.15, beltY: 0.58, crownY: 0.65, crownHalfW: 0.72, tumble: 0.08 },
    { x: -1.68, halfW: 0.985, sillY: 0.15, beltY: 0.68, crownY: 0.73, crownHalfW: 0.76, tumble: 0.07 },
    { x: -1.20, halfW: 0.98, sillY: 0.14, beltY: 0.75, crownY: 0.79, crownHalfW: 0.75, tumble: 0.06 },
    { x: -0.78, halfW: 0.96, sillY: 0.14, beltY: 0.80, crownY: 0.85, crownHalfW: 0.73, tumble: 0.06 },
    { x: -0.15, halfW: 0.96, sillY: 0.14, beltY: 0.83, crownY: 0.88, crownHalfW: 0.74, tumble: 0.06 },
    { x: 0.60, halfW: 0.97, sillY: 0.14, beltY: 0.86, crownY: 0.91, crownHalfW: 0.75, tumble: 0.06 },
    { x: 1.25, halfW: 0.99, sillY: 0.15, beltY: 0.91, crownY: 0.95, crownHalfW: 0.76, tumble: 0.07 },
    { x: 1.75, halfW: 0.975, sillY: 0.18, beltY: 0.93, crownY: 0.96, crownHalfW: 0.74, tumble: 0.09 },
    { x: 2.22, halfW: 0.90, sillY: 0.25, beltY: 0.90, crownY: 0.94, crownHalfW: 0.66, tumble: 0.12 },
    { x: 2.46, halfW: 0.76, sillY: 0.34, beltY: 0.84, crownY: 0.87, crownHalfW: 0.54, tumble: 0.16 },
  ];

  // Smoothly interpolate stations via CatmullRomCurve3-like sampling
  const sampleCount = 46;
  const xs = keyStations.map((s) => s.x);
  const lerpCatmull = (vals: number[], t: number) => {
    const n = vals.length - 1;
    const f = t * n;
    const i = Math.min(n - 1, Math.max(0, Math.floor(f)));
    const u = f - i;
    const p0 = vals[Math.max(0, i - 1)];
    const p1 = vals[i];
    const p2 = vals[Math.min(n, i + 1)];
    const p3 = vals[Math.min(n, i + 2)];
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * u +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
    );
  };

  const stations: Station[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    stations.push({
      x: lerpCatmull(xs, t),
      halfW: lerpCatmull(keyStations.map((s) => s.halfW), t),
      sillY: lerpCatmull(keyStations.map((s) => s.sillY), t),
      beltY: lerpCatmull(keyStations.map((s) => s.beltY), t),
      crownY: lerpCatmull(keyStations.map((s) => s.crownY), t),
      crownHalfW: lerpCatmull(keyStations.map((s) => s.crownHalfW), t),
      tumble: lerpCatmull(keyStations.map((s) => s.tumble), t),
    });
  }

  // Build closed ring of 26 profile points for each station (clockwise looking from +X)
  const buildRing = (s: Station): [number, number, number][] => {
    const w = s.halfW;
    const wb = Math.max(0.2, w - s.tumble);
    const cw = Math.min(w - 0.05, s.crownHalfW);
    const midY = (s.sillY + s.beltY) * 0.5;
    const lowY = s.sillY + (s.beltY - s.sillY) * 0.22;
    const highY = s.beltY + (s.crownY - s.beltY) * 0.62;

    // Carve wheel arch recesses near front axle (-1.48) and rear axle (+1.52)
    const archCut = (x: number, axle: number) => {
      const dx = Math.abs(x - axle);
      const r = 0.43;
      if (dx >= r) return 0;
      return Math.sqrt(r * r - dx * dx);
    };
    const cut = Math.max(archCut(s.x, -1.48), archCut(s.x, 1.52));
    const archSill = s.sillY + cut * 0.72;
    const archInset = cut * 0.18;

    // Right half (+Z) from bottom center to top center, then mirror to left (-Z)
    const rightHalf: [number, number][] = [
      [0, s.sillY],
      [wb * 0.55, s.sillY],
      [wb - archInset, archSill],
      [w - archInset * 0.7, Math.max(lowY, archSill + 0.04)],
      [w, midY],
      [w * 0.995, s.beltY * 0.96],
      [w * 0.96, s.beltY],
      [cw + (w - cw) * 0.52, highY],
      [cw, s.crownY - 0.012],
      [cw * 0.52, s.crownY + 0.008],
      [0, s.crownY + 0.015],
    ];

    const pts: [number, number, number][] = [];
    for (let i = 0; i < rightHalf.length; i++) {
      pts.push([s.x, rightHalf[i][1], rightHalf[i][0]]);
    }
    for (let i = rightHalf.length - 2; i >= 1; i--) {
      pts.push([s.x, rightHalf[i][1], -rightHalf[i][0]]);
    }
    return pts;
  };

  const rings = stations.map(buildRing);
  const ringLen = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings.length; i++) {
    for (let j = 0; j < ringLen; j++) {
      const p = rings[i][j];
      positions.push(p[0], p[1], p[2]);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < ringLen; j++) {
      const nextJ = (j + 1) % ringLen;
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + nextJ;
      const d = i * ringLen + nextJ;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Cap front & rear smoothly
  const frontCenterIdx = positions.length / 3;
  const fS = stations[0];
  positions.push(fS.x - 0.03, (fS.sillY + fS.crownY) * 0.52, 0);
  for (let j = 0; j < ringLen; j++) {
    const nextJ = (j + 1) % ringLen;
    indices.push(frontCenterIdx, j, nextJ);
  }

  const rearCenterIdx = positions.length / 3;
  const rS = stations[stations.length - 1];
  const lastBase = (rings.length - 1) * ringLen;
  positions.push(rS.x + 0.03, (rS.sillY + rS.crownY) * 0.54, 0);
  for (let j = 0; j < ringLen; j++) {
    const nextJ = (j + 1) % ringLen;
    indices.push(rearCenterIdx, lastBase + nextJ, lastBase + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth lofted fastback glasshouse & canopy for XPENG Next P7.
 */
function buildCabinGeometry(): THREE.BufferGeometry {
  interface CabStation {
    x: number;
    baseY: number;
    topY: number;
    baseW: number;
    topW: number;
  }

  const keys: CabStation[] = [
    { x: -0.92, baseY: 0.78, topY: 0.81, baseW: 0.76, topW: 0.68 }, // windshield base
    { x: -0.58, baseY: 0.81, topY: 1.07, baseW: 0.79, topW: 0.64 }, // mid windshield
    { x: -0.18, baseY: 0.84, topY: 1.36, baseW: 0.82, topW: 0.60 }, // header / A-pillar top
    { x: 0.25, baseY: 0.85, topY: 1.42, baseW: 0.83, topW: 0.59 },  // roof apex
    { x: 0.82, baseY: 0.87, topY: 1.36, baseW: 0.82, topW: 0.57 },  // rear cabin fastback
    { x: 1.45, baseY: 0.90, topY: 1.18, baseW: 0.79, topW: 0.56 },  // sweeping rear glass
    { x: 2.02, baseY: 0.92, topY: 0.96, baseW: 0.72, topW: 0.54 },  // rear deck merge
  ];

  const sampleCount = 28;
  const lerp = (arr: number[], t: number) => {
    const n = arr.length - 1;
    const f = t * n;
    const i = Math.min(n - 1, Math.floor(f));
    const u = f - i;
    const p0 = arr[Math.max(0, i - 1)];
    const p1 = arr[i];
    const p2 = arr[Math.min(n, i + 1)];
    const p3 = arr[Math.min(n, i + 2)];
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * u +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
    );
  };

  const rings: [number, number, number][][] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const x = lerp(keys.map((k) => k.x), t);
    const by = lerp(keys.map((k) => k.baseY), t);
    const ty = lerp(keys.map((k) => k.topY), t);
    const bw = lerp(keys.map((k) => k.baseW), t);
    const tw = lerp(keys.map((k) => k.topW), t);

    const right: [number, number][] = [
      [bw, by],
      [bw * 0.94 + tw * 0.06, by + (ty - by) * 0.45],
      [tw + (bw - tw) * 0.25, by + (ty - by) * 0.85],
      [tw, ty - 0.015],
      [tw * 0.5, ty + 0.008],
      [0, ty + 0.014],
    ];
    const ring: [number, number, number][] = [];
    for (let j = 0; j < right.length; j++) ring.push([x, right[j][1], right[j][0]]);
    for (let j = right.length - 2; j >= 0; j--) ring.push([x, right[j][1], -right[j][0]]);
    rings.push(ring);
  }

  const rLen = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < rings.length; i++) {
    for (let j = 0; j < rLen; j++) {
      positions.push(rings[i][j][0], rings[i][j][1], rings[i][j][2]);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < rLen - 1; j++) {
      const a = i * rLen + j;
      const b = (i + 1) * rLen + j;
      const c = (i + 1) * rLen + (j + 1);
      const d = i * rLen + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom 4-spoke X-shaped "菜刀" (Cleaver) machined aero blade wheel geometry.
 * Exactly 4 wide asymmetric directional blades at 45°, 135°, 225°, 315° forming a crisp X.
 */
function buildCleaverBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Asymmetric cleaver blade extending from hub radius (0.075) to outer rim lip (0.285)
  shape.moveTo(0.068, -0.024);
  shape.lineTo(0.286, -0.068);
  shape.lineTo(0.286, 0.036);
  shape.lineTo(0.074, 0.032);
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
}

function XpengCleaverWheel({
  position,
  side,
  bladeGeo,
}: {
  position: [number, number, number];
  side: 1 | -1;
  bladeGeo: THREE.ExtrudeGeometry;
}) {
  // Orient outward face along +Z for right side (side = 1) or -Z for left side (side = -1)
  return (
    <group position={position} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
      {/* Low-profile performance tire */}
      <mesh rotation={[0, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[0.312, 0.068, 22, 48]} />
        <meshStandardMaterial color="#15171c" roughness={0.84} metalness={0.05} />
      </mesh>
      {/* Tire sidewall fill cylinder */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.32, 0.24, 40, 1, true]} />
        <meshStandardMaterial color="#181a20" roughness={0.86} metalness={0.04} />
      </mesh>

      {/* Gloss black deep inner barrel & aero disc */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.01]}>
        <cylinderGeometry args={[0.288, 0.288, 0.21, 40]} />
        <meshPhysicalMaterial
          color="#0b0d12"
          metalness={0.62}
          roughness={0.22}
          clearcoat={0.9}
        />
      </mesh>

      {/* Metallic rim outer lip ring */}
      <mesh position={[0, 0, 0.098]}>
        <torusGeometry args={[0.284, 0.01, 14, 48]} />
        <meshPhysicalMaterial
          color="#dce2eb"
          metalness={0.94}
          roughness={0.14}
          clearcoat={0.6}
        />
      </mesh>

      {/* Brake rotor & dark red caliper behind blades */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]}>
        <cylinderGeometry args={[0.205, 0.205, 0.018, 32]} />
        <meshStandardMaterial color="#7d8694" metalness={0.85} roughness={0.34} />
      </mesh>
      <mesh position={[0.145, 0.03, 0.045]}>
        <boxGeometry args={[0.07, 0.13, 0.045]} />
        <meshStandardMaterial color="#b91c1c" metalness={0.5} roughness={0.28} />
      </mesh>

      {/* EXACTLY 4 MACHINED SILVER "菜刀" CLEAVER BLADES IN AN X SHAPE (45°, 135°, 225°, 315°) */}
      {[0, 1, 2, 3].map((idx) => {
        const angle = Math.PI / 4 + (idx * Math.PI) / 2;
        return (
          <group key={idx} rotation={[0, 0, angle]}>
            {/* Machined silver cleaver spoke */}
            <mesh geometry={bladeGeo} position={[0, 0, 0.088]} castShadow>
              <meshPhysicalMaterial
                color="#e5eaf2"
                metalness={0.95}
                roughness={0.14}
                clearcoat={0.85}
                clearcoatRoughness={0.08}
              />
            </mesh>
            {/* Contrasting gloss-black aero insert alongside each cleaver blade */}
            <mesh position={[0.185, 0.068, 0.086]} rotation={[0, 0, 0.22]}>
              <boxGeometry args={[0.19, 0.032, 0.014]} />
              <meshPhysicalMaterial
                color="#12151c"
                metalness={0.45}
                roughness={0.2}
                clearcoat={1}
              />
            </mesh>
          </group>
        );
      })}

      {/* Center hub cap */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.104]}>
        <cylinderGeometry args={[0.064, 0.068, 0.022, 28]} />
        <meshPhysicalMaterial
          color="#161922"
          metalness={0.7}
          roughness={0.2}
          clearcoat={0.9}
        />
      </mesh>
      <mesh position={[0, 0, 0.116]}>
        <torusGeometry args={[0.056, 0.005, 10, 28]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} />
      </mesh>
    </group>
  );
}

function XpengNextP7Model({
  lightsOn = true,
  wingUp = false,
}: {
  lightsOn: boolean;
  wingUp: boolean;
}) {
  const bodyGeo = useMemo(() => buildP7BodyGeometry(), []);
  const cabinGeo = useMemo(() => buildCabinGeometry(), []);
  const bladeGeo = useMemo(() => buildCleaverBladeGeometry(), []);
  const wingRef = useRef<THREE.Group>(null);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      cabinGeo.dispose();
      bladeGeo.dispose();
    };
  }, [bodyGeo, cabinGeo, bladeGeo]);

  useFrame((_, delta) => {
    if (!wingRef.current) return;
    const targetY = wingUp ? 1.035 : 0.945;
    const targetRot = wingUp ? 0.18 : 0.03;
    wingRef.current.position.y = THREE.MathUtils.lerp(
      wingRef.current.position.y,
      targetY,
      Math.min(1, delta * 7),
    );
    wingRef.current.rotation.z = THREE.MathUtils.lerp(
      wingRef.current.rotation.z,
      targetRot,
      Math.min(1, delta * 7),
    );
  });

  const drlIntensity = lightsOn ? 3.2 : 0.05;
  const tailIntensity = lightsOn ? 2.8 : 0.1;

  return (
    <group position={[0, 0.02, 0]}>
      {/* Sculpted Liquid Metallic Silver Fastback Body */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#cfd6e0"
          metalness={0.88}
          roughness={0.16}
          clearcoat={1.0}
          clearcoatRoughness={0.05}
          envMapIntensity={2.1}
        />
      </mesh>

      {/* Smoked Panoramic Glass Canopy */}
      <mesh geometry={cabinGeo} castShadow>
        <meshPhysicalMaterial
          color="#0a0e16"
          metalness={0.25}
          roughness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.02}
          envMapIntensity={2.4}
        />
      </mesh>

      {/* Gloss-Black Side Skirts & Underbody Floor */}
      <mesh position={[0, 0.135, 0]} castShadow>
        <boxGeometry args={[4.55, 0.07, 1.72]} />
        <meshStandardMaterial color="#0b0d11" roughness={0.4} metalness={0.35} />
      </mesh>

      {/* Front Lower Aero Chin Splitter & Grille (clean, NO license plate) */}
      <mesh position={[-2.34, 0.21, 0]}>
        <boxGeometry args={[0.28, 0.15, 1.56]} />
        <meshPhysicalMaterial color="#0a0c10" roughness={0.24} metalness={0.35} clearcoat={0.6} />
      </mesh>
      <mesh position={[-2.43, 0.155, 0]}>
        <boxGeometry args={[0.14, 0.035, 1.66]} />
        <meshPhysicalMaterial color="#11141c" roughness={0.2} metalness={0.45} clearcoat={0.8} />
      </mesh>

      {/* Front Full-Width Gloss Black Light Visor Band */}
      <mesh position={[-2.455, 0.445, 0]}>
        <boxGeometry args={[0.07, 0.085, 1.44]} />
        <meshPhysicalMaterial color="#07080b" roughness={0.08} metalness={0.3} clearcoat={1} />
      </mesh>

      {/* Signature Front Horizontal Starlight LED Light Bar */}
      <mesh position={[-2.494, 0.468, 0]}>
        <boxGeometry args={[0.016, 0.02, 1.42]} />
        <meshStandardMaterial
          color={lightsOn ? '#ffffff' : '#64748b'}
          emissive="#e8f4ff"
          emissiveIntensity={drlIntensity}
          toneMapped={false}
        />
      </mesh>

      {/* Signature Front Outer Vertical Blade DRLs (Left & Right) */}
      {([-1, 1] as const).map((side) => (
        <group key={`front-blade-${side}`}>
          {/* Vertical / raked front DRL blade */}
          <mesh
            position={[-2.42, 0.365, side * 0.725]}
            rotation={[side * 0.08, side * 0.25, -0.18]}
          >
            <boxGeometry args={[0.018, 0.22, 0.022]} />
            <meshStandardMaterial
              color={lightsOn ? '#ffffff' : '#64748b'}
              emissive="#e8f4ff"
              emissiveIntensity={drlIntensity}
              toneMapped={false}
            />
          </mesh>
          {/* Gloss-black hood-edge slash accent (matches photo!) */}
          <mesh
            position={[-1.68, 0.725, side * 0.79]}
            rotation={[side * 0.05, side * 0.12, 0.17]}
          >
            <boxGeometry args={[1.42, 0.022, 0.042]} />
            <meshPhysicalMaterial color="#090b0f" roughness={0.12} metalness={0.4} clearcoat={1} />
          </mesh>
          {/* Front fender vertical aero breather vent */}
          <mesh position={[-0.96, 0.56, side * 0.962]} rotation={[0, 0, -0.06]}>
            <boxGeometry args={[0.05, 0.26, 0.025]} />
            <meshPhysicalMaterial color="#090b0f" roughness={0.16} metalness={0.4} clearcoat={0.9} />
          </mesh>
          {/* Frameless Black Aero Side Mirror */}
          <group position={[-0.54, 0.89, side * 0.98]}>
            <mesh position={[0.02, -0.04, -side * 0.07]} rotation={[0, 0, -0.3]}>
              <boxGeometry args={[0.07, 0.03, 0.11]} />
              <meshPhysicalMaterial color="#0b0d12" roughness={0.15} metalness={0.45} clearcoat={1} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.17, 0.085, 0.13]} />
              <meshPhysicalMaterial color="#0b0d12" roughness={0.12} metalness={0.45} clearcoat={1} />
            </mesh>
          </group>
          {/* Flush Door Handles (Front & Rear) */}
          <mesh position={[-0.06, 0.76, side * 0.966]}>
            <boxGeometry args={[0.17, 0.024, 0.012]} />
            <meshStandardMaterial color="#8d96a6" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0.78, 0.79, side * 0.975]}>
            <boxGeometry args={[0.16, 0.024, 0.012]} />
            <meshStandardMaterial color="#8d96a6" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* Nose X-Emblem */}
      <group position={[-2.35, 0.578, 0]} rotation={[0, 0, 0.28]}>
        <mesh rotation={[0, 0.65, 0]}>
          <boxGeometry args={[0.11, 0.008, 0.018]} />
          <meshStandardMaterial color="#1f2430" metalness={0.9} roughness={0.18} />
        </mesh>
        <mesh rotation={[0, -0.65, 0]}>
          <boxGeometry args={[0.11, 0.008, 0.018]} />
          <meshStandardMaterial color="#1f2430" metalness={0.9} roughness={0.18} />
        </mesh>
      </group>

      {/* Rear Signature Full-Width Slim Red LED Taillight Bar + Bifurcated Side Blades */}
      <mesh position={[2.465, 0.80, 0]}>
        <boxGeometry args={[0.05, 0.068, 1.48]} />
        <meshPhysicalMaterial color="#08090c" roughness={0.08} clearcoat={1} />
      </mesh>
      <mesh position={[2.492, 0.805, 0]}>
        <boxGeometry args={[0.016, 0.022, 1.45]} />
        <meshStandardMaterial
          color={lightsOn ? '#ff2a4b' : '#581c24'}
          emissive="#ff1744"
          emissiveIntensity={tailIntensity}
          toneMapped={false}
        />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`rear-blade-${side}`}
          position={[2.455, 0.72, side * 0.725]}
          rotation={[side * -0.06, side * -0.18, 0.12]}
        >
          <boxGeometry args={[0.018, 0.17, 0.022]} />
          <meshStandardMaterial
            color={lightsOn ? '#ff2a4b' : '#581c24'}
            emissive="#ff1744"
            emissiveIntensity={tailIntensity}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Active Electric Rear Aero Spoiler (smoothly animated!) */}
      <group ref={wingRef} position={[2.24, 0.945, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.22, 0.022, 1.34]} />
          <meshPhysicalMaterial color="#0c0e13" roughness={0.14} metalness={0.5} clearcoat={1} />
        </mesh>
        {/* Dual wing struts */}
        {([-0.42, 0.42] as const).map((z) => (
          <mesh key={z} position={[-0.02, -0.055, z]}>
            <boxGeometry args={[0.06, 0.11, 0.028]} />
            <meshStandardMaterial color="#11141b" metalness={0.7} roughness={0.28} />
          </mesh>
        ))}
      </group>

      {/* Rear Gloss-Black Aero Diffuser */}
      <mesh position={[2.35, 0.30, 0]}>
        <boxGeometry args={[0.24, 0.17, 1.50]} />
        <meshPhysicalMaterial color="#090b0f" roughness={0.25} metalness={0.4} clearcoat={0.7} />
      </mesh>
      {[-0.45, -0.15, 0.15, 0.45].map((z) => (
        <mesh key={z} position={[2.45, 0.25, z]}>
          <boxGeometry args={[0.08, 0.11, 0.022]} />
          <meshStandardMaterial color="#181c24" metalness={0.5} roughness={0.3} />
        </mesh>
      ))}

      {/* 4 Wheels with EXACT 4-Spoke X-Shaped "菜刀" Cleaver Rims */}
      <XpengCleaverWheel position={[-1.48, 0.365, 0.88]} side={1} bladeGeo={bladeGeo} />
      <XpengCleaverWheel position={[-1.48, 0.365, -0.88]} side={-1} bladeGeo={bladeGeo} />
      <XpengCleaverWheel position={[1.52, 0.365, 0.88]} side={1} bladeGeo={bladeGeo} />
      <XpengCleaverWheel position={[1.52, 0.365, -0.88]} side={-1} bladeGeo={bladeGeo} />
    </group>
  );
}

function CameraController({
  autoRotate,
  resetTrigger,
}: {
  autoRotate: boolean;
  resetTrigger: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const [userInteracting, setUserInteracting] = useState(false);

  useEffect(() => {
    if (resetTrigger === 0) return;
    camera.position.set(-4.35, 1.48, 3.65);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0.56, 0);
      controlsRef.current.update();
    }
  }, [resetTrigger, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      target={[0, 0.56, 0]}
      enablePan={false}
      enableZoom={true}
      minDistance={3.4}
      maxDistance={8.4}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2 - 0.04}
      enableDamping
      dampingFactor={0.055}
      autoRotate={autoRotate && !userInteracting}
      autoRotateSpeed={0.65}
      onStart={() => setUserInteracting(true)}
      onEnd={() => setUserInteracting(false)}
    />
  );
}

export default function CarScene({
  isDark = true,
  lightsOn = true,
  wingUp = false,
  autoRotate = true,
  resetTrigger = 0,
}: CarSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-4.35, 1.48, 3.65], fov: 32, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
      style={{ background: 'transparent', width: '100%', height: '100%', touchAction: 'none' }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={isDark ? 0.35 : 0.72} />
        <spotLight
          position={[-5, 8, 5]}
          angle={0.42}
          penumbra={0.9}
          intensity={isDark ? 2.4 : 1.8}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0002}
        />
        <directionalLight
          position={[5, 4, -4]}
          intensity={isDark ? 1.15 : 0.9}
          color={isDark ? '#bcd4ff' : '#ffffff'}
        />

        <XpengNextP7Model lightsOn={lightsOn} wingUp={wingUp} />

        {/* Subtle glossy turntable floor reflection ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
          <ringGeometry args={[2.52, 2.55, 72]} />
          <meshBasicMaterial
            color={isDark ? '#38bdf8' : '#0f172a'}
            transparent
            opacity={isDark ? 0.18 : 0.12}
          />
        </mesh>

        <ContactShadows
          position={[0, 0.004, 0]}
          opacity={isDark ? 0.85 : 0.42}
          scale={9.5}
          blur={1.85}
          far={2.6}
          color={isDark ? '#020409' : '#0f172a'}
        />

        {/* Studio Softbox HDRI Lightformers for realistic liquid-silver car paint reflections */}
        <Environment resolution={256} frames={1}>
          {/* Main overhead keynote strip */}
          <Lightformer
            form="rect"
            intensity={isDark ? 3.2 : 2.6}
            position={[0, 5.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[9, 2.2, 1]}
            color="#ffffff"
          />
          {/* Front-left cool rim strip */}
          <Lightformer
            form="rect"
            intensity={isDark ? 2.2 : 1.5}
            position={[-6, 2.2, 4]}
            rotation={[0, Math.PI / 3, 0]}
            scale={[6, 1.2, 1]}
            color="#dbeafe"
          />
          {/* Rear-right titanium accent strip */}
          <Lightformer
            form="rect"
            intensity={isDark ? 1.8 : 1.4}
            position={[6, 2.4, -4]}
            rotation={[0, -Math.PI / 3, 0]}
            scale={[6, 1.0, 1]}
            color={isDark ? '#93c5fd' : '#f1f5f9'}
          />
          {/* Side horizon fill */}
          <Lightformer
            form="ring"
            intensity={isDark ? 1.1 : 1.6}
            position={[0, 1.5, 7]}
            scale={6}
            color="#ffffff"
          />
        </Environment>

        <CameraController autoRotate={autoRotate} resetTrigger={resetTrigger} />
      </Suspense>
    </Canvas>
  );
}
