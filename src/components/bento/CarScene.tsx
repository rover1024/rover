import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const target: [number, number, number] = [0, 0.70, 0];
const center = new THREE.Vector3(...target);
const studioAngle = THREE.MathUtils.degToRad(118);
const camera = { position: [-6.95, 1.7, -7.2] as [number, number, number], fov: 19, near: 0.05, far: 100 };

function Model({ onReady }: { onReady: () => void }) {
  const { scene } = useLoader(GLTFLoader, '/p7/new-moon-silver.glb');
  const studio = useLoader(HDRLoader, '/p7/studio.hdr');
  const { camera, size, invalidate } = useThree();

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
    invalidate();
  }, [scene, studio, invalidate]);

  useEffect(onReady, [onReady]);

  return (
    <>
      <Environment map={studio} environmentRotation={[0, studioAngle, 0]} environmentIntensity={0.84} />
      <directionalLight color="#fff6ef" position={[-4, 7, -2]} intensity={1.8} />
      <primitive object={scene} />
      <ContactShadows frames={1} position={[0, -0.008, 0]} scale={7} blur={2.4} far={1.8} opacity={0.52} resolution={512} />
      <OrbitControls target={target} enablePan={false} enableZoom={false} enableDamping={false}
        rotateSpeed={0.72} minPolarAngle={0.12} maxPolarAngle={Math.PI / 2 - 0.025} />
    </>
  );
}

class WebGLFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function CarScene() {
  const [ready, setReady] = useState(false);
  const showModel = useCallback(() => setReady(true), []);
  return (
    <WebGLFallback>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={camera}
        fallback={null}
        className="cursor-grab active:cursor-grabbing"
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.86 }}
        style={{ position: 'absolute', inset: 0, background: 'inherit', visibility: ready ? 'visible' : 'hidden', touchAction: 'none' }}
      >
        <Suspense fallback={null}><Model onReady={showModel} /></Suspense>
      </Canvas>
    </WebGLFallback>
  );
}
