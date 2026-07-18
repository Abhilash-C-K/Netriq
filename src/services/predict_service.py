"""
NETRIQ V2
Prediction Service
"""

import math
import pandas as pd

from src.ai.model_manager import ModelManager
from src.ai.predictor import Predictor
from src.ai.risk_engine import RiskEngine
from src.ai.decision_engine import DecisionEngine
from src.services.threat_service import save_threat

from src.config import MODEL_NAME
from src.config_store import QUARANTINED_IPS


# --------------------------------------------------
# Lazy Loaded Predictor
# --------------------------------------------------

_predictor = None


def _get_predictor():

    global _predictor

    if _predictor is None:

        manager = ModelManager()

        bundle = manager.load_model(MODEL_NAME)

        components = manager.get_components(bundle)

        _predictor = Predictor(components)

    return _predictor


# --------------------------------------------------
# Utility
# --------------------------------------------------

def safe_str(value):

    if value is None:
        return ""

    if isinstance(value, float) and math.isnan(value):
        return ""

    value = str(value).strip()

    if value.lower() == "nan":
        return ""

    return value


# --------------------------------------------------
# Prediction
# --------------------------------------------------

def predict_file(file_name):

    predictor = _get_predictor()

    risk_engine = RiskEngine()

    decision_engine = DecisionEngine()

    logs = pd.read_csv(file_name)

    raw_logs = logs.to_dict(orient="records")

    predictions = predictor.predict(logs)

    final_results = []

    for i, result in enumerate(predictions):

        raw = raw_logs[i] if i < len(raw_logs) else {}

        source_ip = safe_str(raw.get("Source_IP"))

        # -----------------------------
        # Quarantine Check
        # -----------------------------

        # -----------------------------
        # Quarantine & Threat Intelligence Checks
        # -----------------------------
        from src.services.reputation_service import check_ip_reputation
        reputation = check_ip_reputation(source_ip)

        if source_ip in QUARANTINED_IPS:
            prediction = "Attack"
            confidence = 100.0
            risk = {
                "risk_score": 100.0,
                "severity": "Critical",
                "action": "Block Immediately"
            }
            decision = {
                "decision": "QUARANTINE",
                "response": "Device actively isolated by administrator."
            }
        elif reputation and reputation.get("reputation") == "Malicious":
            prediction = "Attack"
            confidence = 99.9
            risk = {
                "risk_score": 99.9,
                "severity": "High",
                "action": "Block"
            }
            decision = {
                "decision": "BLOCK",
                "response": f"Source IP blacklisted in Threat Intelligence: {reputation.get('source')}."
            }
        else:
            prediction = result["prediction"]
            confidence = result["confidence"]
            risk = risk_engine.calculate(
                prediction,
                confidence
            )
            decision = decision_engine.decide(risk)

        # -----------------------------
        # Final Record
        # -----------------------------

        # Determine if Threat Intel flagged this record
        reputation_flag = (reputation.get("source") if reputation and reputation.get("reputation") == "Malicious" else None)

        record = {
            "source_ip": source_ip,
            "destination_ip": safe_str(raw.get("Destination_IP")),
            "protocol": safe_str(raw.get("Protocol")),
            "source_port": safe_str(raw.get("Source_Port") or raw.get("Src_Port")),
            "destination_port": safe_str(raw.get("Destination_Port") or raw.get("Dst_Port")),
            "attack_type": safe_str(raw.get("Attack_Type")),
            "original_timestamp": safe_str(raw.get("Timestamp")),
            "prediction": prediction,
            "confidence": confidence,
            "risk_score": risk["risk_score"],
            "severity": risk["severity"],
            "action": risk["action"],
            "decision": decision["decision"],
            "response": decision["response"],
            "reputation_flag": reputation_flag
        }

        final_results.append(record)

        # Save into MongoDB
        save_threat(record)

    return final_results
