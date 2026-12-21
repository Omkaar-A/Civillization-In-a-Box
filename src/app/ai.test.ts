import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWorld } from '../simulation/engine';
import { applyAIInterpretation } from '../simulation/mind';
import { interpretWithAI, type AIContext } from './ai';

const context: AIContext = {
  needs: { food: 50, water: 50, rest: 50 },
  occupation: 'none',
  action: 'idle',
  x: 1,
  z: 1,
  width: 16,
  height: 16,
  settlement: 'Hearth',
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('AI interpretation', () => {
  it('uses the fallback when no AI endpoint is configured', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', '');
    await expect(interpretWithAI('eat', context)).resolves.toBeNull();
  });

  it('uses AI for known commands', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ action: 'eat' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(interpretWithAI('eat', context)).resolves.toEqual({ action: 'eat' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('accepts a valid custom action from the backend', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ action: 'act', actionText: 'dance' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(interpretWithAI('dance around', context)).resolves.toEqual({
      action: 'act',
      actionText: 'dance',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rejects actions outside the allowed set', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ action: 'fly' }) })),
    );

    await expect(interpretWithAI('fly away', context)).resolves.toBeNull();
  });

  it('applies a custom AI action to the inhabitant', () => {
    const state = createWorld(51, 16, 16, 1);
    const inhabitant = state.inhabitants[0];
    applyAIInterpretation(state, inhabitant, { action: 'act', actionText: 'fart' });
    expect(inhabitant.action).toBe('acting');
    expect(inhabitant.actionText).toBe('fart');
  });

  it('applies an AI marriage response', () => {
    const state = createWorld(52, 16, 16, 2);
    const [first, second] = state.inhabitants;
    first.gender = 'female';
    second.gender = 'male';
    first.ageYears = 25;
    second.ageYears = 25;
    first.thought = `marry with ${second.name}`;

    applyAIInterpretation(state, first, { action: 'act', actionText: 'marry' });
    expect(first.partnerId).toBe(second.id);
    expect(second.partnerId).toBe(first.id);
  });
});
