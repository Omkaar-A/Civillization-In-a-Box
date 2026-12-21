import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { TICKS_PER_DAY } from '../simulation/constants';
import type { HistoricalEvent } from '../simulation/types';
import { makeHeightSampler } from './terrainGeometry';

const EVENT_COLORS: Record<string, string> = {
  marriage: '#ff8fc7',
  birth: '#8bc48b',
  death: '#ff6b6b',
  divorce: '#c4a7ff',
  celebration: '#ffd54f',
  invention: '#7cc4ff',
  infection: '#ff9f43',
};

function EventMarker({ event, position }: { event: HistoricalEvent; position: [number, number, number] }) {
  const group = useRef<THREE.Group>(null!);
  const material = useRef<THREE.MeshBasicMaterial>(null!);
  const color = EVENT_COLORS[event.type] ?? '#ffd54f';

  useFrame((state) => {
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 3 + event.id) * 0.12;
    if (group.current) group.current.scale.setScalar(pulse);
    if (material.current) material.current.opacity = 0.5 + Math.sin(state.clock.elapsedTime * 3 + event.id) * 0.2;
  });

  return (
    <group ref={group} position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.22, 0.3, 24]} />
        <meshBasicMaterial
          ref={material}
          color={color}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

export function EventMarkers({ host }: { host: SimHost }) {
  useHostVersion(host);
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);
  const recentEvents = host.world.events.filter(
    (event) => event.type !== 'foundation' && event.tick >= host.world.tick - TICKS_PER_DAY * 2,
  );

  return (
    <group>
      {recentEvents.slice(-8).map((event) => {
        const settlement =
          host.world.settlements.find((item) => item.id === event.settlementId) ?? host.world.settlements[0];
        if (!settlement) return null;
        const x = (settlement.tileIndex % host.world.width) + 0.5;
        const z = Math.floor(settlement.tileIndex / host.world.width) + 0.5;
        return (
          <EventMarker
            key={event.id}
            event={event}
            position={[x, sampleHeight(x, z) + 3.2, z]}
          />
        );
      })}
    </group>
  );
}
