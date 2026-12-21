import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { HEIGHT_SCALE, WATER_LEVEL } from '../simulation/constants';

export function Water({ host }: { host: SimHost }) {
  const ref = useRef<THREE.Mesh>(null!);
  const { width, height } = host.world;
  const level = WATER_LEVEL * HEIGHT_SCALE;

  useFrame((state) => {
    if (ref.current) {
      ref.current.position.y = level + Math.sin(state.clock.elapsedTime * 0.8) * 0.04;
    }
  });

  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, level, height / 2]}>
      <planeGeometry args={[width, height, 24, 24]} />
      <meshPhysicalMaterial
        color="#2f6f9f"
        transparent
        opacity={0.82}
        roughness={0.08}
        metalness={0.15}
        transmission={0.15}
        thickness={0.5}
        ior={1.333}
        clearcoat={1}
        clearcoatRoughness={0.06}
      />
    </mesh>
  );
}
