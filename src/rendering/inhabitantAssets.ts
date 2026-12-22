import * as THREE from 'three';

export interface InhabitantAssets {
  body: THREE.CapsuleGeometry;
  head: THREE.SphereGeometry;
  limb: THREE.CapsuleGeometry;
  nose: THREE.SphereGeometry;
  eye: THREE.SphereGeometry;
  hair: THREE.SphereGeometry;
  shoe: THREE.BoxGeometry;
  ring: THREE.RingGeometry;
  skin: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  hairMaterial: THREE.MeshStandardMaterial;
  eyeMaterial: THREE.MeshStandardMaterial;
  noseMaterial: THREE.MeshStandardMaterial;
}

export function createInhabitantAssets(): InhabitantAssets {
  return {
    body: new THREE.CapsuleGeometry(0.16, 0.35, 4, 8),
    head: new THREE.SphereGeometry(0.13, 12, 12),
    limb: new THREE.CapsuleGeometry(0.045, 0.22, 4, 6),
    nose: new THREE.SphereGeometry(0.035, 8, 8),
    eye: new THREE.SphereGeometry(0.018, 6, 6),
    hair: new THREE.SphereGeometry(0.135, 12, 8),
    shoe: new THREE.BoxGeometry(0.1, 0.06, 0.16),
    ring: new THREE.RingGeometry(0.28, 0.38, 24),
    skin: new THREE.MeshStandardMaterial({ color: '#e8c39e', roughness: 0.7 }),
    pants: new THREE.MeshStandardMaterial({ color: '#37474f', roughness: 0.85 }),
    hairMaterial: new THREE.MeshStandardMaterial({ color: '#4b3628', roughness: 0.9 }),
    eyeMaterial: new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.5 }),
    noseMaterial: new THREE.MeshStandardMaterial({ color: '#b98b6a', roughness: 0.7 }),
  };
}

export function disposeInhabitantAssets(assets: InhabitantAssets): void {
  for (const geometry of [assets.body, assets.head, assets.limb, assets.nose, assets.eye, assets.hair, assets.shoe, assets.ring]) {
    geometry.dispose();
  }
  for (const material of [assets.skin, assets.pants, assets.hairMaterial, assets.eyeMaterial, assets.noseMaterial]) {
    material.dispose();
  }
}
