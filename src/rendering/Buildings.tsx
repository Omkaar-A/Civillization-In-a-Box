import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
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
      {building.complete ? (
        <CompleteBuilding type={building.type} level={building.level ?? 1} />
      ) : (
        <Construction ratio={ratio} />
      )}
    </group>
  );
}

function Construction({ ratio }: { ratio: number }) {
  return (
    <group>
      <mesh position={[0, 0.15 + ratio * 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.75, 0.3 + ratio * 0.7, 0.75]} />
        <meshStandardMaterial color="#8a6f4d" transparent opacity={0.45 + ratio * 0.45} roughness={0.9} />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <mesh key={x} position={[x, 0.45, 0.36]} castShadow>
          <boxGeometry args={[0.04, 0.9, 0.04]} />
          <meshStandardMaterial color="#5d4632" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Window({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position}>
      <boxGeometry args={[0.14, 0.14, 0.03]} />
      <meshStandardMaterial color="#b9e5ff" emissive="#5aa9e6" emissiveIntensity={0.4} roughness={0.12} metalness={0.1} />
    </mesh>
  );
}

function GableRoof({ y, color }: { y: number; color: string }) {
  return (
    <group>
      <mesh position={[-0.2, y, 0]} rotation={[0, 0, Math.PI / 5]} castShadow>
        <boxGeometry args={[0.55, 0.08, 0.92]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh position={[0.2, y, 0]} rotation={[0, 0, -Math.PI / 5]} castShadow>
        <boxGeometry args={[0.55, 0.08, 0.92]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
    </group>
  );
}

function Smoke({ position }: { position: [number, number, number] }) {
  const group = useRef<THREE.Group>(null!);
  useFrame((state) => {
    if (!group.current) return;
    group.current.children.forEach((child, index) => {
      const t = (state.clock.elapsedTime * 0.35 + index / 3) % 1;
      child.position.set(Math.sin(t * 6 + index) * 0.04, t * 0.7, Math.cos(t * 5 + index) * 0.04);
      child.scale.setScalar(0.6 + t * 1.2);
      ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - t);
    });
  });
  return (
    <group ref={group} position={position}>
      {[0, 1, 2].map((index) => (
        <mesh key={index}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshBasicMaterial color="#b0bec5" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function CompleteBuilding({ type, level }: { type: BuildingType; level: number }) {
  switch (type) {
    case 'camp':
      return (
        <group>
          <mesh position={[0, 0.45, 0]} castShadow>
            <coneGeometry args={[0.55, 0.9, 8]} />
            <meshStandardMaterial color="#a85d4a" roughness={0.8} />
          </mesh>
          <mesh position={[0.45, 0.12, 0.25]} castShadow>
            <boxGeometry args={[0.25, 0.24, 0.25]} />
            <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
          </mesh>
          <mesh position={[-0.35, 0.06, 0.2]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 0.45, 8]} />
            <meshStandardMaterial color="#d9c89a" roughness={0.9} />
          </mesh>
        </group>
      );
    case 'house':
      return (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[0.9, 0.12, 0.9]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.55, 0.78]} />
            <meshStandardMaterial color="#d9c89a" roughness={0.85} />
          </mesh>
          <GableRoof y={0.72} color="#8a4f3d" />
          <mesh position={[0, 0.28, 0.4]}>
            <boxGeometry args={[0.18, 0.35, 0.03]} />
            <meshStandardMaterial color="#5d4632" roughness={0.9} />
          </mesh>
          <Window position={[-0.25, 0.43, 0.4]} />
          <Window position={[0.25, 0.43, 0.4]} />
          <mesh position={[0.25, 0.88, -0.2]} castShadow>
            <boxGeometry args={[0.12, 0.35, 0.12]} />
            <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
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
          {[-0.28, 0, 0.28].map((x) =>
            [-0.28, 0, 0.28].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.16, z]} castShadow>
                <coneGeometry args={[0.07, 0.22, 5]} />
                <meshStandardMaterial color="#6aa84f" roughness={0.9} />
              </mesh>
            )),
          )}
          {[-0.45, 0.45].map((offset) => (
            <group key={offset}>
              <mesh position={[offset, 0.18, -0.45]} castShadow>
                <boxGeometry args={[0.04, 0.36, 0.04]} />
                <meshStandardMaterial color="#5d4632" roughness={0.9} />
              </mesh>
              <mesh position={[offset, 0.18, 0.45]} castShadow>
                <boxGeometry args={[0.04, 0.36, 0.04]} />
                <meshStandardMaterial color="#5d4632" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      );
    case 'lumberCamp':
      return (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 0.4, 0.7]} />
            <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
          </mesh>
          <GableRoof y={0.48} color="#4b3628" />
          {[-0.18, 0.18].map((offset) => (
            <mesh key={offset} position={[offset, 0.48, 0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.09, 0.09, 0.65, 8]} />
              <meshStandardMaterial color="#8a5a36" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0.42, 0.08, -0.25]} castShadow>
            <boxGeometry args={[0.35, 0.08, 0.25]} />
            <meshStandardMaterial color="#b08a5a" roughness={0.9} />
          </mesh>
        </group>
      );
    case 'quarry':
      return (
        <group>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.45, 0.55, 0.35, 8]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          {[[0.35, 0.12, 0.25], [-0.3, 0.1, -0.25], [0.1, 0.08, -0.38]].map((position, index) => (
            <mesh key={index} position={position as [number, number, number]} castShadow>
              <dodecahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color="#a0a0a0" roughness={1} />
            </mesh>
          ))}
        </group>
      );
    case 'mine':
      return (
        <group>
          <mesh position={[0, 0.3, -0.1]} scale={[1.2, 0.8, 1.1]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color="#595959" roughness={1} />
          </mesh>
          <mesh position={[0, 0.22, 0.43]}>
            <boxGeometry args={[0.3, 0.35, 0.03]} />
            <meshStandardMaterial color="#17191d" roughness={1} />
          </mesh>
          {[-0.2, 0.2].map((x) => (
            <mesh key={x} position={[x, 0.25, 0.46]} castShadow>
              <boxGeometry args={[0.06, 0.5, 0.06]} />
              <meshStandardMaterial color="#5d4632" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 0.5, 0.46]} castShadow>
            <boxGeometry args={[0.46, 0.06, 0.06]} />
            <meshStandardMaterial color="#5d4632" roughness={0.9} />
          </mesh>
          {[-0.08, 0.08].map((x) => (
            <mesh key={x} position={[x, 0.03, 0.65]}>
              <boxGeometry args={[0.03, 0.03, 0.45]} />
              <meshStandardMaterial color="#8f8f8f" metalness={0.5} roughness={0.5} />
            </mesh>
          ))}
        </group>
      );
    case 'workshop':
      return (
        <group>
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.85, 0.55, 0.85]} />
            <meshStandardMaterial color="#b08a5a" roughness={0.85} />
          </mesh>
          <GableRoof y={0.65} color="#4b4b4b" />
          <mesh position={[0.25, 0.85, -0.2]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.5, 8]} />
            <meshStandardMaterial color="#4b4b4b" roughness={0.9} />
          </mesh>
          <Smoke position={[0.25, 1.1, -0.2]} />
          <mesh position={[-0.25, 0.12, 0.35]} castShadow>
            <boxGeometry args={[0.25, 0.18, 0.18]} />
            <meshStandardMaterial color="#37474f" metalness={0.5} roughness={0.5} />
          </mesh>
          <Window position={[0, 0.35, 0.43]} />
        </group>
      );
    case 'energyPlant':
      return (
        <group>
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.35, 0.45, 0.8, 8]} />
            <meshStandardMaterial color="#607d8b" roughness={0.6} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color="#ffd54f" emissive="#ffb300" emissiveIntensity={0.8} />
          </mesh>
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} position={[x, 0.35, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 0.35, 8]} />
              <meshStandardMaterial color="#90a4ae" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
          <Smoke position={[0, 1.1, 0]} />
        </group>
      );
    case 'school':
      return (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[0.98, 0.12, 0.85]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.55, 0.75]} />
            <meshStandardMaterial color="#c4a7ff" roughness={0.8} />
          </mesh>
          <GableRoof y={0.72} color="#6d5a8c" />
          <mesh position={[0, 0.28, 0.39]}>
            <boxGeometry args={[0.2, 0.35, 0.03]} />
            <meshStandardMaterial color="#5d4632" roughness={0.9} />
          </mesh>
          <Window position={[-0.28, 0.43, 0.39]} />
          <Window position={[0.28, 0.43, 0.39]} />
          <mesh position={[0, 0.95, 0.25]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.12, 8]} />
            <meshStandardMaterial color="#ffd54f" metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      );
    case 'tower': {
      const floors = Math.max(1, Math.min(5, Math.round(level)));
      return (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1, 0.12, 1]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          {Array.from({ length: floors }, (_, index) => (
            <group key={index}>
              <mesh position={[0, 0.32 + index * 0.58, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.78 - index * 0.05, 0.54, 0.78 - index * 0.05]} />
                <meshStandardMaterial
                  color={index % 2 === 0 ? '#c4a7ff' : '#b8a2e8'}
                  roughness={0.8}
                />
              </mesh>
              <Window position={[0, 0.34 + index * 0.58, 0.405 - index * 0.025]} />
            </group>
          ))}
          <mesh position={[0, 0.26 + floors * 0.58, 0]} castShadow>
            <coneGeometry args={[0.42, 0.5, 4]} />
            <meshStandardMaterial color="#6d5a8c" roughness={0.7} />
          </mesh>
        </group>
      );
    }
    case 'market':
      return (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1, 0.08, 1]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          {[-0.28, 0.28].map((x) => (
            <group key={x}>
              <mesh position={[x, 0.22, 0]} castShadow>
                <boxGeometry args={[0.36, 0.28, 0.5]} />
                <meshStandardMaterial color="#b08a5a" roughness={0.9} />
              </mesh>
              <mesh position={[x, 0.48, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
                <coneGeometry args={[0.32, 0.25, 4]} />
                <meshStandardMaterial color={x < 0 ? '#a85d4a' : '#4b7a9a'} roughness={0.8} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.18, 0.35]} castShadow>
            <boxGeometry args={[0.18, 0.18, 0.18]} />
            <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
          </mesh>
        </group>
      );
    case 'temple':
      return (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1, 0.12, 0.85]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          {[-0.33, 0.33].map((x) =>
            [-0.25, 0.25].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.45, z]} castShadow>
                <cylinderGeometry args={[0.07, 0.09, 0.7, 8]} />
                <meshStandardMaterial color="#d9d0b8" roughness={0.85} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.85, 0]} castShadow>
            <boxGeometry args={[0.9, 0.12, 0.7]} />
            <meshStandardMaterial color="#c4b89a" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.02, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.55, 0.35, 4]} />
            <meshStandardMaterial color="#8a4f3d" roughness={0.8} />
          </mesh>
        </group>
      );
    case 'library':
      return (
        <group>
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <boxGeometry args={[1, 0.12, 0.9]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.65, 0.75]} />
            <meshStandardMaterial color="#9a7b5a" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[1, 0.1, 0.85]} />
            <meshStandardMaterial color="#4b4b4b" roughness={0.8} />
          </mesh>
          <Window position={[-0.25, 0.45, 0.39]} />
          <Window position={[0.25, 0.45, 0.39]} />
          <mesh position={[0, 0.28, 0.39]}>
            <boxGeometry args={[0.2, 0.35, 0.03]} />
            <meshStandardMaterial color="#5d4632" roughness={0.9} />
          </mesh>
        </group>
      );
    case 'apartment':
      return (
        <group>
          {Array.from({ length: 3 }, (_, index) => (
            <group key={index}>
              <mesh position={[0, 0.25 + index * 0.45, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.85, 0.42, 0.75]} />
                <meshStandardMaterial color={index % 2 === 0 ? '#d9c89a' : '#c4b89a'} roughness={0.85} />
              </mesh>
              <Window position={[-0.22, 0.27 + index * 0.45, 0.39]} />
              <Window position={[0.22, 0.27 + index * 0.45, 0.39]} />
            </group>
          ))}
          <mesh position={[0, 1.35, 0]} castShadow>
            <boxGeometry args={[0.95, 0.08, 0.85]} />
            <meshStandardMaterial color="#4b4b4b" roughness={0.8} />
          </mesh>
        </group>
      );
    case 'castle':
      return (
        <group>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 0.55, 0.9]} />
            <meshStandardMaterial color="#8f8f8f" roughness={1} />
          </mesh>
          {[-0.42, 0.42].map((x) =>
            [-0.42, 0.42].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 0.55, z]} castShadow>
                <cylinderGeometry args={[0.16, 0.2, 0.9, 8]} />
                <meshStandardMaterial color="#777777" roughness={1} />
                <mesh position={[0, 0.55, 0]}>
                  <coneGeometry args={[0.22, 0.35, 8]} />
                  <meshStandardMaterial color="#4b4b4b" roughness={0.8} />
                </mesh>
              </mesh>
            )),
          )}
          <mesh position={[0, 0.85, 0]} castShadow>
            <boxGeometry args={[0.45, 0.5, 0.45]} />
            <meshStandardMaterial color="#999999" roughness={1} />
          </mesh>
        </group>
      );
  }
}
