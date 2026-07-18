"""
NETRIQ V2
Training Pipeline
"""
import joblib
from sklearn.model_selection import train_test_split
from src.preprocessing import DataPreprocessor
from src.trainer import Trainer

# -----------------------------
# Configuration
# -----------------------------
DATASET_PATH = "data_sheets/network_traffic_dataset_100000.csv"
TARGET_COLUMN = "Label"
MODEL_NAME = "network_traffic_RandomForest"
DATASET_NAME = "network_traffic_dataset_100000"

# -----------------------------
# Create Objects
# -----------------------------
preprocessor = DataPreprocessor()
trainer = Trainer()

print("=" * 60)
print("NETRIQ V2 Training Pipeline")
print("=" * 60)

# -----------------------------
# Load Dataset
# -----------------------------
df = preprocessor.load_dataset(DATASET_PATH)

# Inspect Dataset
preprocessor.inspect_dataset(df)

# Clean Dataset
df = preprocessor.clean_dataset(df)

print("\nDataset Ready for Training [OK]")

# Encode Features
df = preprocessor.encode_features(df, TARGET_COLUMN)

print("Features Encoded Successfully [OK]")

# Split Features and Target
X, y = preprocessor.split_features_target(df, TARGET_COLUMN)

print(f"Feature Matrix : {X.shape}")
print(f"Target Vector  : {y.shape}")
print("\nFeature Columns:")
print(X.columns.tolist())

# Split into training and testing sets
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

print("\nTrain/Test Split Completed [OK]")
print(f"Training Samples : {len(X_train)}")
print(f"Testing Samples  : {len(X_test)}")

# Scale features
X_train = preprocessor.scale_features(X_train, training=True)
X_test = preprocessor.scale_features(X_test, training=False)

print("\nFeature Scaling Completed [OK]")

# -----------------------------
# Train Model
# -----------------------------
trainer.train(X_train, y_train)

# -----------------------------
# Evaluate Model
# -----------------------------
trainer.evaluate(X_test, y_test)

# -----------------------------
# Save Model
# -----------------------------
trainer.save_model(
    model_name=MODEL_NAME,
    preprocessor=preprocessor,
    feature_names=list(X.columns),
    dataset_name=DATASET_NAME
)

print("\nTraining Pipeline Completed [OK]")
