"""
NETRIQ V2
Central Configuration Loader

Loads all environment variables from .env using python-dotenv.
Import this module anywhere you need a config value:

    from src.config import MONGO_URI, MODEL_NAME, LOG_FILE_PATH
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Locate the project root (.env sits next to api/ and src/)
_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(_ROOT / ".env")

# ── MongoDB ─────────────────────────────────────────────────
MONGO_URI    = os.getenv("MONGO_URI", "")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "netriq")

# ── API Security ─────────────────────────────────────────────
API_SECRET_KEY = os.getenv("API_SECRET_KEY", "")

# ── App Paths ────────────────────────────────────────────────
LOG_FILE_PATH = os.getenv("LOG_FILE_PATH", "incoming-logs/network_log.csv")
MODEL_NAME    = os.getenv("MODEL_NAME",    "network_traffic_RandomForest")

# ── Guard: warn loudly if critical vars are missing ──────────
_missing = [k for k, v in {
    "MONGO_URI":      MONGO_URI,
    "API_SECRET_KEY": API_SECRET_KEY,
}.items() if not v]

if _missing:
    import warnings
    warnings.warn(
        f"⚠️  Missing environment variables: {_missing}. "
        "Copy .env.example → .env and fill in your values.",
        stacklevel=2
    )
