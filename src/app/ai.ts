import type { AIInterpretation, Needs, Occupation, InhabitantAction } from '../simulation/types';

export interface AIContext {
  needs: Needs;
  occupation: Occupation;
  action: InhabitantAction;
  x: number;
  z: number;
  width: number;
  height: number;
  settlement: string | null;
}

const ACTIONS = new Set(['eat', 'drink', 'sleep', 'work', 'wander', 'stop', 'move', 'act']);

function isDeterministicPrompt(prompt: string): boolean {
  const text = prompt.trim().toLowerCase();
  if (!text || /^[a-z]+$/.test(text)) return true;
  if (/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.test(text)) return true;
  return /\b(stop|halt|freeze|sleep|nap|bed|rest|eat|food|hungry|drink|water|thirsty|work|job|build|farm|mine|gather|marry|marriage|wed|north|south|east|west|wander|explore|fart|toot)\b/.test(text);
}

export async function interpretWithAI(prompt: string, context: AIContext): Promise<AIInterpretation | null> {
  if (isDeterministicPrompt(prompt)) return null;
  const endpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;
  if (!endpoint) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, context }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const value = (await response.json()) as Partial<AIInterpretation>;
    if (!value.action || !ACTIONS.has(value.action)) return null;
    if (value.actionText !== undefined && (typeof value.actionText !== 'string' || value.actionText.length > 80)) {
      return null;
    }
    if (value.target) {
      const { x, z } = value.target;
      if (
        typeof x !== 'number' ||
        typeof z !== 'number' ||
        !Number.isFinite(x) ||
        !Number.isFinite(z) ||
        x < 0 ||
        z < 0 ||
        x > context.width ||
        z > context.height
      ) {
        return null;
      }
    }
    return value as AIInterpretation;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
