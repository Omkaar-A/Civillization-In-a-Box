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
  color?: THREE.Color;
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
    const defaultColor = new THREE.Color(1, 1, 1);
    const hasColors = items.some((item) => item.color);
    items.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotation, 0);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      if (hasColors) mesh.setColorAt(index, item.color ?? defaultColor);
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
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
      const color = new THREE.Color(
        tile.type === 'forest' ? '#3f7a33' : tile.type === 'rock' ? '#8f8f8f' : '#8bc48b',
      );
      color.offsetHSL(0, 0, (tile.height - 0.5) * 0.12);
      items.push({
        x: px,
        y: sampleHeight(px, pz),
        z: pz,
        scale: 0.8 + tile.height * 0.5,
        rotation: tile.height * Math.PI * 2,
        color,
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
    () => trees.map((item) => ({ ...item, y: item.y + 0.25 * item.scale, scale: item.scale * 0.7, color: undefined })),
    [trees],
  );
  const canopies = useMemo(
    () => trees.map((item) => ({ ...item, y: item.y + 0.65 * item.scale })),
    [trees],
  );
  const canopyTops = useMemo(
    () => trees.map((item) => ({ ...item, y: item.y + 0.88 * item.scale, scale: item.scale * 0.65 })),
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
  const treeGeometry = useMemo(() => new THREE.ConeGeometry(0.28, 0.65, 7), []);
  const treeMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }), []);
  const canopyTopGeometry = useMemo(() => new THREE.SphereGeometry(0.2, 7, 5), []);
  const canopyTopMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), []);
  const trunkGeometry = useMemo(() => new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6), []);
  const trunkMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5d4632', roughness: 1 }), []);
  const plantGeometry = useMemo(() => new THREE.SphereGeometry(0.12, 7, 5), []);
  const plantMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), []);
  const rockGeometry = useMemo(() => new THREE.DodecahedronGeometry(0.22, 0), []);
  const rockMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0.05 }), []);

  return (
    <group>
      <InstancedItems items={trunks} geometry={trunkGeometry} material={trunkMaterial} castShadow />
      <InstancedItems items={canopies} geometry={treeGeometry} material={treeMaterial} castShadow />
      <InstancedItems items={canopyTops} geometry={canopyTopGeometry} material={canopyTopMaterial} castShadow />
      <InstancedItems items={plantItems} geometry={plantGeometry} material={plantMaterial} />
      <InstancedItems items={rockItems} geometry={rockGeometry} material={rockMaterial} castShadow />
    </group>
  );
}
