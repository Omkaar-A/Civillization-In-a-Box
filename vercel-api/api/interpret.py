import json
import math
import os
import re
from http.server import BaseHTTPRequestHandler
from urllib import request

ACTIONS = {'eat', 'drink', 'sleep', 'work', 'wander', 'stop', 'move', 'act'}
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
    with request.urlopen(api_request, timeout=20) as response:
        data = json.loads(response.read().decode('utf-8'))
    content = data['choices'][0]['message']['content']
    if not isinstance(content, str):
        raise ValueError('Invalid AI response')
    cleaned = re.sub(r'```(?:json)?|```', '', content).strip()
    return validate_interpretation(json.loads(cleaned), context)


class handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def origin_allowed(self):
        origin = self.headers.get('Origin')
        return not origin or origin in ALLOWED_ORIGINS

    def send_json(self, status, payload):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        origin = self.headers.get('Origin')
        if origin:
            self.send_header('Access-Control-Allow-Origin', origin)
        self.send_header('Vary', 'Origin')
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode('utf-8'))

    def do_OPTIONS(self):
        if not self.origin_allowed():
            self.send_json(403, {'error': 'Forbidden'})
            return
        self.send_response(204)
        origin = self.headers.get('Origin')
        if origin:
            self.send_header('Access-Control-Allow-Origin', origin)
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Vary', 'Origin')
        self.end_headers()

    def do_POST(self):
        if self.path.split('?')[0] != '/api/interpret':
            self.send_json(404, {'error': 'Not found'})
            return
        if not self.origin_allowed():
            self.send_json(403, {'error': 'Forbidden'})
            return
        if not os.environ.get('GROQ_API_KEY'):
            self.send_json(503, {'error': 'AI backend is not configured'})
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length <= 0:
                self.send_json(400, {'error': 'Invalid request'})
                return
            if length > 4096:
                self.send_json(413, {'error': 'Request too large'})
                return
            data = json.loads(self.rfile.read(length).decode('utf-8'))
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
                self.send_json(400, {'error': 'Invalid request'})
                return
            self.send_json(200, call_groq(prompt.strip(), context))
        except Exception:
            self.send_json(502, {'error': 'AI interpretation failed'})
