"""
NETRIQ V2
Response Engine - Whitelist Manager
"""

from datetime import datetime
from src.database.database import db

def add_to_whitelist(ip: str, approved_by: str, reason: str) -> dict:
    if db is None:
        return {"success": False, "message": "Database offline"}
    
    # Check if already whitelisted
    existing = db["whitelist_ips"].find_one({"ip": ip})
    if existing:
        return {"success": False, "message": f"IP {ip} is already whitelisted."}
        
    doc = {
        "ip": ip,
        "approved_by": approved_by,
        "approved_at": datetime.utcnow(),
        "reason": reason
    }
    db["whitelist_ips"].insert_one(doc)
    return {"success": True, "message": f"Successfully whitelisted IP {ip}."}

def remove_from_whitelist(ip: str) -> bool:
    if db is None:
        return False
    res = db["whitelist_ips"].delete_many({"ip": ip})
    return res.deleted_count > 0

def is_whitelisted(ip: str) -> bool:
    if db is None:
        return False
    doc = db["whitelist_ips"].find_one({"ip": ip})
    return doc is not None
