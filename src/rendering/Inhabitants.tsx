import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { makeHeightSampler } from './terrainGeometry';
import { createInhabitantAssets, disposeInhabitantAssets, type InhabitantAssets } from './inhabitantAssets';

export function Inhabitants({ host }: { host: SimHost }) {
  useHostVersion(host);
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);
  const assets = useMemo(() => createInhabitantAssets(), []);
  const alive = host.world.inhabitants.filter((i) => i.alive);

  useEffect(() => () => disposeInhabitantAssets(assets), [assets]);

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
          assets={assets}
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
  assets: InhabitantAssets;
}

const InhabitantMesh = memo(function InhabitantMesh({
  host,
  id,
  selected,
  mindOpen,
  leader,
  sampleHeight,
  assets,
}: InhabitantMeshProps) {
  const group = useRef<THREE.Group>(null!);
  const effect = useRef<THREE.Group>(null!);
  const leftArm = useRef<THREE.Group>(null!);
  const rightArm = useRef<THREE.Group>(null!);
  const leftLeg = useRef<THREE.Group>(null!);
  const rightLeg = useRef<THREE.Group>(null!);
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
      inh.action === 'seekingStudy' ||
      (inh.playerControlled && (inh.manualMove !== null || inh.manualTarget !== null));
    const bob = moving ? Math.abs(Math.sin(state.clock.elapsedTime * 7 + id * 2)) * 0.07 : 0;
    g.position.set(x, sampleHeight(x, z) + bob, z);
    const childScale = inh.ageYears < 16 ? 0.65 : 1;
    const ageScale = inh.ageYears >= 60 ? 0.95 : 1;
    const working = inh.action === 'working' || inh.action === 'studying';
    const workBob = working ? Math.sin(state.clock.elapsedTime * 5 + id) * 0.02 : 0;
    g.position.y += workBob;
    g.scale.set(childScale * ageScale, (inh.action === 'sleeping' ? childScale * 0.55 : childScale) * ageScale, childScale * ageScale);
    g.visible = !mindOpen || host.cameraMode !== 'first';

    const walk = moving ? Math.sin(state.clock.elapsedTime * 8 + id * 2) * 0.55 : 0;
    if (leftLeg.current && rightLeg.current && leftArm.current && rightArm.current) {
      if (working) {
        leftArm.current.rotation.x = -0.8 + Math.sin(state.clock.elapsedTime * 5 + id) * 0.25;
        rightArm.current.rotation.x = -0.8 - Math.sin(state.clock.elapsedTime * 5 + id) * 0.25;
        leftLeg.current.rotation.x = 0;
        rightLeg.current.rotation.x = 0;
      } else if (inh.action === 'eating') {
        leftArm.current.rotation.x = 0;
        rightArm.current.rotation.x = -1.1 + Math.sin(state.clock.elapsedTime * 6 + id) * 0.2;
        leftLeg.current.rotation.x = 0;
        rightLeg.current.rotation.x = 0;
      } else if (inh.action === 'sleeping') {
        leftArm.current.rotation.x = 0;
        rightArm.current.rotation.x = 0;
        leftLeg.current.rotation.x = 0;
        rightLeg.current.rotation.x = 0;
      } else {
        leftLeg.current.rotation.x = walk;
        rightLeg.current.rotation.x = -walk;
        leftArm.current.rotation.x = -walk * 0.7;
        rightArm.current.rotation.x = walk * 0.7;
      }
    }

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
      <mesh castShadow position={[0, 0.52, 0]} onClick={(event) => {
        event.stopPropagation();
        host.select(id);
      }}>
        <primitive object={assets.body} attach="geometry" />
        <meshStandardMaterial color={materialColor} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.93, 0]} castShadow onClick={(event) => {
        event.stopPropagation();
        host.enterMind(id);
      }}>
        <primitive object={assets.head} attach="geometry" />
        <primitive object={assets.skin} attach="material" />
      </mesh>
      <mesh position={[0, 1.0, -0.025]} scale={[1, 0.55, 1]}>
        <primitive object={assets.hair} attach="geometry" />
        <primitive object={assets.hairMaterial} attach="material" />
      </mesh>
      <mesh position={[0, 0.93, 0.13]}>
        <primitive object={assets.nose} attach="geometry" />
        <primitive object={assets.noseMaterial} attach="material" />
      </mesh>
      {[-0.045, 0.045].map((x) => (
        <mesh key={x} position={[x, 0.96, 0.115]}>
          <primitive object={assets.eye} attach="geometry" />
          <primitive object={assets.eyeMaterial} attach="material" />
        </mesh>
      ))}
      <group ref={leftArm} position={[-0.19, 0.62, 0]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <primitive object={assets.limb} attach="geometry" />
          <primitive object={assets.skin} attach="material" />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.19, 0.62, 0]}>
        <mesh position={[0, -0.16, 0]} castShadow>
          <primitive object={assets.limb} attach="geometry" />
          <primitive object={assets.skin} attach="material" />
        </mesh>
      </group>
      <group ref={leftLeg} position={[-0.08, 0.28, 0]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <primitive object={assets.limb} attach="geometry" />
          <primitive object={assets.pants} attach="material" />
        </mesh>
        <mesh position={[0, -0.27, 0.04]}>
          <primitive object={assets.shoe} attach="geometry" />
          <primitive object={assets.pants} attach="material" />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.08, 0.28, 0]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <primitive object={assets.limb} attach="geometry" />
          <primitive object={assets.pants} attach="material" />
        </mesh>
        <mesh position={[0, -0.27, 0.04]}>
          <primitive object={assets.shoe} attach="geometry" />
          <primitive object={assets.pants} attach="material" />
        </mesh>
      </group>
      {mindOpen && (
        <mesh position={[0, 1.15, 0]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshBasicMaterial color="#ff7ac8" />
        </mesh>
      )}
      {leader && (
        <mesh position={[0, 1.25, 0]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.1, 0.16, 4]} />
          <meshStandardMaterial color="#ffd54f" emissive="#ffb300" emissiveIntensity={0.4} />
        </mesh>
      )}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <primitive object={assets.ring} attach="geometry" />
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
