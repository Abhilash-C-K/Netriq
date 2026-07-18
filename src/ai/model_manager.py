"""
NETRIQ V2
Model Manager
"""

import os
import joblib


class ModelManager:

    def __init__(self, models_directory="models"):
        self.models_directory = models_directory

    def get_model_path(self, model_name):
        """
        Return the complete path of a model.
        """

        return os.path.join(
            self.models_directory,
            f"{model_name}.joblib"
        )
    
    def load_model(self, model_name):
        """
        Load a trained AI model bundle.
        """

        model_path = self.get_model_path(model_name)

        if not os.path.exists(model_path):
            raise FileNotFoundError(
                f"Model not found: {model_path}"
            )

        bundle = joblib.load(model_path)

        from src.utils.logger import get_logger
        logger = get_logger("src.ai.model_manager")
        logger.info(f"Model Loaded Successfully: {model_name}")

        return bundle
    
    def get_components(self, bundle):
        """
        Extract components from the model bundle.
        """

        return {
            "model": bundle["model"],
            "scaler": bundle["scaler"],
            "target_encoder": bundle["target_encoder"],
            "feature_encoders": bundle["feature_encoders"],
            "feature_names": bundle["feature_names"]
        }
