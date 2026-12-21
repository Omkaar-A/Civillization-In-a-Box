import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { useWorldVersion } from '../app/hooks';
import type { Tile, WorldState } from '../simulation/types';
import { makeHeightSampler } from './terrainGeometry';

interface InstanceItem {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
}

function InstancedItems({
  items,
  geometry,
  material,
  castShadow = false,
}: {
  items: InstanceItem[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  castShadow?: boolean;
}) {
  const mesh = useMemo(
    () => new THREE.InstancedMesh(geometry, material, Math.max(1, items.length)),
    [geometry, material, items.length],
  );

  useEffect(() => {
    const dummy = new THREE.Object3D();
    items.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotation, 0);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [mesh, items]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  if (items.length === 0) return null;
  return <primitive object={mesh} castShadow={castShadow} />;
}

function makeItems(
  world: WorldState,
  sampleHeight: (x: number, z: number) => number,
  predicate: (tile: Tile) => boolean,
): InstanceItem[] {
  const items: InstanceItem[] = [];
  for (let z = 0; z < world.height; z++) {
    for (let x = 0; x < world.width; x++) {
      const tile = world.tiles[z * world.width + x];
      if (!predicate(tile)) continue;
      const px = x + 0.5;
      const pz = z + 0.5;
      items.push({
        x: px,
        y: sampleHeight(px, pz),
        z: pz,
        scale: 0.8 + tile.height * 0.5,
        rotation: tile.height * Math.PI * 2,
      });
    }
  }
  return items;
}

export function Vegetation({ host }: { host: SimHost }) {
  useWorldVersion(host);
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);
  const trees = useMemo(
    () => makeItems(host.world, sampleHeight, (tile) => tile.type === 'forest'),
    [host.world, sampleHeight],
  );
  const plants = useMemo(
    () => makeItems(host.world, sampleHeight, (tile) => tile.hasPlant && tile.type === 'grass'),
    [host.world, sampleHeight],
  );
  const rocks = useMemo(
    () => makeItems(host.world, sampleHeight, (tile) => tile.type === 'rock'),
    [host.world, sampleHeight],
  );
  const treeGeometry = useMemo(() => new THREE.ConeGeometry(0.25, 0.65, 6), []);
  const treeMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f7a33', roughness: 0.9 }), []);
  const plantGeometry = useMemo(() => new THREE.SphereGeometry(0.12, 6, 6), []);
  const plantMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8bc48b', roughness: 0.9 }), []);
  const rockGeometry = useMemo(() => new THREE.DodecahedronGeometry(0.22, 0), []);
  const rockMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8f8f8f', roughness: 1 }), []);

  return (
    <group>
      <InstancedItems items={trees} geometry={treeGeometry} material={treeMaterial} castShadow />
      <InstancedItems items={plants} geometry={plantGeometry} material={plantMaterial} />
      <InstancedItems items={rocks} geometry={rockGeometry} material={rockMaterial} castShadow />
    </group>
  );
}
