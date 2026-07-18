"""
NETRIQ V2
Preprocessing Engine
"""

import pandas as pd
from sklearn.preprocessing import LabelEncoder, StandardScaler


class DataPreprocessor:

    def __init__(self):
        self.feature_encoders = {}
        self.target_encoder = LabelEncoder()
        self.scaler = StandardScaler()

    # ----------------------------------------------------
    # Load Dataset
    # ----------------------------------------------------
    def load_dataset(self, file_path):
        """
        Load dataset from CSV.
        """
        df = pd.read_csv(file_path)

        print("=" * 60)
        print("Dataset Loaded Successfully")
        print("=" * 60)
        print(f"Rows    : {df.shape[0]}")
        print(f"Columns : {df.shape[1]}")

        return df

    # ----------------------------------------------------
    # Inspect Dataset
    # ----------------------------------------------------
    def inspect_dataset(self, df):
        """
        Display dataset information.
        """
        print("\n" + "=" * 60)
        print("DATASET INSPECTION")
        print("=" * 60)

        print(f"Rows    : {df.shape[0]}")
        print(f"Columns : {df.shape[1]}")

        print("\nColumn Names")
        print(df.columns.tolist())

        print("\nData Types")
        print(df.dtypes)

        print("\nMissing Values")
        print(df.isnull().sum())

        print("\nDuplicate Rows")
        print(df.duplicated().sum())

    # ----------------------------------------------------
    # Clean Dataset
    # ----------------------------------------------------
    def clean_dataset(self, df):
        """
        Clean dataset by removing duplicates
        and handling missing values correctly.
        """
        print("\nCleaning Dataset...")

        # Remove duplicates
        before = len(df)
        df = df.drop_duplicates()
        after = len(df)

        print(f"Duplicates Removed : {before - after}")

        # Handle missing values
        for column in df.columns:

            if df[column].isnull().sum() == 0:
                continue

            # Numeric columns
            if pd.api.types.is_numeric_dtype(df[column]):
                df[column] = df[column].fillna(df[column].median())

            # Categorical columns
            else:
                mode = df[column].mode()

                if len(mode) > 0:
                    df[column] = df[column].fillna(mode[0])
                else:
                    df[column] = df[column].fillna("Unknown")

        print("Missing Values Handled Successfully")

        # Drop irrelevant metadata columns
        drop_cols = [
            c for c in ["Flow_ID", "Timestamp", "Source_IP"]
            if c in df.columns
        ]

        if drop_cols:
            df = df.drop(columns=drop_cols)
            print(f"Dropped metadata columns: {drop_cols}")

        return df

    # ----------------------------------------------------
    # Encode Features
    # ----------------------------------------------------
    def encode_features(self, df, target_column):
        """
        Encode categorical columns.
        """
        print("\nEncoding Features...")

        # Encode Target
        self.target_encoder.fit(df[target_column])

        df[target_column] = self.target_encoder.transform(
            df[target_column]
        )

        # Encode Remaining Columns
        for column in df.columns:

            if column == target_column:
                continue

            if (
                pd.api.types.is_string_dtype(df[column])
                or df[column].dtype == "object"
            ):

                encoder = LabelEncoder()

                encoder.fit(df[column].astype(str))

                df[column] = encoder.transform(
                    df[column].astype(str)
                )

                self.feature_encoders[column] = encoder

        print("Encoding Completed")

        return df

    # ----------------------------------------------------
    # Split Features / Target
    # ----------------------------------------------------
    def split_features_target(self, df, target_column):
        """
        Split dataset into X and y.
        """
        columns_to_drop = [target_column]

        if "Attack_Type" in df.columns:
            columns_to_drop.append("Attack_Type")

        X = df.drop(columns=columns_to_drop)
        y = df[target_column]

        return X, y

    # ----------------------------------------------------
    # Scale Features
    # ----------------------------------------------------
    def scale_features(self, X, training=True):
        """
        Scale feature values.
        """
        if training:
            X_scaled = self.scaler.fit_transform(X)
        else:
            X_scaled = self.scaler.transform(X)

        return pd.DataFrame(
            X_scaled,
            columns=X.columns
        )