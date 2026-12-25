import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWorld } from '../simulation/engine';
import { applyAIInterpretation } from '../simulation/mind';
import { SimHost } from './SimHost';
import { interpretWithAI, isDeterministicPrompt, respondWithAIDialogue, type AIContext } from './ai';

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

  it('uses AI for dialogue responses', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ sentiment: 'positive', response: 'Hello there!' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(respondWithAIDialogue('How are you?', 'Yes', context)).resolves.toEqual({
      sentiment: 'positive',
      response: 'Hello there!',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rejects invalid dialogue responses', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ sentiment: 'angry', response: 'Hello' }) })),
    );

    await expect(respondWithAIDialogue('How are you?', 'Yes', context)).resolves.toBeNull();
  });

  it('keeps deterministic commands off the AI request path', () => {
    expect(isDeterministicPrompt('eat')).toBe(true);
    expect(isDeterministicPrompt('go to 5,6')).toBe(true);
    expect(isDeterministicPrompt('dance')).toBe(false);
    expect(isDeterministicPrompt('dance around the box')).toBe(false);
  });

  it('uses AI for an unrecognized single-word action', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ action: 'act', actionText: 'dance' }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const host = new SimHost(createWorld(54, 16, 16, 1));
    host.enterMind(0);

    await host.submitThought('dance');

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(host.world.inhabitants[0].action).toBe('acting');
    expect(host.world.inhabitants[0].actionText).toBe('dance');
  });

  it('applies an AI dialogue response through the host', async () => {
    vi.stubEnv('VITE_AI_ENDPOINT', 'http://ai.test/interpret');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ sentiment: 'positive', response: 'Hello there!' }),
      })),
    );
    const host = new SimHost(createWorld(53, 16, 16, 2));
    const [player, npc] = host.world.inhabitants;
    host.world.activeDialogue = {
      npcId: npc.id,
      playerId: player.id,
      question: 'How are you?',
      tick: 0,
    };

    await expect(host.answerDialogue('Yes')).resolves.toBe(true);
    expect(host.world.activeDialogue?.npcResponse).toBe('Hello there!');
    expect(host.dialoguePending).toBe(false);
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
