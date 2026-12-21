import { useMemo } from 'react';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { BUILDING_DEFS } from '../simulation/constants';
import type { Building, BuildingType } from '../simulation/types';
import { makeHeightSampler } from './terrainGeometry';

export function Buildings({ host }: { host: SimHost }) {
  useHostVersion(host);
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);

  return (
    <group>
      {host.world.buildings.map((building) => (
        <BuildingMesh
          key={building.id}
          building={building}
          sampleHeight={sampleHeight}
          width={host.world.width}
        />
      ))}
    </group>
  );
}

function BuildingMesh({
  building,
  sampleHeight,
  width,
}: {
  building: Building;
  sampleHeight: (x: number, z: number) => number;
  width: number;
}) {
  const x = (building.tileIndex % width) + 0.5;
  const z = Math.floor(building.tileIndex / width) + 0.5;
  const definition = BUILDING_DEFS[building.type];
  const ratio = building.complete ? 1 : Math.min(1, building.progress / Math.max(1, definition.work));

  return (
    <group position={[x, sampleHeight(x, z), z]}>
      {building.complete ? <CompleteBuilding type={building.type} /> : <Construction ratio={ratio} />}
    </group>
  );
}

function Construction({ ratio }: { ratio: number }) {
  return (
    <mesh position={[0, 0.15 + ratio * 0.35, 0]}>
      <boxGeometry args={[0.75, 0.3 + ratio * 0.7, 0.75]} />
      <meshStandardMaterial color="#8a6f4d" transparent opacity={0.45 + ratio * 0.45} roughness={0.9} />
    </mesh>
  );
}

function CompleteBuilding({ type }: { type: BuildingType }) {
  switch (type) {
    case 'camp':
      return (
        <mesh position={[0, 0.45, 0]} castShadow>
          <coneGeometry args={[0.55, 0.9, 8]} />
          <meshStandardMaterial color="#a85d4a" roughness={0.8} />
        </mesh>
      );
    case 'house':
      return (
        <group>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.8, 0.6, 0.8]} />
            <meshStandardMaterial color="#d9c89a" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.82, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.65, 0.45, 4]} />
            <meshStandardMaterial color="#8a4f3d" roughness={0.8} />
          </mesh>
        </group>
      );
    case 'farm':
      return (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[0.95, 0.08, 0.95]} />
            <meshStandardMaterial color="#7a5a36" roughness={1} />
          </mesh>
          {[-0.28, 0, 0.28].map((offset) => (
            <mesh key={offset} position={[offset, 0.12, 0]}>
              <boxGeometry args={[0.12, 0.16, 0.75]} />
              <meshStandardMaterial color="#6aa84f" roughness={0.9} />
            </mesh>
          ))}
        </group>
      );
    case 'lumberCamp':
      return (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow>
            <boxGeometry args={[0.7, 0.4, 0.7]} />
            <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
          </mesh>
          {[-0.18, 0.18].map((offset) => (
            <mesh key={offset} position={[offset, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.09, 0.09, 0.65, 8]} />
              <meshStandardMaterial color="#8a5a36" roughness={0.9} />
            </mesh>
          ))}
        </group>
      );
    case 'quarry':
      return (
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.45, 0.55, 0.35, 8]} />
          <meshStandardMaterial color="#8f8f8f" roughness={1} />
        </mesh>
      );
    case 'mine':
      return (
        <group>
          <mesh position={[0, 0.3, 0]} castShadow>
            <boxGeometry args={[0.8, 0.6, 0.8]} />
            <meshStandardMaterial color="#595959" roughness={1} />
          </mesh>
          <mesh position={[0, 0.22, 0.41]}>
            <boxGeometry args={[0.3, 0.35, 0.03]} />
            <meshStandardMaterial color="#17191d" roughness={1} />
          </mesh>
        </group>
      );
    case 'workshop':
      return (
        <group>
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[0.85, 0.55, 0.85]} />
            <meshStandardMaterial color="#b08a5a" roughness={0.85} />
          </mesh>
          <mesh position={[0.25, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.5, 8]} />
            <meshStandardMaterial color="#4b4b4b" roughness={0.9} />
          </mesh>
        </group>
      );
    case 'school':
      return (
        <group>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.6, 0.75]} />
            <meshStandardMaterial color="#c4a7ff" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.7, 0.35, 4]} />
            <meshStandardMaterial color="#6d5a8c" roughness={0.8} />
          </mesh>
        </group>
      );
    case 'energyPlant':
      return (
        <group>
          <mesh position={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.45, 0.8, 8]} />
            <meshStandardMaterial color="#607d8b" roughness={0.6} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color="#ffd54f" emissive="#ffb300" emissiveIntensity={0.8} />
          </mesh>
        </group>
      );
  }
}
