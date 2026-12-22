import type { Tile } from './types';

export interface Point {
  x: number;
  z: number;
}

const DIRS = [
  { dx: 1, dz: 0, cost: 1 },
  { dx: -1, dz: 0, cost: 1 },
  { dx: 0, dz: 1, cost: 1 },
  { dx: 0, dz: -1, cost: 1 },
  { dx: 1, dz: 1, cost: Math.SQRT2 },
  { dx: 1, dz: -1, cost: Math.SQRT2 },
  { dx: -1, dz: 1, cost: Math.SQRT2 },
  { dx: -1, dz: -1, cost: Math.SQRT2 },
];

export function isWalkable(tiles: Tile[], width: number, height: number, x: number, z: number): boolean {
  if (x < 0 || z < 0 || x >= width || z >= height) return false;
  return tiles[z * width + x].type !== 'water';
}

export function isShoreTile(tiles: Tile[], width: number, height: number, x: number, z: number): boolean {
  if (!isWalkable(tiles, width, height, x, z)) return false;
  return (
    (x > 0 && tiles[z * width + x - 1].type === 'water') ||
    (x < width - 1 && tiles[z * width + x + 1].type === 'water') ||
    (z > 0 && tiles[(z - 1) * width + x].type === 'water') ||
    (z < height - 1 && tiles[(z + 1) * width + x].type === 'water')
  );
}

class MinHeap {
  private items: Array<{ f: number; idx: number }> = [];

  get size(): number {
    return this.items.length;
  }

  push(f: number, idx: number): void {
    this.items.push({ f, idx });
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.items[parent].f <= this.items[i].f) break;
      [this.items[parent], this.items[i]] = [this.items[i], this.items[parent]];
      i = parent;
    }
  }

  pop(): { f: number; idx: number } | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < this.items.length && this.items[left].f < this.items[smallest].f) smallest = left;
        if (right < this.items.length && this.items[right].f < this.items[smallest].f) smallest = right;
        if (smallest === i) break;
        [this.items[smallest], this.items[i]] = [this.items[i], this.items[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

export function findPath(
  tiles: Tile[],
  width: number,
  height: number,
  start: Point,
  goal: Point,
): Point[] | null {
  const sx = Math.floor(start.x);
  const sz = Math.floor(start.z);
  const gx = Math.floor(goal.x);
  const gz = Math.floor(goal.z);
  if (!isWalkable(tiles, width, height, sx, sz) || !isWalkable(tiles, width, height, gx, gz)) return null;

  const size = width * height;
  const goalIdx = gz * width + gx;
  const gScore = new Float64Array(size).fill(Infinity);
  const cameFrom = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const startIdx = sz * width + sx;
  gScore[startIdx] = 0;

  const heuristic = (idx: number): number => {
    const x = idx % width;
    const z = Math.floor(idx / width);
    const dx = Math.abs(x - gx);
    const dz = Math.abs(z - gz);
    return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz);
  };

  const open = new MinHeap();
  open.push(heuristic(startIdx), startIdx);

  while (open.size > 0) {
    const current = open.pop()!.idx;
    if (closed[current]) continue;
    if (current === goalIdx) {
      const path: Point[] = [];
      let c = current;
      while (c !== -1) {
        path.push({ x: (c % width) + 0.5, z: Math.floor(c / width) + 0.5 });
        c = cameFrom[c];
      }
      path.reverse();
      path.shift();
      return path;
    }
    closed[current] = 1;
    const cx = current % width;
    const cz = Math.floor(current / width);
    for (const d of DIRS) {
      const nx = cx + d.dx;
      const nz = cz + d.dz;
      if (!isWalkable(tiles, width, height, nx, nz)) continue;
      if (d.dx !== 0 && d.dz !== 0) {
        if (!isWalkable(tiles, width, height, cx + d.dx, cz) || !isWalkable(tiles, width, height, cx, cz + d.dz)) {
          continue;
        }
      }
      const nIdx = nz * width + nx;
      if (closed[nIdx]) continue;
      const tentative = gScore[current] + d.cost;
      if (tentative < gScore[nIdx]) {
        gScore[nIdx] = tentative;
        cameFrom[nIdx] = current;
        open.push(tentative + heuristic(nIdx), nIdx);
      }
    }
  }
  return null;
}

export function nearestTile(
  tiles: Tile[],
  width: number,
  height: number,
  from: Point,
  predicate: (tile: Tile, x: number, z: number) => boolean,
): number {
  const centerX = Math.floor(from.x);
  const centerZ = Math.floor(from.z);
  const search = (radius: number): number => {
    let best = -1;
    let bestDist = Infinity;
    const minX = Math.max(0, centerX - radius);
    const maxX = Math.min(width - 1, centerX + radius);
    const minZ = Math.max(0, centerZ - radius);
    const maxZ = Math.min(height - 1, centerZ + radius);
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (!predicate(tiles[z * width + x], x, z)) continue;
        const d = (x + 0.5 - from.x) ** 2 + (z + 0.5 - from.z) ** 2;
        if (d > radius * radius) continue;
        if (d < bestDist) {
          bestDist = d;
          best = z * width + x;
        }
      }
    }
    return best;
  };
  const nearby = search(6);
  return nearby >= 0 ? nearby : search(width + height);
}
