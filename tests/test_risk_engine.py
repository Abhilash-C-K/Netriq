import unittest
from unittest.mock import patch

# Adjust path to import src
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.ai.risk_engine import RiskEngine
from src.config_store import SETTINGS

class TestRiskEngine(unittest.TestCase):
    def setUp(self):
        self.engine = RiskEngine()

    def test_normal_traffic(self):
        # Even if confidence is high, normal traffic is allowed with 0 risk score
        result = self.engine.calculate("normal", 99.0)
        self.assertEqual(result["risk_score"], 0.0)
        self.assertEqual(result["severity"], "None")
        self.assertEqual(result["action"], "Allow")

        # Case insensitivity test
        result = self.engine.calculate("Normal", 50.0)
        self.assertEqual(result["severity"], "None")

    @patch('src.ai.risk_engine.SETTINGS')
    def test_attack_below_threshold(self, mock_settings):
        # Set threshold to 90.0
        mock_settings.get.return_value = 90.0
        
        # Confidence 80 is below threshold (90.0)
        result = self.engine.calculate("Attack", 80.0)
        self.assertEqual(result["severity"], "Low")
        self.assertEqual(result["action"], "Log & Observe")

    @patch('src.ai.risk_engine.SETTINGS')
    def test_attack_medium_risk(self, mock_settings):
        # Set threshold to 80.0
        mock_settings.get.return_value = 80.0
        # remaining = 20.0
        # Medium: confidence is between threshold and threshold + 0.25 * remaining (80.0 to 85.0)
        result = self.engine.calculate("Attack", 82.0)
        self.assertEqual(result["severity"], "Medium")
        self.assertEqual(result["action"], "Monitor")

    @patch('src.ai.risk_engine.SETTINGS')
    def test_attack_high_risk(self, mock_settings):
        # Set threshold to 80.0
        mock_settings.get.return_value = 80.0
        # remaining = 20.0
        # High: confidence is between threshold + 0.25 * remaining and threshold + 0.6 * remaining (85.0 to 92.0)
        result = self.engine.calculate("Attack", 88.0)
        self.assertEqual(result["severity"], "High")
        self.assertEqual(result["action"], "Block")

    @patch('src.ai.risk_engine.SETTINGS')
    def test_attack_critical_risk(self, mock_settings):
        # Set threshold to 80.0
        mock_settings.get.return_value = 80.0
        # remaining = 20.0
        # Critical: confidence >= threshold + 0.6 * remaining (92.0+)
        result = self.engine.calculate("Attack", 95.0)
        self.assertEqual(result["severity"], "Critical")
        self.assertEqual(result["action"], "Block Immediately")

if __name__ == '__main__':
    unittest.main()
