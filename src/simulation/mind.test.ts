import { describe, expect, it } from 'vitest';
import { ACTING_TICKS } from './constants';
import { createWorld, stepWorld } from './engine';
import { SimHost } from '../app/SimHost';
import { applyThought, beginThought, setManualDestination, setManualDirection, stopManual, updateManualControl } from './mind';

describe('mind and body control', () => {
  it('thinks before executing a typed command', () => {
    const state = createWorld(11, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    beginThought(inhabitant, 'eat');
    expect(inhabitant.action).toBe('thinking');
    expect(inhabitant.playerControlled).toBe(true);

    for (let i = 0; i < 4; i++) stepWorld(state);
    expect(inhabitant.action).toBe('seekingFood');
    expect(inhabitant.playerControlled).toBe(false);
    expect(inhabitant.lastThought).toBe('I will find food.');
  });

  it('parses coordinate movement from a thought', () => {
    const state = createWorld(12, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    beginThought(inhabitant, 'go to 5,6');
    applyThought(state, inhabitant);
    expect(inhabitant.playerControlled).toBe(true);
    expect(inhabitant.manualTarget).toEqual({ x: 5, z: 6 });
  });

  it('routes manual destinations around water', () => {
    const state = createWorld(24, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    for (const tile of state.tiles) {
      tile.type = 'grass';
      tile.hasPlant = false;
      tile.food = 0;
    }
    for (let z = 0; z < state.height; z++) state.tiles[z * state.width + 7].type = 'water';
    state.tiles[3 * state.width + 7].type = 'grass';
    inhabitant.x = 5.5;
    inhabitant.z = 5.5;
    inhabitant.speed = 1;

    expect(setManualDestination(state, inhabitant, 9.5, 5.5)).toBe(true);
    for (let i = 0; i < 100 && inhabitant.manualTarget; i++) {
      updateManualControl(state, inhabitant);
      const tile = state.tiles[Math.floor(inhabitant.z) * state.width + Math.floor(inhabitant.x)];
      expect(tile.type).not.toBe('water');
    }
    expect(inhabitant.manualTarget).toBeNull();
    expect(inhabitant.x).toBeGreaterThan(7);
  });

  it('reports unreachable manual destinations', () => {
    const state = createWorld(25, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    for (const tile of state.tiles) tile.type = 'grass';
    for (let z = 0; z < state.height; z++) state.tiles[z * state.width + 7].type = 'water';
    inhabitant.x = 5.5;
    inhabitant.z = 5.5;

    expect(setManualDestination(state, inhabitant, 9.5, 5.5)).toBe(false);
    expect(inhabitant.lastThought).toContain('No safe route');
  });

  it('moves the body and can stop it', () => {
    const state = createWorld(13, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    let tileIndex = -1;
    for (let z = 0; z < state.height - 1 && tileIndex < 0; z++) {
      for (let x = 0; x < state.width - 1; x++) {
        const index = z * state.width + x;
        if (state.tiles[index].type !== 'water' && state.tiles[index + 1].type !== 'water') {
          tileIndex = index;
          break;
        }
      }
    }
    expect(tileIndex).toBeGreaterThanOrEqual(0);
    inhabitant.x = (tileIndex % state.width) + 0.5;
    inhabitant.z = Math.floor(tileIndex / state.width) + 0.5;
    const previousX = inhabitant.x;
    setManualDirection(inhabitant, 1, 0, 4);
    updateManualControl(state, inhabitant);
    expect(inhabitant.x).toBeGreaterThan(previousX);
    expect(inhabitant.facing).toBeCloseTo(Math.PI / 2);
    expect(inhabitant.playerControlled).toBe(true);

    stopManual(inhabitant);
    expect(inhabitant.manualMove).toBeNull();
    expect(inhabitant.action).toBe('idle');
  });

  it('performs custom single-word actions', () => {
    const state = createWorld(15, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    beginThought(inhabitant, 'fart');
    for (let i = 0; i < 4; i++) stepWorld(state);
    expect(inhabitant.action).toBe('acting');
    expect(inhabitant.actionText).toBe('fart');
    for (let i = 0; i < ACTING_TICKS; i++) stepWorld(state);
    expect(inhabitant.action).toBe('idle');
  });

  it('performs custom multi-word actions without AI', () => {
    const state = createWorld(19, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    beginThought(inhabitant, 'dance around the box');
    applyThought(state, inhabitant);
    expect(inhabitant.action).toBe('acting');
    expect(inhabitant.actionText).toBe('dance around the box');
  });

  it('applies typed commands through the host', async () => {
    const host = new SimHost(createWorld(20, 16, 16, 1));
    host.enterMind(0);
    await host.submitThought('eat');
    expect(host.world.inhabitants[0].action).toBe('seekingFood');
  });

  it('marries an eligible person from a brain prompt', () => {
    const state = createWorld(16, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 25;
    second.ageYears = 25;

    beginThought(first, `marry with ${second.name}`);
    applyThought(state, first);
    expect(first.partnerId).toBe(second.id);
    expect(second.partnerId).toBe(first.id);
    expect(first.lastThought).toBe(`I married ${second.name}.`);
  });

  it('switches between third, first, and back perspectives', () => {
    const host = new SimHost(createWorld(18, 16, 16, 1));
    expect(host.cameraMode).toBe('third');
    host.enterMind(0);
    expect(host.cameraMode).toBe('first');
    host.setCameraMode('back');
    expect(host.cameraMode).toBe('back');
    host.setCameraMode('third');
    expect(host.cameraMode).toBe('third');
    host.enterMind(0);
    host.closeMind();
    expect(host.cameraMode).toBe('third');
  });

  it('does not kill an inhabitant while an AI thought is pending', () => {
    const state = createWorld(17, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    inhabitant.health = 0.1;
    inhabitant.needs = { food: 0, water: 0, rest: 0 };
    inhabitant.thoughtTimer = -1;

    stepWorld(state);
    expect(inhabitant.alive).toBe(true);
    expect(state.stats.deaths).toBe(0);
  });

  it('keeps basic needs active during manual control', () => {
    const state = createWorld(23, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    const settlement = state.settlements[0];
    const tileX = settlement.tileIndex % state.width;
    const tileZ = Math.floor(settlement.tileIndex / state.width);
    inhabitant.x = tileX + 0.5;
    inhabitant.z = tileZ + 0.5;
    inhabitant.prevX = inhabitant.x;
    inhabitant.prevZ = inhabitant.z;
    inhabitant.ageYears = 25;
    inhabitant.health = 100;
    inhabitant.needs = { food: 100, water: 100, rest: 100 };
    inhabitant.playerControlled = true;
    inhabitant.action = 'idle';
    inhabitant.actionTimer = 9999;
    settlement.stockpile.food = 1000;

    for (let i = 0; i < 300; i++) stepWorld(state);

    expect(inhabitant.alive).toBe(true);
    expect(state.stats.deaths).toBe(0);
  });

  it('moves relative to the first-person view', () => {
    const host = new SimHost(createWorld(14, 16, 16, 1));
    host.enterMind(0);
    expect(host.mindOpen).toBe(true);
    host.moveSelected(1, 0);
    const inhabitant = host.world.inhabitants[0];
    expect(inhabitant.manualMove?.x).toBeCloseTo(0);
    expect(inhabitant.manualMove?.z).toBeCloseTo(1);
  });
});
