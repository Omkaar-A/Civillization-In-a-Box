import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { makeHeightSampler } from './terrainGeometry';

export function Inhabitants({ host }: { host: SimHost }) {
  useHostVersion(host);
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);
  const alive = host.world.inhabitants.filter((i) => i.alive);

  return (
    <group>
      {alive.map((inh) => (
        <InhabitantMesh
          key={inh.id}
          host={host}
          id={inh.id}
          selected={host.selectedId === inh.id}
          mindOpen={host.mindOpen && host.selectedId === inh.id}
          leader={host.world.settlements.some((settlement) => settlement.leaderId === inh.id)}
          sampleHeight={sampleHeight}
        />
      ))}
    </group>
  );
}

interface InhabitantMeshProps {
  host: SimHost;
  id: number;
  selected: boolean;
  mindOpen: boolean;
  leader: boolean;
  sampleHeight: (x: number, z: number) => number;
}

const InhabitantMesh = memo(function InhabitantMesh({ host, id, selected, mindOpen, leader, sampleHeight }: InhabitantMeshProps) {
  const group = useRef<THREE.Group>(null!);
  const effect = useRef<THREE.Group>(null!);
  const color = host.world.inhabitants[id]?.color ?? ([1, 1, 1] as [number, number, number]);
  const materialColor = useMemo(() => new THREE.Color(color[0], color[1], color[2]), [color]);

  useFrame((state) => {
    const inh = host.world.inhabitants[id];
    const g = group.current;
    if (!inh || !g) return;
    const a = host.alpha;
    const x = inh.prevX + (inh.x - inh.prevX) * a;
    const z = inh.prevZ + (inh.z - inh.prevZ) * a;
    const moving =
      inh.action === 'wandering' ||
      inh.action === 'seekingFood' ||
      inh.action === 'seekingWater' ||
      inh.action === 'seekingWork' ||
      (inh.playerControlled && (inh.manualMove !== null || inh.manualTarget !== null));
    const bob = moving ? Math.abs(Math.sin(state.clock.elapsedTime * 7 + id * 2)) * 0.07 : 0;
    g.position.set(x, sampleHeight(x, z) + bob, z);
    const childScale = inh.ageYears < 16 ? 0.65 : 1;
    const working = inh.action === 'working' || inh.action === 'studying';
    const workBob = working ? Math.sin(state.clock.elapsedTime * 5 + id) * 0.02 : 0;
    g.position.y += workBob;
    g.scale.set(childScale, inh.action === 'sleeping' ? childScale * 0.55 : childScale, childScale);
    g.visible = !mindOpen || host.cameraMode !== 'first';
    if (inh.action === 'acting') {
      g.rotation.y = inh.facing + Math.sin(state.clock.elapsedTime * 8 + id) * 0.45;
      g.position.y += Math.abs(Math.sin(state.clock.elapsedTime * 8 + id)) * 0.08;
    } else {
      g.rotation.y = inh.facing;
    }
    const farting = inh.action === 'acting' && (inh.actionText.includes('fart') || inh.actionText.includes('toot'));
    if (effect.current) {
      effect.current.visible = farting;
      if (farting) {
        effect.current.children.forEach((child, index) => {
          const t = (state.clock.elapsedTime * 2 + index / 3) % 1;
          child.position.set((index - 1) * 0.08, 0.15 + t * 0.2, -0.25 - t * 0.25);
          child.scale.setScalar(0.5 + t);
          ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
        });
      }
    }
  });

  return (
    <group ref={group}>
      <mesh
        castShadow
        position={[0, 0.35, 0]}
        onClick={(e) => {
          e.stopPropagation();
          host.select(id);
        }}
      >
        <capsuleGeometry args={[0.16, 0.35, 4, 8]} />
        <meshStandardMaterial color={materialColor} roughness={0.6} />
      </mesh>
      <mesh
        position={[0, 0.85, 0]}
        castShadow
        onClick={(event) => {
          event.stopPropagation();
          host.enterMind(id);
        }}
      >
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshStandardMaterial color="#e8c39e" roughness={0.7} />
      </mesh>
      <mesh
        position={[0, 0.85, 0.13]}
        castShadow
      >
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshStandardMaterial color="#b98b6a" roughness={0.7} />
      </mesh>
      {mindOpen && (
        <mesh position={[0, 1.06, 0]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshBasicMaterial color="#ff7ac8" />
        </mesh>
      )}
      {leader && (
        <mesh position={[0, 1.12, 0]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.1, 0.16, 4]} />
          <meshStandardMaterial color="#ffd54f" emissive="#ffb300" emissiveIntensity={0.4} />
        </mesh>
      )}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.28, 0.38, 24]} />
          <meshBasicMaterial color="#7cc4ff" side={THREE.DoubleSide} />
        </mesh>
      )}
      <group ref={effect} visible={false}>
        {[0, 1, 2].map((index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshBasicMaterial color="#9ccc65" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
