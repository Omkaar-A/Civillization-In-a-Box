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
  const trunks = useMemo(
    () => trees.map((item) => ({ ...item, y: item.y + 0.25 * item.scale, scale: item.scale * 0.7 })),
    [trees],
  );
  const canopies = useMemo(
    () => trees.map((item) => ({ ...item, y: item.y + 0.65 * item.scale })),
    [trees],
  );
  const plantItems = useMemo(
    () => plants.map((item) => ({ ...item, y: item.y + 0.12 * item.scale })),
    [plants],
  );
  const rockItems = useMemo(
    () => rocks.map((item) => ({ ...item, y: item.y + 0.15 * item.scale })),
    [rocks],
  );
  const treeGeometry = useMemo(() => new THREE.ConeGeometry(0.25, 0.65, 6), []);
  const treeMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f7a33', roughness: 0.9 }), []);
  const trunkGeometry = useMemo(() => new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6), []);
  const trunkMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5d4632', roughness: 1 }), []);
  const plantGeometry = useMemo(() => new THREE.SphereGeometry(0.12, 6, 6), []);
  const plantMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8bc48b', roughness: 0.9 }), []);
  const rockGeometry = useMemo(() => new THREE.DodecahedronGeometry(0.22, 0), []);
  const rockMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8f8f8f', roughness: 1 }), []);

  return (
    <group>
      <InstancedItems items={trunks} geometry={trunkGeometry} material={trunkMaterial} castShadow />
      <InstancedItems items={canopies} geometry={treeGeometry} material={treeMaterial} castShadow />
      <InstancedItems items={plantItems} geometry={plantGeometry} material={plantMaterial} />
      <InstancedItems items={rockItems} geometry={rockGeometry} material={rockMaterial} castShadow />
    </group>
  );
}
