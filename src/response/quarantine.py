"""
NETRIQ V2
Response Engine - Quarantine Manager
"""

from datetime import datetime
from src.database.database import db
from src.config_store import QUARANTINED_IPS

def add_to_quarantine(ip: str, quarantined_by: str, reason: str) -> dict:
    if db is None:
        return {"success": False, "message": "Database offline"}
        
    QUARANTINED_IPS.add(ip)
    
    existing = db["quarantined_ips"].find_one({"ip": ip})
    if existing:
        return {"success": False, "message": f"IP {ip} is already quarantined."}
        
    doc = {
        "ip": ip,
        "quarantined_by": quarantined_by,
        "quarantined_at": datetime.utcnow(),
        "reason": reason
    }
    db["quarantined_ips"].insert_one(doc)
    return {"success": True, "message": f"Successfully quarantined IP {ip}."}

def remove_from_quarantine(ip: str) -> bool:
    if db is None:
        return False
    if ip in QUARANTINED_IPS:
        QUARANTINED_IPS.remove(ip)
    res = db["quarantined_ips"].delete_many({"ip": ip})
    return res.deleted_count > 0
