"""
NETRIQ V2
Threat Service - Saves predictions in MongoDB threat_logs and automatically groups them into incidents
"""

from datetime import datetime
from src.database.database import threat_collection, incident_collection
from src.websocket.manager import broadcast_threat

# Per-source-IP rate limiter: prevent the same IP flooding the DB.
# Stores {source_ip: last_saved_timestamp}
_ip_last_saved: dict = {}
_RATE_LIMIT_SECONDS = 60  # Save at most once per source IP per 60 seconds


def save_threat(record):
    if threat_collection is None:
        return

    source_ip = record.get("source_ip")
    destination_ip = record.get("destination_ip")
    protocol = record.get("protocol")
    source_port = record.get("source_port")
    destination_port = record.get("destination_port")
    original_timestamp = record.get("original_timestamp")

    # Rate limit: skip if same source IP was saved within the rate-limit window.
    # This prevents simulated or real high-frequency single-IP floods.
    now = datetime.utcnow()
    last_saved = _ip_last_saved.get(source_ip)
    if last_saved and (now - last_saved).total_seconds() < _RATE_LIMIT_SECONDS:
        return
    _ip_last_saved[source_ip] = now

    document = {
        "timestamp": now,
        "original_timestamp": original_timestamp,
        "source_ip": source_ip,
        "destination_ip": destination_ip,
        "protocol": protocol,
        "source_port": source_port,
        "destination_port": destination_port,
        "attack_type": record.get("attack_type"),
        "prediction": record.get("prediction"),
        "confidence": record.get("confidence"),
        "risk_score": record.get("risk_score"),
        "severity": record.get("severity"),
        "action": record.get("action"),
        "decision": record.get("decision"),
        "response": record.get("response")
    }

    # Initial status is Open for attacks, Safe for normal traffic
    is_attack = record.get("prediction", "").lower() == "attack"
    document["status"] = "Open" if is_attack else "Safe"

    threat_collection.insert_one(document)

    # Automatically manage SOC Incident life cycle in the incidents collection
    if is_attack and incident_collection is not None:
        from src.services.incident_service import process_threat_for_incident
        process_threat_for_incident(document)
        
        # Sprint 18 Auto Response firewall integration
        from src.config_store import SETTINGS
        if SETTINGS.get("auto_response", False) and document.get("severity") == "Critical":
            from src.response.response_engine import block_ip_action
            block_ip_action(source_ip, "AI Engine", f"Automated block of Critical {document.get('attack_type')} attack.")

    # Broadcast threat notification to active websockets thread-safely
    broadcast_data = document.copy()
    broadcast_data.pop("_id", None)
    broadcast_threat(broadcast_data)