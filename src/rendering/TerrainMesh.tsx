import { useEffect, useMemo } from 'react';
import type { SimHost } from '../app/SimHost';
import { buildTerrainGeometry } from './terrainGeometry';

export function TerrainMesh({ host }: { host: SimHost }) {
  const geometry = useMemo(() => buildTerrainGeometry(host.world), [host.world]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.88} metalness={0.02} />
    </mesh>
  );
}
