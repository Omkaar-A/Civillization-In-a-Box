import http from 'node:http';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const ACTIONS = new Set(['eat', 'drink', 'sleep', 'work', 'wander', 'stop', 'move', 'act']);
const requests = new Map();

function corsHeaders(origin) {
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
  }
  return {};
}

function sendJson(response, status, body, origin) {
  response.writeHead(status, { 'Content-Type': 'application/json', ...corsHeaders(origin) });
  response.end(JSON.stringify(body));
}

function validateInterpretation(value, context) {
  if (!value || !ACTIONS.has(value.action)) throw new Error('Invalid action');
  const result = { action: value.action };
  if (value.action === 'act') {
    if (typeof value.actionText !== 'string' || !value.actionText.trim()) throw new Error('Missing action text');
    result.actionText = value.actionText.trim().slice(0, 80);
  }
  if (value.action === 'move') {
    const { x, z } = value.target || {};
    if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) {
      throw new Error('Invalid target');
    }
    result.target = {
      x: Math.max(0, Math.min(context.width, x)),
      z: Math.max(0, Math.min(context.height, z)),
    };
  }
  return result;
}

async function interpret(prompt, context) {
  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.MISTRAL_MODEL || 'mistral-5-0-nano',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'You interpret commands for a civilization game. Return only a JSON object with action and optional actionText or target. Allowed actions: eat, drink, sleep, work, wander, stop, move, act. Use move only when the user provides explicit numeric x,z coordinates; otherwise use wander. Use act for custom physical actions and set actionText to a short description of at most 60 characters. Do not use markdown or explain.',
        },
        {
          role: 'user',
          content: `Prompt: ${prompt}\nContext: ${JSON.stringify(context)}`,
        },
      ],
    }),
  });
  if (!response.ok) throw new Error('AI request failed');
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('Invalid AI response');
  const parsed = JSON.parse(content.replace(/```json|```/g, '').trim());
  return validateInterpretation(parsed, context);
}

async function handle(request, response) {
  const origin = request.headers.origin;
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      ...corsHeaders(origin),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    response.end();
    return;
  }
  if (request.url !== '/api/interpret' || request.method !== 'POST') {
    sendJson(response, 404, { error: 'Not found' }, origin);
    return;
  }

  const ip = request.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = requests.get(ip) || { start: now, count: 0 };
  if (now - entry.start > 60000) {
    entry.start = now;
    entry.count = 0;
  }
  entry.count += 1;
  requests.set(ip, entry);
  if (entry.count > 30) {
    sendJson(response, 429, { error: 'Too many requests' }, origin);
    return;
  }
  if (!process.env.MISTRAL_API_KEY) {
    sendJson(response, 503, { error: 'AI backend is not configured' }, origin);
    return;
  }

  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
  });
  request.on('end', async () => {
    try {
      if (body.length > 4096) {
        sendJson(response, 413, { error: 'Request too large' }, origin);
        return;
      }
      const { prompt, context } = JSON.parse(body);
      if (
        typeof prompt !== 'string' ||
        !prompt.trim() ||
        prompt.length > 500 ||
        !context ||
        typeof context.width !== 'number' ||
        typeof context.height !== 'number'
      ) {
        sendJson(response, 400, { error: 'Invalid request' }, origin);
        return;
      }
      const interpretation = await interpret(prompt.trim(), context);
      sendJson(response, 200, interpretation, origin);
    } catch {
      sendJson(response, 502, { error: 'AI interpretation failed' }, origin);
    }
  });
}

const server = http.createServer(handle);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(PORT, HOST, () => {
    console.log(`AI backend listening on http://${HOST}:${PORT}`);
  });
}

export { server };
