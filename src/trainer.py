"""
NETRIQ V2
Training Engine
"""

from sklearn.metrics import accuracy_score, classification_report
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split

import joblib
import os


class Trainer:

    def __init__(self):

        self.model = RandomForestClassifier(
            n_estimators=200,
            random_state=42
        )




    def train(self, X_train, y_train):
        """
        Train the Random Forest model.
        """

        print("=" * 50)
        print("Training Model...")
        print("=" * 50)

        self.model.fit(X_train, y_train)

        print("Training Completed Successfully")

        return self.model
    

    def evaluate(self, X_test, y_test):
        """
        Evaluate the trained model.
        """

        print("=" * 50)
        print("Evaluating Model...")
        print("=" * 50)

        predictions = self.model.predict(X_test)

        accuracy = accuracy_score(y_test, predictions)

        print(f"Accuracy : {accuracy * 100:.2f}%")

        print("\nClassification Report")
        print(classification_report(y_test, predictions))

        return accuracy
    
    def save_model(
        self,
        model_name,
        preprocessor,
        feature_names,
        dataset_name="unknown",
        save_dir="models"
    ):
        """
        Save the complete AI bundle.
        """

        os.makedirs(save_dir, exist_ok=True)

        bundle = {
            "model": self.model,
            "scaler": preprocessor.scaler,
            "target_encoder": preprocessor.target_encoder,
            "feature_encoders": preprocessor.feature_encoders,
            "feature_names": feature_names,
            "model_name": model_name,
            "dataset_name": dataset_name
        }

        file_path = os.path.join(
            save_dir,
            f"{model_name}.joblib"
        )

        joblib.dump(bundle, file_path)

        print("=" * 50)
        print("Model Saved Successfully")
        print("=" * 50)
        print(file_path)