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
 * Smooth Catmull-Rom 1D spline sampler across control knots.
 */
function sampleCurve(knots: number[], t: number): number {
  const n = knots.length - 1;
  const f = Math.max(0, Math.min(1, t)) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const u = f - i;
  const p0 = knots[Math.max(0, i - 1)];
  const p1 = knots[i];
  const p2 = knots[Math.min(n, i + 1)];
  const p3 = knots[Math.min(n, i + 2)];
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

/**
 * Guarantee strictly outward-pointing triangle winding & smooth normals.
 */
function ensureOutwardWinding(geo: THREE.BufferGeometry, center: THREE.Vector3) {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  if (!idx) return;

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const triCenter = new THREE.Vector3();
  const normal = new THREE.Vector3();

  let signedSum = 0;
  const arr = idx.array;
  for (let i = 0; i < arr.length; i += 3) {
    a.fromBufferAttribute(pos, arr[i]);
    b.fromBufferAttribute(pos, arr[i + 1]);
    c.fromBufferAttribute(pos, arr[i + 2]);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac);
    triCenter.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(center);
    signedSum += normal.dot(triCenter);
  }

  if (signedSum < 0) {
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
      (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
    }
    idx.needsUpdate = true;
  }
  geo.computeVertexNormals();
}

/**
 * Precision-sculpted XPENG Next P7 (E29) Lower & Mid Body Shell.
 * Authentic GT fastback proportions: 5.02m L x 1.97m W x 1.40m H, 3.01m wheelbase.
 * Clean crisp nose, wide taut fenders clearing the 20" wheels with zero clipping,
 * sleek Kammback rear tail.
 */
function buildLowerBodyGeometry(): THREE.BufferGeometry {
  interface Knot {
    x: number;
    halfW: number;
    sillY: number;
    beltY: number;
    deckY: number;
    deckW: number;
    tuck: number;
  }

  const knots: Knot[] = [
    // Sharp crisp cyber-nose (vertical front edge, flat sculpted hood)
    { x: -2.50, halfW: 0.72, sillY: 0.24, beltY: 0.50, deckY: 0.53, deckW: 0.58, tuck: 0.12 },
    { x: -2.41, halfW: 0.87, sillY: 0.17, beltY: 0.57, deckY: 0.61, deckW: 0.72, tuck: 0.08 },
    { x: -2.14, halfW: 0.955, sillY: 0.15, beltY: 0.68, deckY: 0.72, deckW: 0.78, tuck: 0.06 },
    // Front fender crown cleanly clearing front axle (-1.50)
    { x: -1.50, halfW: 0.995, sillY: 0.15, beltY: 0.78, deckY: 0.80, deckW: 0.81, tuck: 0.05 },
    // Cowl / windshield base
    { x: -0.92, halfW: 0.975, sillY: 0.15, beltY: 0.82, deckY: 0.84, deckW: 0.79, tuck: 0.05 },
    // Sleek taut GT doors
    { x: -0.15, halfW: 0.96, sillY: 0.15, beltY: 0.84, deckY: 0.86, deckW: 0.78, tuck: 0.05 },
    { x: 0.65, halfW: 0.975, sillY: 0.15, beltY: 0.87, deckY: 0.89, deckW: 0.79, tuck: 0.05 },
    // Muscular rear haunch cleanly clearing rear axle (+1.50)
    { x: 1.50, halfW: 1.005, sillY: 0.16, beltY: 0.93, deckY: 0.96, deckW: 0.80, tuck: 0.06 },
    { x: 2.04, halfW: 0.955, sillY: 0.21, beltY: 0.92, deckY: 0.95, deckW: 0.74, tuck: 0.09 },
    // Crisp vertical Kammback rear tail
    { x: 2.40, halfW: 0.865, sillY: 0.29, beltY: 0.87, deckY: 0.90, deckW: 0.66, tuck: 0.11 },
    { x: 2.50, halfW: 0.76, sillY: 0.34, beltY: 0.82, deckY: 0.85, deckW: 0.56, tuck: 0.14 },
  ];

  const steps = 72;
  const g = <K extends keyof Knot>(key: K) => knots.map((k) => k[key]);
  const xs = g('x');
  const hws = g('halfW');
  const sys = g('sillY');
  const bys = g('beltY');
  const dys = g('deckY');
  const dws = g('deckW');
  const tks = g('tuck');

  const rings: [number, number, number][][] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = sampleCurve(xs, t);
    const w = sampleCurve(hws, t);
    const sy = sampleCurve(sys, t);
    const by = sampleCurve(bys, t);
    const dy = sampleCurve(dys, t);
    const dw = Math.min(w - 0.035, sampleCurve(dws, t));
    const tk = sampleCurve(tks, t);

    // Circular wheel-arch cutouts around front (-1.50) and rear (+1.50) axles
    const archCut = (axleX: number) => {
      const dx = Math.abs(x - axleX);
      const r = 0.425;
      if (dx >= r) return 0;
      return Math.sqrt(1 - (dx / r) * (dx / r));
    };
    const cut = Math.max(archCut(-1.50), archCut(1.50));

    // Wheel arch rises smoothly up to y = 0.735 without ever breaking the fender crown (0.78+)
    const sillLift = Math.min(by - 0.05, sy + cut * 0.57);
    const sillIn = w - tk - cut * 0.22;
    const lowW = w - tk * 0.32 - cut * 0.16;
    const lowY = Math.max(sy + (by - sy) * 0.28, sillLift + 0.015);
    const midY = Math.max(sy + (by - sy) * 0.62, sillLift + 0.035);

    // Subtle concave lower-door aero scallop between axles
    const doorT = x > -0.95 && x < 0.95 ? Math.sin(((x + 0.95) / 1.9) * Math.PI) : 0;
    const doorScallop = doorT * 0.025;

    const half: [number, number][] = [
      [0, sy],
      [Math.max(0.16, sillIn * 0.62), sy],
      [Math.max(0.26, sillIn), sillLift],
      [Math.max(0.36, lowW - doorScallop), lowY],
      [w - doorScallop * 0.5, midY],
      [w, sy + (by - sy) * 0.86],
      [w * 0.985, by],
      [dw + (w - dw) * 0.52, by + (dy - by) * 0.64],
      [dw, dy - 0.008],
      [dw * 0.5, dy + 0.008],
      [0, dy + 0.014],
    ];

    const ring: [number, number, number][] = [];
    for (let j = 0; j < half.length; j++) ring.push([x, half[j][1], half[j][0]]);
    for (let j = half.length - 2; j >= 1; j--) ring.push([x, half[j][1], -half[j][0]]);
    rings.push(ring);
  }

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
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Smooth front & rear caps
  const fCenter = positions.length / 3;
  positions.push(-2.515, 0.40, 0);
  for (let j = 0; j < ringLen; j++) {
    indices.push(fCenter, (j + 1) % ringLen, j);
  }

  const rCenter = positions.length / 3;
  const lastBase = (rings.length - 1) * ringLen;
  positions.push(2.515, 0.62, 0);
  for (let j = 0; j < ringLen; j++) {
    indices.push(rCenter, lastBase + j, lastBase + ((j + 1) % ringLen));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  ensureOutwardWinding(geo, new THREE.Vector3(0, 0.55, 0));
  return geo;
}

/**
 * Low-slung sweeping fastback panoramic glass canopy (0.201 Cd silhouette).
 */
function buildFastbackGreenhouseGeometry(): THREE.BufferGeometry {
  interface CabKnot {
    x: number;
    baseY: number;
    topY: number;
    baseW: number;
    topW: number;
  }

  const knots: CabKnot[] = [
    { x: -1.04, baseY: 0.79, topY: 0.82, baseW: 0.78, topW: 0.68 },
    { x: -0.66, baseY: 0.82, topY: 1.07, baseW: 0.82, topW: 0.64 },
    { x: -0.18, baseY: 0.84, topY: 1.32, baseW: 0.84, topW: 0.61 },
    { x: 0.26, baseY: 0.86, topY: 1.375, baseW: 0.84, topW: 0.60 },
    { x: 0.82, baseY: 0.88, topY: 1.32, baseW: 0.83, topW: 0.58 },
    { x: 1.46, baseY: 0.91, topY: 1.15, baseW: 0.79, topW: 0.56 },
    { x: 2.04, baseY: 0.93, topY: 0.99, baseW: 0.73, topW: 0.54 },
    { x: 2.28, baseY: 0.91, topY: 0.93, baseW: 0.66, topW: 0.48 },
  ];

  const steps = 42;
  const xs = knots.map((k) => k.x);
  const bys = knots.map((k) => k.baseY);
  const tys = knots.map((k) => k.topY);
  const bws = knots.map((k) => k.baseW);
  const tws = knots.map((k) => k.topW);

  const rings: [number, number, number][][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = sampleCurve(xs, t);
    const by = sampleCurve(bys, t);
    const ty = sampleCurve(tys, t);
    const bw = sampleCurve(bws, t);
    const tw = sampleCurve(tws, t);

    const half: [number, number][] = [
      [0, by - 0.06],
      [bw, by - 0.04],
      [bw, by + 0.02],
      [bw * 0.91 + tw * 0.09, by + (ty - by) * 0.44],
      [tw + (bw - tw) * 0.24, by + (ty - by) * 0.84],
      [tw, ty - 0.014],
      [tw * 0.5, ty + 0.008],
      [0, ty + 0.015],
    ];

    const ring: [number, number, number][] = [];
    for (let j = 0; j < half.length; j++) ring.push([x, half[j][1], half[j][0]]);
    for (let j = half.length - 2; j >= 1; j--) ring.push([x, half[j][1], -half[j][0]]);
    rings.push(ring);
  }

  const ringLen = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings.length; i++) {
    for (let j = 0; j < ringLen; j++) {
      positions.push(rings[i][j][0], rings[i][j][1], rings[i][j][2]);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < ringLen; j++) {
      const nextJ = (j + 1) % ringLen;
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + nextJ;
      const d = i * ringLen + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  ensureOutwardWinding(geo, new THREE.Vector3(0.4, 1.0, 0));
  return geo;
}

/**
 * Starlight Silver roof arch rails & curved flush hood-fender slash trims.
 */
function buildRoofRailGeometry(side: 1 | -1): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 0.815, side * 0.785),
    new THREE.Vector3(-0.56, 1.11, side * 0.675),
    new THREE.Vector3(-0.12, 1.33, side * 0.615),
    new THREE.Vector3(0.32, 1.372, side * 0.605),
    new THREE.Vector3(0.86, 1.315, side * 0.595),
    new THREE.Vector3(1.50, 1.145, side * 0.625),
    new THREE.Vector3(2.10, 0.965, side * 0.725),
  ]);
  return new THREE.TubeGeometry(curve, 36, 0.036, 12, false);
}

function buildHoodSlashGeometry(side: 1 | -1): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.36, 0.605, side * 0.76),
    new THREE.Vector3(-2.05, 0.71, side * 0.80),
    new THREE.Vector3(-1.55, 0.79, side * 0.825),
    new THREE.Vector3(-1.02, 0.835, side * 0.80),
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.018, 8, false);
}

/**
 * Curved front light bar following the exact nose contour of the XPENG Next P7.
 */
function buildCurvedFrontBarGeometry(xBase: number, yPos: number, radius = 0.012): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(xBase + 0.085, yPos - 0.004, -0.78),
    new THREE.Vector3(xBase + 0.025, yPos, -0.44),
    new THREE.Vector3(xBase, yPos + 0.004, 0),
    new THREE.Vector3(xBase + 0.025, yPos, 0.44),
    new THREE.Vector3(xBase + 0.085, yPos - 0.004, 0.78),
  ]);
  return new THREE.TubeGeometry(curve, 32, radius, 10, false);
}

/**
 * Exact 4-Spoke X-Shaped "菜刀" (Cleaver) 20" Sport Wheel from XPENG Next P7:
 * - 4 bold, wide, flat brushed-silver blades in a crisp X (45°, 135°, 225°, 315°)
 * - 4 dark dual-slit cross-spokes (+) at 0°, 90°, 180°, 270°
 * - Open hollow barrel revealing drilled brake rotor & vivid orange-red Brembo caliper!
 */
function buildCleaverSpokeGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.056, -0.048);
  s.lineTo(0.284, -0.066);
  s.lineTo(0.284, 0.066);
  s.lineTo(0.056, 0.048);
  s.closePath();

  return new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
}

function XpengFourSpokeXWheel({
  position,
  side,
  spokeGeo,
}: {
  position: [number, number, number];
  side: 1 | -1;
  spokeGeo: THREE.ExtrudeGeometry;
}) {
  return (
    <group position={position} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
      {/* Low-profile 20" Performance Tire */}
      <mesh castShadow receiveShadow>
        <torusGeometry args={[0.31, 0.066, 24, 52]} />
        <meshStandardMaterial color="#15171d" roughness={0.84} metalness={0.04} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.358, 0.358, 0.24, 48, 1, true]} />
        <meshStandardMaterial color="#181b22" roughness={0.86} metalness={0.04} />
      </mesh>

      {/* Open Hollow Gloss-Black Outer Barrel + Recessed Backplate */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.292, 0.292, 0.21, 44, 1, true]} />
        <meshPhysicalMaterial
          color="#0a0c11"
          metalness={0.68}
          roughness={0.2}
          clearcoat={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.085]}>
        <cylinderGeometry args={[0.29, 0.29, 0.015, 44]} />
        <meshStandardMaterial color="#090b10" roughness={0.5} metalness={0.5} />
      </mesh>

      {/* Machined Silver Outer Rim Lip */}
      <mesh position={[0, 0, 0.104]}>
        <torusGeometry args={[0.289, 0.011, 14, 52]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.14} clearcoat={0.85} />
      </mesh>

      {/* Visible Drilled Metallic Brake Rotor + Vivid Orange-Red Brembo Caliper */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.012]}>
        <cylinderGeometry args={[0.228, 0.228, 0.016, 40]} />
        <meshStandardMaterial color="#94a0b2" metalness={0.88} roughness={0.28} />
      </mesh>
      <mesh position={[0.17, 0.01, 0.042]}>
        <boxGeometry args={[0.078, 0.16, 0.05]} />
        <meshPhysicalMaterial color="#f04a10" metalness={0.3} roughness={0.2} clearcoat={0.95} />
      </mesh>

      {/* 4 Gloss-Black Dual-Slit Cross Spokes (+ at 0°, 90°, 180°, 270°) */}
      {[0, 1, 2, 3].map((idx) => (
        <group key={`plus-${idx}`} rotation={[0, 0, (idx * Math.PI) / 2]}>
          <mesh position={[0.175, 0.024, 0.082]}>
            <boxGeometry args={[0.22, 0.016, 0.016]} />
            <meshPhysicalMaterial color="#121620" metalness={0.7} roughness={0.18} clearcoat={1} />
          </mesh>
          <mesh position={[0.175, -0.024, 0.082]}>
            <boxGeometry args={[0.22, 0.016, 0.016]} />
            <meshPhysicalMaterial color="#121620" metalness={0.7} roughness={0.18} clearcoat={1} />
          </mesh>
        </group>
      ))}

      {/* EXACTLY 4 WIDE BRUSHED-SILVER "菜刀" CLEAVER BLADES IN A BOLD X (45°, 135°, 225°, 315°) */}
      {[0, 1, 2, 3].map((idx) => (
        <group key={`xblade-${idx}`} rotation={[0, 0, Math.PI / 4 + (idx * Math.PI) / 2]}>
          <mesh geometry={spokeGeo} position={[0, 0, 0.094]} castShadow>
            <meshPhysicalMaterial
              color="#eaf0f8"
              metalness={0.96}
              roughness={0.13}
              clearcoat={0.9}
              clearcoatRoughness={0.06}
            />
          </mesh>
        </group>
      ))}

      {/* Center Dark Metallic Horizontal XPENG Cap Bar */}
      <mesh position={[0, 0, 0.116]}>
        <boxGeometry args={[0.148, 0.044, 0.016]} />
        <meshPhysicalMaterial color="#181c26" metalness={0.8} roughness={0.2} clearcoat={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.125]}>
        <boxGeometry args={[0.082, 0.008, 0.004]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} />
      </mesh>
    </group>
  );
}

/**
 * Full Starlight Silver (星月银) XPENG Next P7 3D Assembly.
 */
function XpengNextP7StarlightSilver({
  lightsOn = true,
  wingUp = false,
}: {
  lightsOn: boolean;
  wingUp: boolean;
}) {
  const bodyGeo = useMemo(() => buildLowerBodyGeometry(), []);
  const cabinGeo = useMemo(() => buildFastbackGreenhouseGeometry(), []);
  const roofRailR = useMemo(() => buildRoofRailGeometry(1), []);
  const roofRailL = useMemo(() => buildRoofRailGeometry(-1), []);
  const slashR = useMemo(() => buildHoodSlashGeometry(1), []);
  const slashL = useMemo(() => buildHoodSlashGeometry(-1), []);
  const frontVisorGeo = useMemo(() => buildCurvedFrontBarGeometry(-2.49, 0.485, 0.042), []);
  const frontDrlGeo = useMemo(() => buildCurvedFrontBarGeometry(-2.518, 0.512, 0.012), []);
  const spokeGeo = useMemo(() => buildCleaverSpokeGeometry(), []);
  const wingRef = useRef<THREE.Group>(null);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      cabinGeo.dispose();
      roofRailR.dispose();
      roofRailL.dispose();
      slashR.dispose();
      slashL.dispose();
      frontVisorGeo.dispose();
      frontDrlGeo.dispose();
      spokeGeo.dispose();
    };
  }, [
    bodyGeo,
    cabinGeo,
    roofRailR,
    roofRailL,
    slashR,
    slashL,
    frontVisorGeo,
    frontDrlGeo,
    spokeGeo,
  ]);

  useFrame((_, delta) => {
    if (!wingRef.current) return;
    const targetY = wingUp ? 1.03 : 0.945;
    const targetRot = wingUp ? 0.2 : 0.03;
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

  const drlGlow = lightsOn ? 3.5 : 0.06;
  const tailGlow = lightsOn ? 3.2 : 0.08;

  // Starlight Silver (星月银) clearcoat metallic finish
  const starlightSilverProps = {
    color: '#d6dce6',
    metalness: 0.85,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.05,
  };

  return (
    <group position={[0, 0.01, 0]}>
      {/* 1. Sculpted Starlight Silver Fastback Body */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial {...starlightSilverProps} />
      </mesh>

      {/* 2. Smoked Panoramic Glass Greenhouse */}
      <mesh geometry={cabinGeo} castShadow>
        <meshPhysicalMaterial
          color="#0b1019"
          metalness={0.28}
          roughness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.02}
          envMapIntensity={2.5}
        />
      </mesh>

      {/* 3. Starlight Silver Sculpted Roof Arch Rails */}
      <mesh geometry={roofRailR} castShadow>
        <meshPhysicalMaterial {...starlightSilverProps} />
      </mesh>
      <mesh geometry={roofRailL} castShadow>
        <meshPhysicalMaterial {...starlightSilverProps} />
      </mesh>

      {/* 4. Flush Gloss-Black Hood-to-A-Pillar Slash Channels */}
      <mesh geometry={slashR}>
        <meshPhysicalMaterial color="#090b10" roughness={0.1} metalness={0.45} clearcoat={1} />
      </mesh>
      <mesh geometry={slashL}>
        <meshPhysicalMaterial color="#090b10" roughness={0.1} metalness={0.45} clearcoat={1} />
      </mesh>

      {/* 5. Compact Inner Wheel-Well Liners (strictly below fender height — zero poking!) */}
      {([-1.50, 1.50] as const).map((ax) =>
        ([-1, 1] as const).map((side) => (
          <mesh
            key={`liner-${ax}-${side}`}
            position={[ax, 0.36, side * 0.66]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.355, 0.355, 0.36, 28]} />
            <meshStandardMaterial color="#06070a" roughness={0.95} />
          </mesh>
        )),
      )}

      {/* 6. Underbody Dark Aero Floor & Full-Length Gloss-Black Side Skirts */}
      <mesh position={[0, 0.145, 0]} castShadow>
        <boxGeometry args={[4.42, 0.072, 1.84]} />
        <meshPhysicalMaterial color="#090b10" roughness={0.24} metalness={0.35} clearcoat={0.7} />
      </mesh>

      {/* 7. Aggressive Front Lower Aero Chin Splitter & Intake (Clean bumper, NO license plate) */}
      <mesh position={[-2.35, 0.22, 0]}>
        <boxGeometry args={[0.28, 0.15, 1.56]} />
        <meshPhysicalMaterial color="#090b10" roughness={0.22} metalness={0.35} clearcoat={0.7} />
      </mesh>
      <mesh position={[-2.44, 0.158, 0]}>
        <boxGeometry args={[0.16, 0.036, 1.68]} />
        <meshPhysicalMaterial color="#10131c" roughness={0.18} metalness={0.45} clearcoat={0.9} />
      </mesh>

      {/* 8. Signature Curved Front X-BOT Visor & Full-Width Horizontal Starlight LED Bar */}
      <mesh geometry={frontVisorGeo}>
        <meshPhysicalMaterial color="#06070a" roughness={0.06} metalness={0.3} clearcoat={1} />
      </mesh>
      <mesh geometry={frontDrlGeo}>
        <meshStandardMaterial
          color={lightsOn ? '#ffffff' : '#64748b'}
          emissive="#edf6ff"
          emissiveIntensity={drlGlow}
          toneMapped={false}
        />
      </mesh>

      {/* Illuminated White X-Emblem on Nose Hood */}
      <group position={[-2.34, 0.625, 0]} rotation={[0, 0, 0.22]}>
        <mesh rotation={[0, 0.65, 0]}>
          <boxGeometry args={[0.13, 0.01, 0.022]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#e2eeff"
            emissiveIntensity={lightsOn ? 1.8 : 0.1}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[0, -0.65, 0]}>
          <boxGeometry args={[0.13, 0.01, 0.022]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#e2eeff"
            emissiveIntensity={lightsOn ? 1.8 : 0.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Left & Right Front Corner Blade DRLs, Fender Vents, Mirrors & Flush Handles */}
      {([-1, 1] as const).map((side) => (
        <group key={`side-trim-${side}`}>
          {/* Front Outer Lower Vertical DRL Blade */}
          <mesh
            position={[-2.465, 0.37, side * 0.79]}
            rotation={[side * 0.1, side * 0.3, -0.18]}
          >
            <boxGeometry args={[0.022, 0.24, 0.024]} />
            <meshStandardMaterial
              color={lightsOn ? '#ffffff' : '#64748b'}
              emissive="#edf6ff"
              emissiveIntensity={drlGlow}
              toneMapped={false}
            />
          </mesh>
          {/* Front Outer Upper DRL Blade climbing up hood seam */}
          <mesh
            position={[-2.30, 0.59, side * 0.79]}
            rotation={[side * 0.05, side * 0.18, 0.38]}
          >
            <boxGeometry args={[0.28, 0.022, 0.024]} />
            <meshStandardMaterial
              color={lightsOn ? '#ffffff' : '#64748b'}
              emissive="#edf6ff"
              emissiveIntensity={drlGlow}
              toneMapped={false}
            />
          </mesh>
          {/* Recessed Matrix LED Headlamp Modules */}
          <mesh position={[-2.48, 0.465, side * 0.54]}>
            <boxGeometry args={[0.024, 0.032, 0.30]} />
            <meshStandardMaterial
              color={lightsOn ? '#f8fbff' : '#334155'}
              emissive="#dbeafe"
              emissiveIntensity={lightsOn ? 1.8 : 0.05}
              toneMapped={false}
            />
          </mesh>
          {/* Front Fender Vertical Gloss-Black Aero Breather Vent */}
          <mesh position={[-0.95, 0.58, side * 0.972]} rotation={[0, 0, -0.05]}>
            <boxGeometry args={[0.068, 0.28, 0.026]} />
            <meshPhysicalMaterial color="#080a0e" roughness={0.14} metalness={0.45} clearcoat={1} />
          </mesh>
          {/* Gloss-Black Aero Side Mirror */}
          <group position={[-0.58, 0.905, side * 1.015]}>
            <mesh position={[0.03, -0.045, -side * 0.08]} rotation={[0, 0, -0.35]}>
              <boxGeometry args={[0.075, 0.032, 0.13]} />
              <meshPhysicalMaterial color="#0a0c12" roughness={0.12} metalness={0.45} clearcoat={1} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.18, 0.082, 0.14]} />
              <meshPhysicalMaterial color="#0a0c12" roughness={0.1} metalness={0.45} clearcoat={1} />
            </mesh>
          </group>
          {/* Flush Silver Door Handles */}
          <mesh position={[-0.08, 0.77, side * 0.962]}>
            <boxGeometry args={[0.18, 0.024, 0.016]} />
            <meshStandardMaterial color="#8f98a8" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0.80, 0.81, side * 0.978]}>
            <boxGeometry args={[0.17, 0.024, 0.016]} />
            <meshStandardMaterial color="#8f98a8" metalness={0.88} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* 9. Signature Rear Face: Full-Width Red LED Bar + Upper/Lower Y-Blades */}
      <mesh position={[2.485, 0.80, 0]}>
        <boxGeometry args={[0.058, 0.082, 1.58]} />
        <meshPhysicalMaterial color="#08090d" roughness={0.08} clearcoat={1} />
      </mesh>
      <mesh position={[2.518, 0.806, 0]}>
        <boxGeometry args={[0.018, 0.024, 1.56]} />
        <meshStandardMaterial
          color={lightsOn ? '#ff2442' : '#581c24'}
          emissive="#ff1744"
          emissiveIntensity={tailGlow}
          toneMapped={false}
        />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <group key={`rear-y-${side}`}>
          <mesh
            position={[2.475, 0.67, side * 0.79]}
            rotation={[side * -0.08, side * -0.22, 0.22]}
          >
            <boxGeometry args={[0.02, 0.26, 0.022]} />
            <meshStandardMaterial
              color={lightsOn ? '#ff2442' : '#581c24'}
              emissive="#ff1744"
              emissiveIntensity={tailGlow}
              toneMapped={false}
            />
          </mesh>
          <mesh
            position={[2.38, 0.87, side * 0.77]}
            rotation={[side * -0.05, side * -0.15, -0.45]}
          >
            <boxGeometry args={[0.22, 0.02, 0.022]} />
            <meshStandardMaterial
              color={lightsOn ? '#ff2442' : '#581c24'}
              emissive="#ff1744"
              emissiveIntensity={tailGlow}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* 10. Active Electric Rear Aero Spoiler (animated via Wing toggle) */}
      <group ref={wingRef} position={[2.26, 0.945, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.024, 1.40]} />
          <meshPhysicalMaterial color="#0b0d13" roughness={0.12} metalness={0.5} clearcoat={1} />
        </mesh>
        {([-0.44, 0.44] as const).map((z) => (
          <mesh key={z} position={[-0.02, -0.055, z]}>
            <boxGeometry args={[0.06, 0.11, 0.03]} />
            <meshStandardMaterial color="#11141c" metalness={0.7} roughness={0.28} />
          </mesh>
        ))}
      </group>

      {/* 11. Rear Gloss-Black Lower Diffuser + Vertical Aero Fins */}
      <mesh position={[2.37, 0.31, 0]}>
        <boxGeometry args={[0.26, 0.18, 1.56]} />
        <meshPhysicalMaterial color="#090b10" roughness={0.22} metalness={0.4} clearcoat={0.75} />
      </mesh>
      {[-0.48, -0.16, 0.16, 0.48].map((z) => (
        <mesh key={z} position={[2.48, 0.255, z]}>
          <boxGeometry args={[0.09, 0.12, 0.024]} />
          <meshStandardMaterial color="#1a1f29" metalness={0.55} roughness={0.28} />
        </mesh>
      ))}

      {/* 12. Four 20" Sport Wheels with EXACT 4-Spoke X-Shaped "菜刀" Cleaver Blades */}
      <XpengFourSpokeXWheel position={[-1.50, 0.365, 0.855]} side={1} spokeGeo={spokeGeo} />
      <XpengFourSpokeXWheel position={[-1.50, 0.365, -0.855]} side={-1} spokeGeo={spokeGeo} />
      <XpengFourSpokeXWheel position={[1.50, 0.365, 0.855]} side={1} spokeGeo={spokeGeo} />
      <XpengFourSpokeXWheel position={[1.50, 0.365, -0.855]} side={-1} spokeGeo={spokeGeo} />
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
    camera.position.set(-5.15, 1.52, 4.15);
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
      maxDistance={8.5}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI / 2 - 0.04}
      enableDamping
      dampingFactor={0.055}
      autoRotate={autoRotate && !userInteracting}
      autoRotateSpeed={0.6}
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
      camera={{ position: [-5.15, 1.52, 4.15], fov: 32, near: 0.1, far: 100 }}
      gl={{
        antialias: true,
        alpha: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.18,
      }}
      style={{ background: 'transparent', width: '100%', height: '100%', touchAction: 'none' }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={isDark ? 0.52 : 0.88} />
        <spotLight
          position={[-5.5, 8.5, 5.5]}
          angle={0.44}
          penumbra={0.9}
          intensity={isDark ? 2.8 : 2.1}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0002}
        />
        <directionalLight
          position={[5.5, 4.5, -4.5]}
          intensity={isDark ? 1.55 : 1.15}
          color={isDark ? '#cfe2ff' : '#ffffff'}
        />
        <directionalLight
          position={[0, 3.5, 6]}
          intensity={isDark ? 0.9 : 0.75}
          color="#e8eef8"
        />

        <XpengNextP7StarlightSilver lightsOn={lightsOn} wingUp={wingUp} />

        {/* Precision studio turntable ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <ringGeometry args={[2.56, 2.59, 80]} />
          <meshBasicMaterial
            color={isDark ? '#60a5fa' : '#0f172a'}
            transparent
            opacity={isDark ? 0.22 : 0.12}
          />
        </mesh>

        <ContactShadows
          position={[0, 0.004, 0]}
          opacity={isDark ? 0.85 : 0.45}
          scale={9.6}
          blur={1.8}
          far={2.6}
          color={isDark ? '#02040a' : '#0f172a'}
        />

        {/* High-craft automotive studio HDRI Lightformers */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={isDark ? 3.8 : 3.0}
            position={[0, 5.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[10, 2.6, 1]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={isDark ? 2.8 : 2.0}
            position={[-6, 2.2, 4.5]}
            rotation={[0, Math.PI / 3, 0]}
            scale={[7, 1.5, 1]}
            color="#e0eeff"
          />
          <Lightformer
            form="rect"
            intensity={isDark ? 2.4 : 1.8}
            position={[6, 2.4, -4.5]}
            rotation={[0, -Math.PI / 3, 0]}
            scale={[7, 1.3, 1]}
            color="#d8e6ff"
          />
          <Lightformer
            form="rect"
            intensity={isDark ? 1.8 : 2.0}
            position={[0, 1.1, 7.5]}
            rotation={[0, Math.PI, 0]}
            scale={[12, 0.9, 1]}
            color="#f1f5f9"
          />
          <Lightformer
            form="rect"
            intensity={isDark ? 1.8 : 2.0}
            position={[0, 1.1, -7.5]}
            rotation={[0, 0, 0]}
            scale={[12, 0.9, 1]}
            color="#f1f5f9"
          />
        </Environment>

        <CameraController autoRotate={autoRotate} resetTrigger={resetTrigger} />
      </Suspense>
    </Canvas>
  );
}
