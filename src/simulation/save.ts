import type { WorldState } from './types';

export interface SaveSlot {
  name: string;
  savedAt: number;
  state: WorldState;
}

const STORAGE_KEY = 'civillization-in-a-box:saves';

function readAll(): Record<string, SaveSlot> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SaveSlot>) : {};
  } catch {
    return {};
  }
}

function writeAll(saves: Record<string, SaveSlot>): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function listSaves(): SaveSlot[] {
  return Object.values(readAll()).sort((a, b) => b.savedAt - a.savedAt);
}

export function saveGame(name: string, state: WorldState): void {
  const saves = readAll();
  saves[name] = { name, savedAt: Date.now(), state: clone(state) };
  writeAll(saves);
}

export function loadGame(name: string): WorldState | null {
  const slot = readAll()[name];
  return slot ? clone(slot.state) : null;
}

export function deleteSave(name: string): void {
  const saves = readAll();
  delete saves[name];
  writeAll(saves);
}
