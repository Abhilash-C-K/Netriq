import unittest
from unittest.mock import MagicMock
import pandas as pd
import numpy as np

# Adjust path to import src
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.ai.predictor import Predictor

class TestPredictor(unittest.TestCase):
    def setUp(self):
        # Create mock components
        self.mock_model = MagicMock()
        self.mock_scaler = MagicMock()
        self.mock_feature_encoders = {}
        self.mock_target_encoder = MagicMock()
        
        self.feature_names = ["Duration_ms", "Packets_per_sec", "Protocol"]
        
        # Mock protocol encoder
        proto_encoder = MagicMock()
        proto_encoder.classes_ = ["TCP", "UDP"]
        proto_encoder.transform = lambda x: [1] if x[0] == "TCP" else [2]
        self.mock_feature_encoders["Protocol"] = proto_encoder
        
        self.components = {
            "model": self.mock_model,
            "scaler": self.mock_scaler,
            "feature_names": self.feature_names,
            "feature_encoders": self.mock_feature_encoders,
            "target_encoder": self.mock_target_encoder
        }
        self.predictor = Predictor(self.components)

    def test_prepare_data_drops_metadata(self):
        # Input dataframe with metadata and valid features
        df = pd.DataFrame([{
            "Flow_ID": "123",
            "Timestamp": "2026-07-18",
            "Source_IP": "192.168.1.1",
            "Duration_ms": 100,
            "Packets_per_sec": 10.0,
            "Protocol": "TCP",
            "Label": "Attack",
            "Attack_Type": "DDoS"
        }])
        
        # Mock scaler transform to return scaled values matching feature names
        self.mock_scaler.transform.return_value = np.array([[0.1, 0.2, 1.0]])
        
        prepared = self.predictor.prepare_data(df)
        
        # Verify metadata columns are dropped
        for col in ["Flow_ID", "Timestamp", "Source_IP", "Label", "Attack_Type"]:
            self.assertNotIn(col, prepared.columns)
            
        # Verify feature columns remain
        for col in self.feature_names:
            self.assertIn(col, prepared.columns)

    def test_prepare_data_fills_missing_features(self):
        # Missing "Duration_ms" in incoming df
        df = pd.DataFrame([{
            "Packets_per_sec": 10.0,
            "Protocol": "UDP"
        }])
        
        # Mock scaler transform to return the same dataframe shape
        self.mock_scaler.transform.side_effect = lambda x: x.values
        
        prepared = self.predictor.prepare_data(df)
        
        # Verify Duration_ms was added and defaulted to 0
        self.assertIn("Duration_ms", prepared.columns)
        self.assertEqual(prepared.loc[0, "Duration_ms"], 0)

    def test_predict_returns_correct_format(self):
        df = pd.DataFrame([{
            "Duration_ms": 100,
            "Packets_per_sec": 10.0,
            "Protocol": "TCP"
        }])
        
        # Mock scale
        self.mock_scaler.transform.return_value = np.array([[0.1, 0.2, 1.0]])
        # Mock model prediction (predict returns array of class IDs, say [1])
        self.mock_model.predict.return_value = np.array([1])
        # Mock model predict_proba (predict_proba returns probability arrays)
        self.mock_model.predict_proba.return_value = np.array([[0.1, 0.9]])
        # Mock target encoder (inverse_transform returns label string)
        self.mock_target_encoder.inverse_transform.return_value = np.array(["Attack"])
        
        results = self.predictor.predict(df)
        
        # Verify results structure
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["prediction"], "Attack")
        self.assertEqual(results[0]["confidence"], 90.0) # max of [0.1, 0.9] * 100

if __name__ == '__main__':
    unittest.main()
