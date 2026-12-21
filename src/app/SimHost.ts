import { TICK_MS } from '../simulation/constants';
import { createWorld, stepWorld } from '../simulation/engine';
import { deleteSave, loadGame, saveGame } from '../simulation/save';
import { setSettlementPriority } from '../simulation/settlement';
import type { SettlementPriority, WorldState } from '../simulation/types';

export type Speed = 0 | 1 | 2 | 4;

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

export class SimHost {
  world: WorldState;
  speed: Speed = 1;
  selectedId: number | null = null;
  version = 0;
  worldVersion = 0;
  private acc = 0;
  private listeners = new Set<() => void>();

  constructor(world: WorldState) {
    this.world = world;
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  getVersion = (): number => this.version;

  getWorldVersion = (): number => this.worldVersion;

  private emit(): void {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    this.emit();
  }

  togglePause(): void {
    this.setSpeed(this.speed === 0 ? 1 : 0);
  }

  select(id: number | null): void {
    this.selectedId = id;
    this.emit();
  }

  setPriority(settlementId: number, priority: SettlementPriority): void {
    setSettlementPriority(this.world, settlementId, priority);
    this.emit();
  }

  get alpha(): number {
    return Math.min(this.acc / TICK_MS, 1);
  }

  advance(dtMs: number): void {
    if (this.speed === 0) return;
    this.acc += dtMs * this.speed;
    let steps = 0;
    while (this.acc >= TICK_MS && steps < 8) {
      stepWorld(this.world);
      this.acc -= TICK_MS;
      steps++;
    }
    if (steps > 0) this.emit();
  }

  private replaceWorld(world: WorldState): void {
    this.world = world;
    this.acc = 0;
    this.selectedId = null;
    this.worldVersion++;
    this.emit();
  }

  newWorld(seed: number): void {
    this.replaceWorld(createWorld(seed));
  }

  load(name: string): boolean {
    const state = loadGame(name);
    if (!state) return false;
    this.replaceWorld(state);
    return true;
  }

  save(name: string): void {
    saveGame(name, this.world);
  }

  delete(name: string): void {
    deleteSave(name);
  }
}
