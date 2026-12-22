import { describe, expect, it } from 'vitest';
import { SOCIETY_INTERVAL } from './constants';
import { answerDialogue, updateDialogue } from './dialogue';
import { createWorld } from './engine';

describe('nearby conversations', () => {
  it('asks a question when a controlled person is near another inhabitant', () => {
    const state = createWorld(41, 16, 16, 2);
    const [player, npc] = state.inhabitants;
    player.playerControlled = true;
    npc.x = player.x + 0.5;
    npc.z = player.z;
    state.tick = SOCIETY_INTERVAL;

    updateDialogue(state);
    expect(state.activeDialogue).not.toBeNull();
    expect(state.activeDialogue?.playerId).toBe(player.id);
    expect(state.activeDialogue?.npcId).toBe(npc.id);
    expect(state.activeDialogue?.question.length).toBeGreaterThan(0);
    expect(state.chat.some((message) => message.speakerId === npc.id && message.text === state.activeDialogue?.question)).toBe(true);
  });

  it('records the answer and changes the relationship', () => {
    const state = createWorld(42, 16, 16, 2);
    const [player, npc] = state.inhabitants;
    player.playerControlled = true;
    npc.x = player.x + 0.5;
    npc.z = player.z;
    state.tick = SOCIETY_INTERVAL;
    updateDialogue(state);

    expect(answerDialogue(state, 'Yes, I need help')).toBe(true);
    expect(state.activeDialogue?.answer).toBe('Yes, I need help');
    expect(state.activeDialogue?.npcResponse).toBe('Thanks for talking with me.');
    expect(player.relationships.find((relationship) => relationship.id === npc.id)?.affinity).toBeGreaterThan(0);
    expect(state.events.some((event) => event.type === 'interaction')).toBe(true);
    expect(state.chat.some((message) => message.speakerId === player.id && message.text === 'Yes, I need help')).toBe(true);
    expect(state.chat.some((message) => message.speakerId === npc.id && message.text === 'Thanks for talking with me.')).toBe(true);
  });

  it('uses an AI dialogue response and sentiment', () => {
    const state = createWorld(43, 16, 16, 2);
    const [player, npc] = state.inhabitants;
    state.activeDialogue = {
      npcId: npc.id,
      playerId: player.id,
      question: 'How are you?',
      tick: 0,
    };

    const initialAffinity = player.relationships.find((relationship) => relationship.id === npc.id)?.affinity ?? 0;
    expect(
      answerDialogue(state, 'I need space', { sentiment: 'negative', response: 'I understand.' }),
    ).toBe(true);
    expect(state.activeDialogue?.npcResponse).toBe('I understand.');
    expect(player.relationships.find((relationship) => relationship.id === npc.id)?.affinity).toBeLessThan(initialAffinity);
  });
});
