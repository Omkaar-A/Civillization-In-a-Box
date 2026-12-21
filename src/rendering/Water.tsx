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
      <planeGeometry args={[width, height]} />
      <meshPhysicalMaterial color="#3f7fbf" transparent opacity={0.72} roughness={0.15} metalness={0.1} />
    </mesh>
  );
}
