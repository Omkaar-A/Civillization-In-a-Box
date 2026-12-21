import * as THREE from 'three';
import { HEIGHT_SCALE } from '../simulation/constants';
import type { TileType, WorldState } from '../simulation/types';

const TYPE_COLORS: Record<TileType, string> = {
  water: '#8d7f5c',
  sand: '#d9c89a',
  grass: '#6aa84f',
  forest: '#3f7a33',
  rock: '#8f8f8f',
};

export function computeCornerHeights(world: WorldState): Float32Array {
  const { width, height, tiles } = world;
  const corners = new Float32Array((width + 1) * (height + 1));
  for (let cz = 0; cz <= height; cz++) {
    for (let cx = 0; cx <= width; cx++) {
      let sum = 0;
      let n = 0;
      for (let dz = -1; dz <= 0; dz++) {
        for (let dx = -1; dx <= 0; dx++) {
          const x = cx + dx;
          const z = cz + dz;
          if (x < 0 || z < 0 || x >= width || z >= height) continue;
          sum += tiles[z * width + x].height;
          n++;
        }
      }
      corners[cz * (width + 1) + cx] = n > 0 ? sum / n : 0;
    }
  }
  return corners;
}

export function buildTerrainGeometry(world: WorldState): THREE.BufferGeometry {
  const { width, height, tiles } = world;
  const corners = computeCornerHeights(world);
  const corner = (cx: number, cz: number): number =>
    corners[cz * (width + 1) + cx] * HEIGHT_SCALE;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  const cornerColor = new THREE.Color();

  for (let cz = 0; cz <= height; cz++) {
    for (let cx = 0; cx <= width; cx++) {
      positions.push(cx, corner(cx, cz), cz);
      let red = 0;
      let green = 0;
      let blue = 0;
      let heightSum = 0;
      let count = 0;
      for (let dz = -1; dz <= 0; dz++) {
        for (let dx = -1; dx <= 0; dx++) {
          const x = cx + dx;
          const z = cz + dz;
          if (x < 0 || z < 0 || x >= width || z >= height) continue;
          const tile = tiles[z * width + x];
          color.set(TYPE_COLORS[tile.type]);
          red += color.r;
          green += color.g;
          blue += color.b;
          heightSum += tile.height;
          count++;
        }
      }
      if (count > 0) {
        cornerColor.setRGB(red / count, green / count, blue / count);
        cornerColor.offsetHSL(0, 0, (heightSum / count - 0.5) * 0.08);
        colors.push(cornerColor.r, cornerColor.g, cornerColor.b);
      } else {
        colors.push(0, 0, 0);
      }
    }
  }

  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) {
      const topLeft = z * (width + 1) + x;
      const topRight = topLeft + 1;
      const bottomLeft = topLeft + width + 1;
      const bottomRight = bottomLeft + 1;
      indices.push(topLeft, bottomRight, topRight, topLeft, bottomLeft, bottomRight);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeHeightSampler(world: WorldState): (x: number, z: number) => number {
  const corners = computeCornerHeights(world);
  return (x, z) => sampleHeightFromCorners(world, corners, x, z);
}

function sampleHeightFromCorners(
  world: WorldState,
  corners: Float32Array,
  x: number,
  z: number,
): number {
  const { width, height } = world;
  const cx = Math.min(Math.max(x, 0), width);
  const cz = Math.min(Math.max(z, 0), height);
  const x0 = Math.floor(cx);
  const z0 = Math.floor(cz);
  const x1 = Math.min(x0 + 1, width);
  const z1 = Math.min(z0 + 1, height);
  const fx = cx - x0;
  const fz = cz - z0;
  const h = (ix: number, iz: number): number => corners[iz * (width + 1) + ix];
  const top = h(x0, z0) + (h(x1, z0) - h(x0, z0)) * fx;
  const bottom = h(x0, z1) + (h(x1, z1) - h(x0, z1)) * fx;
  return (top + (bottom - top) * fz) * HEIGHT_SCALE;
}
