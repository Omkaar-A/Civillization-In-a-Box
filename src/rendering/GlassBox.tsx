import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { HEIGHT_SCALE } from '../simulation/constants';

export function GlassBox({ width, height }: { width: number; height: number }) {
  const wallHeight = HEIGHT_SCALE + 3.5;
  const geometry = useMemo(() => new THREE.BoxGeometry(width, wallHeight, height), [width, height, wallHeight]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry), [geometry]);

  useEffect(
    () => () => {
      geometry.dispose();
      edges.dispose();
    },
    [geometry, edges],
  );

  const center: [number, number, number] = [width / 2, wallHeight / 2 - 0.01, height / 2];

  return (
    <group>
      <mesh position={center}>
        <primitive object={geometry} attach="geometry" />
        <meshPhysicalMaterial
          color="#cfe8ff"
          transparent
          opacity={0.18}
          roughness={0.06}
          metalness={0}
          transmission={0.75}
          thickness={0.8}
          ior={1.45}
          clearcoat={1}
          clearcoatRoughness={0.04}
          envMapIntensity={1.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <lineSegments position={center} geometry={edges}>
        <lineBasicMaterial color="#b8d2e6" transparent opacity={0.65} />
      </lineSegments>
      <mesh position={[width / 2, -0.45, height / 2]} receiveShadow>
        <boxGeometry args={[width + 1.4, 0.9, height + 1.4]} />
        <meshPhysicalMaterial color="#30363f" roughness={0.35} metalness={0.25} clearcoat={0.4} />
      </mesh>
    </group>
  );
}
