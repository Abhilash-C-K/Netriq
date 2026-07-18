"""
NETRIQ V2
Threat Service - Saves predictions in MongoDB threat_logs and automatically groups them into incidents
"""

from datetime import datetime
from src.database.database import threat_collection, incident_collection
from src.websocket.manager import broadcast_threat


def save_threat(record):
    if threat_collection is None:
        return

    source_ip = record.get("source_ip")
    destination_ip = record.get("destination_ip")
    protocol = record.get("protocol")
    source_port = record.get("source_port")
    destination_port = record.get("destination_port")
    original_timestamp = record.get("original_timestamp")

    if original_timestamp:
        existing = threat_collection.find_one({
            "source_ip": source_ip,
            "destination_ip": destination_ip,
            "protocol": protocol,
            "source_port": source_port,
            "destination_port": destination_port,
            "original_timestamp": original_timestamp
        })
        if existing:
            # Duplicate record already exists, skip insertion
            return

    document = {
        "timestamp": datetime.utcnow(),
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