import json
import logging
import math
import os
import re
from urllib import error, request

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

ACTIONS = {'eat', 'drink', 'sleep', 'work', 'wander', 'stop', 'move', 'act'}
logger = logging.getLogger(__name__)


class GroqError(RuntimeError):
    pass


ALLOWED_ORIGINS = set(
    origin.strip()
    for origin in os.environ.get(
        'ALLOWED_ORIGINS',
        'https://omkaar-a.github.io,http://localhost:5173,http://127.0.0.1:5173',
    ).split(',')
    if origin.strip()
)


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def validate_interpretation(value, context):
    if not isinstance(value, dict) or value.get('action') not in ACTIONS:
        raise ValueError('Invalid action')
    action = value['action']
    result = {'action': action}
    if action == 'act':
        text = value.get('actionText')
        if not isinstance(text, str) or not text.strip():
            raise ValueError('Missing action text')
        result['actionText'] = text.strip()[:80]
    if action == 'move':
        target = value.get('target') or {}
        x = target.get('x')
        z = target.get('z')
        if not is_number(x) or not is_number(z):
            raise ValueError('Invalid target')
        result['target'] = {
            'x': max(0, min(float(context['width']), float(x))),
            'z': max(0, min(float(context['height']), float(z))),
        }
    return result


def call_groq(prompt, context):
    api_key = os.environ.get('GROQ_API_KEY')
    if not api_key:
        raise RuntimeError('Groq API key is not configured')
    model = os.environ.get('GROQ_MODEL', 'llama-3.3-70b-versatile')
    payload = {
        'model': model,
        'temperature': 0.2,
        'messages': [
            {
                'role': 'system',
                'content': (
                    'You interpret commands for a civilization game. Return only a JSON object with action '
                    'and optional actionText or target. Allowed actions: eat, drink, sleep, work, wander, '
                    'stop, move, act. Use move only when the user provides explicit numeric x,z coordinates; '
                    'otherwise use wander. Use act for custom physical actions and set actionText to a short '
                    'description of at most 60 characters. Do not use markdown or explain.'
                ),
            },
            {
                'role': 'user',
                'content': f'Prompt: {prompt}\nContext: {json.dumps(context)}',
            },
        ],
    }
    api_request = request.Request(
        'https://api.groq.com/openai/v1/chat/completions',
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )
    try:
        with request.urlopen(api_request, timeout=20) as response:
            data = json.loads(response.read().decode('utf-8'))
    except error.HTTPError as exc:
        logger.error('Groq HTTP %s: %s', exc.code, exc.reason)
        detail = ''
        try:
            payload = json.loads(exc.read().decode('utf-8'))
            error_detail = payload.get('error') if isinstance(payload, dict) else None
            if isinstance(error_detail, dict):
                detail = error_detail.get('message', '')
            elif isinstance(error_detail, str):
                detail = error_detail
        except Exception:
            pass
        suffix = f': {detail.strip()[:200]}' if detail.strip() else ''
        raise GroqError(f'Groq returned HTTP {exc.code}{suffix}') from exc
    except error.URLError as exc:
        logger.error('Groq connection failed: %s', exc.reason)
        raise GroqError('Could not connect to Groq') from exc
    content = data['choices'][0]['message']['content']
    if not isinstance(content, str):
        raise ValueError('Invalid AI response')
    cleaned = re.sub(r'```(?:json)?|```', '', content).strip()
    return validate_interpretation(json.loads(cleaned), context)


app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(ALLOWED_ORIGINS),
    allow_methods=['POST', 'OPTIONS'],
    allow_headers=['Content-Type'],
)


def origin_allowed(request):
    origin = request.headers.get('origin')
    return not origin or origin in ALLOWED_ORIGINS


@app.post('/api/interpret')
async def interpret(request: Request):
    if not origin_allowed(request):
        return JSONResponse({'error': 'Forbidden'}, status_code=403)
    if not os.environ.get('GROQ_API_KEY'):
        return JSONResponse({'error': 'AI backend is not configured'}, status_code=503)

    length = int(request.headers.get('content-length', '0'))
    if length <= 0:
        return JSONResponse({'error': 'Invalid request'}, status_code=400)
    if length > 4096:
        return JSONResponse({'error': 'Request too large'}, status_code=413)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({'error': 'Invalid request'}, status_code=400)

    if not isinstance(data, dict):
        return JSONResponse({'error': 'Invalid request'}, status_code=400)
    prompt = data.get('prompt')
    context = data.get('context')
    if (
        not isinstance(prompt, str)
        or not prompt.strip()
        or len(prompt) > 500
        or not isinstance(context, dict)
        or not is_number(context.get('width'))
        or not is_number(context.get('height'))
    ):
        return JSONResponse({'error': 'Invalid request'}, status_code=400)

    try:
        result = await run_in_threadpool(call_groq, prompt.strip(), context)
        return JSONResponse(result)
    except Exception as exc:
        logger.exception('AI interpretation failed')
        message = str(exc) if isinstance(exc, GroqError) else 'AI interpretation failed'
        return JSONResponse({'error': message}, status_code=502)
