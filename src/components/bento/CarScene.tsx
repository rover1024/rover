import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { preloadCarAssets } from '../../lib/carPreload';

const target: [number, number, number] = [0, 0.70, 0];
const center = new THREE.Vector3(...target);
const studioAngle = THREE.MathUtils.degToRad(118);
const camera = {
  position: [-6.95, 1.7, -7.2] as [number, number, number],
  fov: 19,
  near: 0.05,
  far: 100,
};

// Car nose points toward -Z; left wheels (+Z = -X world) spin +Z, right wheels (+Z = +X world) spin -Z.
const WHEEL_CONFIGS: ReadonlyArray<{ name: string; sign: 1 | -1 }> = [
  { name: '前左轮', sign: 1 },
  { name: '后左轮', sign: 1 },
  { name: '前右轮', sign: -1 },
  { name: '后右轮', sign: -1 },
];

// Caliper, caliper bolts, and brake backing plate remain fixed to the knuckle.
const STATIONARY_PARTS = new Set(['炽焰橙制动卡钳', '制动盘背板', '轮毂紧固件']);
const SPIN_GROUP_NAME = '__wheel_spin_group__';
const WHEEL_ANGULAR_SPEED = 2.2;

interface LoadedCarAssets {
  scene: THREE.Group;
  studio: THREE.DataTexture;
}

let parsedAssetsPromise: Promise<LoadedCarAssets> | null = null;

function loadParsedCarAssets(): Promise<LoadedCarAssets> {
  if (!parsedAssetsPromise) {
    parsedAssetsPromise = (async () => {
      const { glb, hdr } = preloadCarAssets();
      const [glbBuf, hdrBuf] = await Promise.all([glb, hdr]);

      const gltfLoader = new GLTFLoader();
      gltfLoader.setMeshoptDecoder(MeshoptDecoder);

      const hdrBlobUrl = URL.createObjectURL(new Blob([hdrBuf]));
      try {
        const [gltf, studio] = await Promise.all([
          gltfLoader.parseAsync(glbBuf, '/p7/'),
          new HDRLoader().loadAsync(hdrBlobUrl),
        ]);
        return { scene: gltf.scene, studio };
      } finally {
        URL.revokeObjectURL(hdrBlobUrl);
      }
    })().catch((err) => {
      parsedAssetsPromise = null;
      throw err;
    });
  }
  return parsedAssetsPromise;
}

function Model({
  scene,
  studio,
  onReady,
}: {
  scene: THREE.Group;
  studio: THREE.DataTexture;
  onReady: () => void;
}) {
  const { camera, size, invalidate } = useThree();
  const spinTargetsRef = useRef<Array<{ group: THREE.Group; sign: 1 | -1 }>>([]);

  useLayoutEffect(() => {
    const aspect = size.width / size.height;
    const halfFov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2);
    const distance = Math.max(2.6, 5.9 / aspect) / (2 * Math.tan(halfFov));
    camera.position.sub(center).setLength(distance).add(center);
    camera.lookAt(center);
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  useLayoutEffect(() => {
    studio.mapping = THREE.EquirectangularReflectionMapping;
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (mat instanceof THREE.MeshPhysicalMaterial && mat.transparent) {
        mat.envMap = studio;
        mat.envMapRotation.y = studioAngle;
        mat.envMapIntensity = 0.46;
        mat.needsUpdate = true;
      }
    });

    const targets: Array<{ group: THREE.Group; sign: 1 | -1 }> = [];
    for (const { name, sign } of WHEEL_CONFIGS) {
      const wheel = scene.getObjectByName(name);
      if (!wheel) continue;
      let spinGroup = wheel.getObjectByName(SPIN_GROUP_NAME) as THREE.Group | undefined;
      if (!spinGroup) {
        spinGroup = new THREE.Group();
        spinGroup.name = SPIN_GROUP_NAME;
        const rotatingChildren = wheel.children.filter(
          (child) => child !== spinGroup && !STATIONARY_PARTS.has(child.name),
        );
        for (const child of rotatingChildren) {
          spinGroup.add(child);
        }
        wheel.add(spinGroup);
      }
      targets.push({ group: spinGroup, sign });
    }
    spinTargetsRef.current = targets;
    invalidate();
  }, [scene, studio, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (const { group, sign } of spinTargetsRef.current) {
      group.rotation.z += sign * dt * WHEEL_ANGULAR_SPEED;
    }
  });

  useEffect(onReady, [onReady]);

  return (
    <>
      <Environment map={studio} environmentRotation={[0, studioAngle, 0]} environmentIntensity={0.84} />
      <directionalLight color="#fff6ef" position={[-4, 7, -2]} intensity={1.8} />
      <primitive object={scene} />
      <ContactShadows
        frames={1}
        position={[0, -0.008, 0]}
        scale={7}
        blur={2.4}
        far={1.8}
        opacity={0.52}
        resolution={512}
      />
      <OrbitControls
        target={target}
        enablePan={false}
        enableZoom={false}
        enableDamping={false}
        rotateSpeed={0.72}
        minPolarAngle={0.12}
        maxPolarAngle={Math.PI / 2 - 0.025}
      />
    </>
  );
}

class WebGLFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function CarScene({ onReady }: { onReady?: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [assets, setAssets] = useState<LoadedCarAssets | null>(null);
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadParsedCarAssets()
      .then((loaded) => {
        if (!cancelled) setAssets(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState === 'visible');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const showModel = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  const active = ready ? inView && tabVisible : true;

  return (
    <div ref={wrapRef} className="absolute inset-0">
      <WebGLFallback>
        {assets ? (
          <Canvas
            frameloop={active ? 'always' : 'never'}
            dpr={[1, 2]}
            camera={camera}
            fallback={null}
            className="cursor-grab active:cursor-grabbing"
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 0.86,
            }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'transparent',
              visibility: ready ? 'visible' : 'hidden',
              touchAction: 'pan-y',
            }}
          >
            <Model scene={assets.scene} studio={assets.studio} onReady={showModel} />
          </Canvas>
        ) : null}
      </WebGLFallback>
    </div>
  );
}
