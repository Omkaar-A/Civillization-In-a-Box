import type {
  AIDialogueResponse,
  AIInterpretation,
  Needs,
  Occupation,
  InhabitantAction,
} from '../simulation/types';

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
const DIALOGUE_SENTIMENTS = new Set(['positive', 'negative', 'neutral']);
const COORDINATES = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/;
const KNOWN_COMMAND = /^(stop|halt|freeze|sleep|nap|bed|rest|eat|food|hungry|drink|water|thirsty|work|job|build|farm|mine|gather|wander|explore|fart|toot|marry|marriage|wed|north|south|east|west|hello|hi|yes|no)\b/i;

export function isDeterministicPrompt(prompt: string): boolean {
  const text = prompt.trim();
  if (!text) return true;
  return (
    COORDINATES.test(text) ||
    /^[a-z]+$/i.test(text) ||
    KNOWN_COMMAND.test(text) ||
    /^do\s+/i.test(text)
  );
}

async function requestAI(body: Record<string, unknown>): Promise<unknown | null> {
  const endpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;
  if (!endpoint) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function interpretWithAI(prompt: string, context: AIContext): Promise<AIInterpretation | null> {
  if (!prompt.trim()) return null;
  const value = (await requestAI({ prompt, context })) as Partial<AIInterpretation> | null;
  if (!value?.action || !ACTIONS.has(value.action)) return null;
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
}

export async function respondWithAIDialogue(
  question: string,
  response: string,
  context: AIContext,
): Promise<AIDialogueResponse | null> {
  if (!question.trim() || !response.trim()) return null;
  const value = (await requestAI({
    prompt: response,
    dialogueQuestion: question,
    context,
  })) as Partial<AIDialogueResponse> | null;
  if (
    !value ||
    !value.sentiment ||
    !DIALOGUE_SENTIMENTS.has(value.sentiment) ||
    typeof value.response !== 'string' ||
    !value.response.trim() ||
    value.response.length > 240
  ) {
    return null;
  }
  return { sentiment: value.sentiment, response: value.response.trim() };
}
