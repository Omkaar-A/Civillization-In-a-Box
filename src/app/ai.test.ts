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
});
