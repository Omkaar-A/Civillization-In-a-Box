import unittest

from api.interpret import validate_interpretation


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


if __name__ == '__main__':
    unittest.main()
