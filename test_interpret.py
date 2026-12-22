import json
import unittest
from io import BytesIO
from unittest.mock import patch
from urllib import error

from app import (
    GroqError,
    _rate_limits,
    call_groq,
    rate_limit_exceeded,
    validate_dialogue_response,
    validate_interpretation,
)


class ValidateInterpretationTests(unittest.TestCase):
    def setUp(self):
        self.context = {'width': 32, 'height': 32}

    def test_accepts_custom_action(self):
        result = validate_interpretation({'action': 'act', 'actionText': ' fart '}, self.context)
        self.assertEqual(result, {'action': 'act', 'actionText': 'fart'})

    def test_rejects_unknown_action(self):
        with self.assertRaises(ValueError):
            validate_interpretation({'action': 'fly'}, self.context)

    def test_clamps_move_target_to_world(self):
        result = validate_interpretation(
            {'action': 'move', 'target': {'x': 100, 'z': -5}},
            self.context,
        )
        self.assertEqual(result['target'], {'x': 32.0, 'z': 0.0})

    def test_rejects_missing_action_text(self):
        with self.assertRaises(ValueError):
            validate_interpretation({'action': 'act'}, self.context)

    def test_accepts_dialogue_response(self):
        result = validate_dialogue_response({'sentiment': 'positive', 'response': ' Hello! '})
        self.assertEqual(result, {'sentiment': 'positive', 'response': 'Hello!'})

    def test_rejects_invalid_dialogue_sentiment(self):
        with self.assertRaises(ValueError):
            validate_dialogue_response({'sentiment': 'angry', 'response': 'Hello'})

    def test_calls_groq_for_dialogue(self):
        content = json.dumps({'sentiment': 'positive', 'response': 'Hello!'})
        payload = json.dumps({'choices': [{'message': {'content': content}}]}).encode()
        with patch.dict('app.os.environ', {'GROQ_API_KEY': 'test-key'}), patch('app.request.urlopen') as urlopen:
            urlopen.return_value = BytesIO(payload)
            result = call_groq('Yes', self.context, 'How are you?')
        self.assertEqual(result, {'sentiment': 'positive', 'response': 'Hello!'})

    def test_http_errors_have_safe_messages(self):
        with patch.dict('app.os.environ', {'GROQ_API_KEY': 'test-key'}), patch('app.request.urlopen') as urlopen:
            urlopen.side_effect = error.HTTPError(
                'https://api.groq.com', 401, 'Unauthorized', {}, None
            )
            with self.assertRaises(GroqError) as raised:
                call_groq('fart', self.context)
        self.assertEqual(str(raised.exception), 'Groq returned HTTP 401')

    def test_includes_groq_error_detail(self):
        with patch.dict('app.os.environ', {'GROQ_API_KEY': 'test-key'}), patch('app.request.urlopen') as urlopen:
            urlopen.side_effect = error.HTTPError(
                'https://api.groq.com',
                403,
                'Forbidden',
                {},
                BytesIO(b'{"error":{"message":"Invalid API key"}}'),
            )
            with self.assertRaises(GroqError) as raised:
                call_groq('fart', self.context)
        self.assertEqual(str(raised.exception), 'Groq returned HTTP 403: Invalid API key')

    def test_rate_limit(self):
        _rate_limits.clear()
        try:
            for _ in range(30):
                self.assertFalse(rate_limit_exceeded('test-client'))
            self.assertTrue(rate_limit_exceeded('test-client'))
        finally:
            _rate_limits.clear()


if __name__ == '__main__':
    unittest.main()
