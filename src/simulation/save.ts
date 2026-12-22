import { BUILDING_DEFS, INITIAL_RESOURCES, MATURITY_AGE, WORLD_VERSION } from './constants';
import { ensureUniqueNames } from './names';
import { assignJobs, createSettlement } from './settlement';
import type { WorldState, WorldStats } from './types';

export interface SaveSlot {
  name: string;
  savedAt: number;
  state: WorldState;
}

const STORAGE_KEY = 'civillization-in-a-box:saves';

function defaultStats(): WorldStats {
  return {
    foodEaten: 0,
    waterDrunk: 0,
    deaths: 0,
    foodProduced: 0,
    woodProduced: 0,
    stoneProduced: 0,
    mineralsProduced: 0,
    energyProduced: 0,
    goodsProduced: 0,
    buildingsBuilt: 0,
    births: 0,
    transportVolume: 0,
    tradeVolume: 0,
    celebrations: 0,
    technologiesDiscovered: 0,
  };
}

function isSaveSlot(value: unknown): value is SaveSlot {
  if (!value || typeof value !== 'object') return false;
  const slot = value as Partial<SaveSlot>;
  return (
    typeof slot.name === 'string' &&
    typeof slot.savedAt === 'number' &&
    Number.isFinite(slot.savedAt) &&
    Number.isFinite(new Date(slot.savedAt).getTime()) &&
    !!slot.state &&
    typeof slot.state === 'object' &&
    Array.isArray(slot.state.inhabitants)
  );
}

function readAll(): Record<string, SaveSlot> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const saves: Record<string, SaveSlot> = {};
    for (const [name, slot] of Object.entries(parsed)) {
      if (isSaveSlot(slot)) saves[name] = slot;
    }
    return saves;
  } catch {
    return {};
  }
}

function writeAll(saves: Record<string, SaveSlot>): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
    return true;
  } catch {
    return false;
  }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function normalizeWorld(state: WorldState): WorldState {
  const previousVersion = typeof state.version === 'number' ? state.version : 1;
  state.version = WORLD_VERSION;
  state.stats = { ...defaultStats(), ...(state.stats ?? {}) };
  state.environmentHealth ??= 100;
  state.jobsDirty ??= false;
  state.nextSettlementId ??= 0;
  state.nextBuildingId ??= 0;
  state.technology = {
    research: state.technology?.research ?? 0,
    discovered: state.technology?.discovered ?? [],
  };
  state.events ??= [];
  state.nextEventId ??= state.events.length;
  state.history ??= [];
  state.activeDialogue ??= null;
  state.chat ??= [];
  state.nextChatId ??= state.chat.length;
  state.nextInteractionTick ??= 0;
  state.settlements ??= [];
  state.buildings ??= [];
  state.tiles ??= [];
  for (const tile of state.tiles) {
    if (tile.type === 'forest' && tile.wood === undefined) tile.wood = 40;
    if (tile.type === 'rock' && tile.stone === undefined) tile.stone = 60;
    if (tile.fertility === undefined && tile.type !== 'water') tile.fertility = 0.8;
  }

  if (state.settlements.length === 0 && state.inhabitants.length > 0) {
    const first = state.inhabitants[0];
    const x = Math.max(0, Math.min(state.width - 1, Math.floor(first.x)));
    const z = Math.max(0, Math.min(state.height - 1, Math.floor(first.z)));
    createSettlement(state, z * state.width + x);
  }

  for (const settlement of state.settlements) {
    settlement.stockpile = { ...INITIAL_RESOURCES, ...settlement.stockpile };
    settlement.priority ??= 'balanced';
    settlement.mindset ??= 'balanced';
    settlement.rivalId ??= null;
    settlement.culture ??= { tradition: 'Hearth Keepers', cohesion: 60, celebrations: 0 };
    settlement.leaderId ??= null;
    settlement.happiness ??= 70;
  }
  for (const building of state.buildings) {
    building.progress ??= building.complete ? BUILDING_DEFS[building.type].work : 0;
    building.level ??= 1;
  }
  for (const inhabitant of state.inhabitants) {
    inhabitant.settlementId ??= state.settlements[0]?.id ?? 0;
    inhabitant.gender ??= inhabitant.id % 2 === 0 ? 'female' : 'male';
    inhabitant.occupation ??= inhabitant.ageYears < MATURITY_AGE ? 'child' : 'none';
    inhabitant.skill ??= 20;
    inhabitant.workBuildingId ??= -1;
    inhabitant.workTile ??= -1;
    inhabitant.parents ??= [];
    inhabitant.playerControlled ??= false;
    inhabitant.thought ??= '';
    inhabitant.lastThought ??= '';
    inhabitant.thoughtTimer ??= 0;
    if (inhabitant.thoughtTimer < 0) inhabitant.thoughtTimer = 0;
    if (inhabitant.action === 'thinking' && inhabitant.thoughtTimer === 0) {
      inhabitant.action = inhabitant.playerControlled ? 'idle' : 'wandering';
    }
    inhabitant.manualMove ??= null;
    inhabitant.manualTarget ??= null;
    inhabitant.manualTimer ??= 0;
    inhabitant.relationships ??= [];
    inhabitant.partnerId ??= null;
    inhabitant.marriageCount ??= inhabitant.partnerId === null ? 0 : 1;
    inhabitant.education ??= inhabitant.ageYears < MATURITY_AGE ? 0 : 20;
    inhabitant.facing ??= 0;
    inhabitant.actionText ??= '';
    inhabitant.needs ??= { food: 80, water: 80, rest: 80 };
    inhabitant.health ??= 100;
    inhabitant.infection ??= 0;
    inhabitant.virusName ??= null;
    inhabitant.alive ??= true;
    inhabitant.path ??= null;
    inhabitant.pathIndex ??= 0;
    inhabitant.targetTile ??= -1;
    inhabitant.eatingTile ??= -1;
    inhabitant.action ??= 'wandering';
    inhabitant.actionTimer ??= 0;
  }
  ensureUniqueNames(state);
  if (previousVersion < 10) assignJobs(state);
  return state;
}

export function listSaves(): SaveSlot[] {
  return Object.values(readAll()).sort((a, b) => b.savedAt - a.savedAt);
}

export function saveGame(name: string, state: WorldState): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  try {
    const saves = readAll();
    saves[trimmed] = { name: trimmed, savedAt: Date.now(), state: clone(state) };
    return writeAll(saves);
  } catch {
    return false;
  }
}

export function loadGame(name: string): WorldState | null {
  try {
    const slot = readAll()[name];
    return slot ? normalizeWorld(clone(slot.state)) : null;
  } catch {
    return null;
  }
}

export function renameSave(oldName: string, newName: string): boolean {
  const saves = readAll();
  const slot = saves[oldName];
  const trimmed = newName.trim();
  if (!slot || !trimmed || (saves[trimmed] && trimmed !== oldName)) return false;
  delete saves[oldName];
  saves[trimmed] = { ...slot, name: trimmed };
  return writeAll(saves);
}

export function deleteSave(name: string): boolean {
  const saves = readAll();
  if (!saves[name]) return false;
  delete saves[name];
  return writeAll(saves);
}
