"""
NETRIQ V2
AI Prediction Engine
"""

import pandas as pd


class Predictor:
    """
    Loads the trained model and predicts
    incoming network logs.
    """

    def __init__(self, components):
        self.model = components["model"]
        self.scaler = components["scaler"]
        self.feature_names = components["feature_names"]
        self.feature_encoders = components["feature_encoders"]
        self.target_encoder = components["target_encoder"]

    # --------------------------------------------------
    # Prepare Incoming Data
    # --------------------------------------------------
    def prepare_data(self, dataframe):
        """
        Prepare incoming logs before prediction.
        """

        # Drop metadata columns that should never be features
        METADATA_COLS = ["Flow_ID", "Timestamp", "Source_IP", "Label", "Attack_Type"]
        dataframe = dataframe.drop(
            columns=[c for c in METADATA_COLS if c in dataframe.columns]
        )

        # Keep only required feature columns; fill any missing ones with 0
        for col in self.feature_names:
            if col not in dataframe.columns:
                dataframe[col] = 0

        dataframe = dataframe[self.feature_names].copy()

        # Encode categorical columns safely — skip label/metadata keys
        SKIP_ENCODE = {"Attack_Type", "Label"}

        for column, encoder in self.feature_encoders.items():

            # Skip label columns and columns not present as features
            if column in SKIP_ENCODE or column not in dataframe.columns:
                continue

            encoded_values = []

            for value in dataframe[column].astype(str):

                # If category exists in the encoder
                if value in encoder.classes_:
                    encoded_values.append(
                        encoder.transform([value])[0]
                    )

                # Unknown category → default to 0
                else:
                    encoded_values.append(0)

            dataframe[column] = encoded_values

        # Scale Features
        dataframe = pd.DataFrame(
            self.scaler.transform(dataframe),
            columns=self.feature_names
        )

        return dataframe


    # --------------------------------------------------
    # Predict
    # --------------------------------------------------
    def predict(self, dataframe):
        """
        Predict incoming logs.
        """

        dataframe = self.prepare_data(dataframe)

        predictions = self.model.predict(dataframe)

        probabilities = self.model.predict_proba(dataframe)

        labels = self.target_encoder.inverse_transform(predictions)

        results = []

        for i in range(len(labels)):

            confidence = float(round(max(probabilities[i]) * 100, 2))

            results.append({
                "prediction": str(labels[i]),
                "confidence": confidence
            })

        return results
