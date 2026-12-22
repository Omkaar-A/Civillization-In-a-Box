import { MANUAL_NUDGE_TICKS, TICK_MS, TICKS_PER_DAY } from '../simulation/constants';
import { createWorld, stepWorld } from '../simulation/engine';
import { answerDialogue as answerDialogueInWorld } from '../simulation/dialogue';
import {
  applyAIInterpretation,
  applyThought,
  beginThought,
  releaseControl as releaseInhabitantControl,
  setManualDirection,
  stopManual,
} from '../simulation/mind';
import { deleteSave, loadGame, renameSave, saveGame } from '../simulation/save';
import { setSettlementMindset, setSettlementPriority } from '../simulation/settlement';
import { discoverTechnology } from '../simulation/technology';
import type { CivilizationMindset, SettlementPriority, TechnologyId, WorldState } from '../simulation/types';
import { interpretWithAI, isDeterministicPrompt, respondWithAIDialogue } from './ai';

export type Speed = 0 | 1 | 2 | 4;
export type CameraMode = 'third' | 'first' | 'back';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

export class SimHost {
  world: WorldState;
  speed: Speed = 1;
  selectedId: number | null = null;
  mindOpen = false;
  cameraMode: CameraMode = 'third';
  quality: GraphicsQuality = 'high';
  viewYaw = 0;
  viewPitch = 0;
  version = 0;
  worldVersion = 0;
  private acc = 0;
  private listeners = new Set<() => void>();
  private thoughtRequest = 0;
  private dialogueRequest = 0;
  dialoguePending = false;
  saveError: string | null = null;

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
    this.mindOpen = false;
    this.cameraMode = 'third';
    this.emit();
  }

  enterMind(id: number): void {
    if (this.selectedId !== null && this.selectedId !== id) {
      const previous = this.world.inhabitants[this.selectedId];
      if (previous?.playerControlled) releaseInhabitantControl(previous);
      if (this.world.activeDialogue?.playerId === this.selectedId) this.world.activeDialogue = null;
    }
    this.selectedId = id;
    const inhabitant = this.world.inhabitants[id];
    if (inhabitant) {
      this.viewYaw = inhabitant.facing;
      this.viewPitch = 0;
    }
    this.mindOpen = true;
    this.cameraMode = 'first';
    this.emit();
  }

  closeMind(): void {
    this.mindOpen = false;
    this.cameraMode = 'third';
    this.emit();
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emit();
  }

  setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.emit();
  }

  look(dx: number, dy: number): void {
    this.viewYaw -= dx * 0.005;
    this.viewPitch = Math.max(-1.2, Math.min(1.2, this.viewPitch - dy * 0.005));
  }

  async submitThought(prompt: string): Promise<void> {
    if (this.selectedId === null) return;
    const world = this.world;
    const inhabitant = world.inhabitants[this.selectedId];
    if (!inhabitant?.alive) return;
    const request = ++this.thoughtRequest;
    const previousAction = inhabitant.action;
    beginThought(inhabitant, prompt);
    if (isDeterministicPrompt(prompt)) {
      applyThought(world, inhabitant);
      this.emit();
      return;
    }
    inhabitant.thoughtTimer = -1;
    this.emit();
    const settlement = world.settlements.find((item) => item.id === inhabitant.settlementId);
    const interpretation = await interpretWithAI(prompt, {
      needs: inhabitant.needs,
      occupation: inhabitant.occupation,
      action: previousAction,
      x: inhabitant.x,
      z: inhabitant.z,
      width: world.width,
      height: world.height,
      settlement: settlement?.name ?? null,
    });
    if (request !== this.thoughtRequest || this.world !== world || !inhabitant.alive) return;
    inhabitant.thoughtTimer = 0;
    if (interpretation) applyAIInterpretation(world, inhabitant, interpretation);
    else applyThought(world, inhabitant);
    this.emit();
  }

  moveSelected(forward: number, strafe: number): void {
    if (this.selectedId === null) return;
    const inhabitant = this.world.inhabitants[this.selectedId];
    if (!inhabitant?.alive) return;
    const yaw = this.cameraMode === 'first' ? this.viewYaw : inhabitant.facing;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const x = sin * forward - cos * strafe;
    const z = cos * forward + sin * strafe;
    setManualDirection(inhabitant, x, z, MANUAL_NUDGE_TICKS);
    this.emit();
  }

  stopBody(): void {
    if (this.selectedId === null) return;
    const inhabitant = this.world.inhabitants[this.selectedId];
    if (inhabitant) stopManual(inhabitant);
    this.emit();
  }

  releaseBody(): void {
    if (this.selectedId === null) return;
    const inhabitant = this.world.inhabitants[this.selectedId];
    if (inhabitant) {
      releaseInhabitantControl(inhabitant);
      inhabitant.action = 'wandering';
    }
    if (this.world.activeDialogue?.playerId === this.selectedId) this.world.activeDialogue = null;
    this.emit();
  }

  async answerDialogue(response: string): Promise<boolean> {
    const world = this.world;
    const dialogue = world.activeDialogue;
    const text = response.trim();
    if (!dialogue || dialogue.answer || this.dialoguePending || !text) return false;
    const player = world.inhabitants[dialogue.playerId];
    if (!player?.alive) return false;
    const request = ++this.dialogueRequest;
    this.dialoguePending = true;
    this.emit();
    const settlement = world.settlements.find((item) => item.id === player.settlementId);
    const ai = await respondWithAIDialogue(dialogue.question, text, {
      needs: player.needs,
      occupation: player.occupation,
      action: player.action,
      x: player.x,
      z: player.z,
      width: world.width,
      height: world.height,
      settlement: settlement?.name ?? null,
    });
    if (
      request !== this.dialogueRequest ||
      this.world !== world ||
      world.activeDialogue !== dialogue ||
      dialogue.answer
    ) {
      if (request === this.dialogueRequest) this.dialoguePending = false;
      this.emit();
      return false;
    }
    const answered = answerDialogueInWorld(world, text, ai ?? undefined);
    this.dialoguePending = false;
    this.emit();
    return answered;
  }

  closeDialogue(): void {
    this.dialogueRequest++;
    this.dialoguePending = false;
    this.world.activeDialogue = null;
    this.emit();
  }

  setPriority(settlementId: number, priority: SettlementPriority): void {
    setSettlementPriority(this.world, settlementId, priority);
    this.emit();
  }

  setMindset(settlementId: number, mindset: CivilizationMindset): void {
    setSettlementMindset(this.world, settlementId, mindset);
    this.emit();
  }

  unlockTechnology(id: TechnologyId): void {
    discoverTechnology(this.world, id);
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
      const previousTick = this.world.tick;
      stepWorld(this.world);
      if (Math.floor(this.world.tick / TICKS_PER_DAY) > Math.floor(previousTick / TICKS_PER_DAY)) {
        if (!saveGame('Auto-save', this.world)) this.saveError = 'Auto-save failed: browser storage is unavailable or full.';
      }
      this.acc -= TICK_MS;
      steps++;
    }
    if (steps > 0) this.emit();
  }

  private replaceWorld(world: WorldState): void {
    this.world = world;
    this.acc = 0;
    this.selectedId = null;
    this.mindOpen = false;
    this.cameraMode = 'third';
    this.worldVersion++;
    this.emit();
  }

  newWorld(seed: number, rival = false): void {
    this.replaceWorld(createWorld(seed, 32, 32, 6, { rival }));
  }

  load(name: string): boolean {
    const state = loadGame(name);
    if (!state) {
      this.saveError = 'Could not load that save. It may be missing or corrupted.';
      this.emit();
      return false;
    }
    this.saveError = null;
    this.replaceWorld(state);
    return true;
  }

  save(name: string): boolean {
    const saved = saveGame(name, this.world);
    this.saveError = saved ? null : 'Could not save: browser storage is unavailable or full.';
    this.emit();
    return saved;
  }

  delete(name: string): boolean {
    const deleted = deleteSave(name);
    this.saveError = deleted ? null : 'Could not delete that save.';
    this.emit();
    return deleted;
  }

  rename(oldName: string, newName: string): boolean {
    const renamed = renameSave(oldName, newName);
    this.saveError = renamed ? null : 'Could not rename that save. Choose a unique, non-empty name.';
    this.emit();
    return renamed;
  }
}
