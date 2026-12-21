export interface RngHolder {
  rngState: number;
}

export function nextFloat(holder: RngHolder): number {
  let s = holder.rngState | 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  holder.rngState = s;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextInt(holder: RngHolder, min: number, max: number): number {
  return min + Math.floor(nextFloat(holder) * (max - min + 1));
}

export function pick<T>(holder: RngHolder, items: readonly T[]): T {
  return items[Math.floor(nextFloat(holder) * items.length)];
}
