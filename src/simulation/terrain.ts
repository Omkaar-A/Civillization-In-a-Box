import { FOOD_MAX, WATER_LEVEL } from './constants';
import { nextFloat, nextInt, type RngHolder } from './rng';
import type { Tile, TileType } from './types';

function smooth(values: number[], width: number, height: number, passes: number): number[] {
  let current = values;
  for (let p = 0; p < passes; p++) {
    const next = new Array<number>(current.length).fill(0);
    for (let z = 0; z < height; z++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let count = 0;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nz < 0 || nx >= width || nz >= height) continue;
            sum += current[nz * width + nx];
            count++;
          }
        }
        next[z * width + x] = sum / count;
      }
    }
    current = next;
  }
  return current;
}

export function tileTypeForHeight(h: number): TileType {
  if (h < WATER_LEVEL) return 'water';
  if (h < WATER_LEVEL + 0.05) return 'sand';
  if (h < 0.55) return 'grass';
  if (h < 0.78) return 'forest';
  return 'rock';
}

export function generateTiles(width: number, height: number, holder: RngHolder): Tile[] {
  const count = width * height;
  let heights = Array.from({ length: count }, () => nextFloat(holder));
  heights = smooth(heights, width, height, 4);
  let min = Infinity;
  let max = -Infinity;
  for (const h of heights) {
    if (h < min) min = h;
    if (h > max) max = h;
  }
  const range = max - min || 1;
  return heights.map((h) => {
    const n = (h - min) / range;
    const type = tileTypeForHeight(n);
    const plantChance = type === 'forest' ? 0.3 : type === 'grass' ? 0.12 : 0;
    const hasPlant = type !== 'water' && nextFloat(holder) < plantChance;
    return {
      height: n,
      type,
      hasPlant,
      food: hasPlant ? nextInt(holder, 3, FOOD_MAX) : 0,
      wood: type === 'forest' ? nextInt(holder, 24, 60) : undefined,
      stone: type === 'rock' ? nextInt(holder, 36, 90) : undefined,
      minerals: type === 'rock' && nextFloat(holder) < 0.35 ? nextInt(holder, 8, 24) : undefined,
      fertility: type === 'water' ? undefined : 0.65 + nextFloat(holder) * 0.35,
    };
  });
}
