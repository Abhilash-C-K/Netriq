"""
NETRIQ V2
Dashboard Service backed by MongoDB
"""

import pandas as pd
from src.database.database import threat_collection
from src.config_store import QUARANTINED_IPS


def get_dashboard_stats(file_name=None):
    """
    Returns dashboard statistics computed dynamically from the MongoDB threat collection.
    Bypasses repeating prediction runs on log CSV to avoid infinite socket flooding loops.
    """
    if threat_collection is None:
        return {
            "total_logs": 0,
            "attacks": 0,
            "normal": 0,
            "critical": 0,
            "system_status": "Database Offline",
            "recommendation": "Database connection is offline.",
            "quarantine_count": 0
        }

    total_logs = threat_collection.count_documents({})
    attacks = threat_collection.count_documents({"prediction": "Attack"})
    normal = threat_collection.count_documents({"prediction": {"$ne": "Attack"}})
    critical = threat_collection.count_documents({"severity": "Critical"})

    # Aggregate top attack types for recommendations
    pipeline = [
        {"$match": {"prediction": "Attack"}},
        {"$group": {"_id": "$attack_type", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 1}
    ]
    top_attacks = list(threat_collection.aggregate(pipeline))
    top_atk = top_attacks[0]["_id"] if top_attacks and top_attacks[0]["_id"] else None

    # Aggregate top active attacker source IPs excluding already quarantined ones
    ip_pipeline = [
        {"$match": {"prediction": "Attack", "source_ip": {"$nin": list(QUARANTINED_IPS)}}},
        {"$group": {"_id": "$source_ip", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 1}
    ]
    top_ips = list(threat_collection.aggregate(ip_pipeline))
    top_ip = top_ips[0]["_id"] if top_ips and top_ips[0]["_id"] else None

    recommendation = "All systems operational. No immediate action required."
    if top_atk and top_ip:
        recommendation = f"AI Recommendation: Multiple {top_atk} attacks detected. Recommend blocking {top_ip}."
    elif QUARANTINED_IPS:
        recommendation = "AI Recommendation: Active threats successfully contained in quarantine."

    return {
        "total_logs": total_logs,
        "attacks": attacks,
        "normal": normal,
        "critical": critical,
        "system_status": "Monitoring Active",
        "recommendation": recommendation,
        "quarantine_count": len(QUARANTINED_IPS)
    }


def get_traffic_series(file_name):
    """
    Reads the raw CSV and returns per-row traffic metrics for the
    Network Traffic chart. Uses real columns from the log file.
    """
    df = pd.read_csv(file_name)

    rows = []
    for _, row in df.iterrows():
        import math
        raw_type = row.get("Attack_Type", "")
        # pandas reads missing values as float NaN — convert safely
        if isinstance(raw_type, float) and math.isnan(raw_type):
            raw_type = ""
        raw_type = str(raw_type).strip()
        is_threat = raw_type.lower() not in ("none", "normal", "", "nan")
        rows.append({
            "timestamp":       str(row.get("Timestamp", "")),
            "bytes_per_sec":   float(row.get("Bytes_per_sec",   0) or 0),
            "packets_per_sec": float(row.get("Packets_per_sec", 0) or 0),
            "packet_size":     float(row.get("Packet_Size",     0) or 0),
            "attack_type":     raw_type,
            "is_threat":       is_threat,
        })

    return {"series": rows}
