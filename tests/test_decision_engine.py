import unittest

# Adjust path to import src
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.ai.decision_engine import DecisionEngine

class TestDecisionEngine(unittest.TestCase):
    def setUp(self):
        self.engine = DecisionEngine()

    def test_decide_none(self):
        result = self.engine.decide({"severity": "None"})
        self.assertEqual(result["decision"], "ALLOW")
        self.assertEqual(result["response"], "Traffic is safe.")

    def test_decide_informational(self):
        result = self.engine.decide({"severity": "Informational"})
        self.assertEqual(result["decision"], "LOG")

    def test_decide_low(self):
        result = self.engine.decide({"severity": "Low"})
        self.assertEqual(result["decision"], "MONITOR")

    def test_decide_medium(self):
        result = self.engine.decide({"severity": "Medium"})
        self.assertEqual(result["decision"], "ALERT")

    def test_decide_high(self):
        result = self.engine.decide({"severity": "High"})
        self.assertEqual(result["decision"], "BLOCK")

    def test_decide_critical(self):
        result = self.engine.decide({"severity": "Critical"})
        self.assertEqual(result["decision"], "QUARANTINE")

    def test_decide_unknown(self):
        result = self.engine.decide({"severity": "InvalidSeverity"})
        self.assertEqual(result["decision"], "UNKNOWN")

if __name__ == '__main__':
    unittest.main()
