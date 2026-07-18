"""
NETRIQ V2
Threat Intelligence - Reputation Service
"""

from src.database.database import db

def check_ip_reputation(ip: str) -> dict:
    """
    Query the threat intelligence ip_reputation collection for the source IP.
    """
    if db is None:
        return None
    try:
        doc = db["ip_reputation"].find_one({"ip": ip})
        return doc
    except Exception as e:
        print(f"[WARNING] IP reputation query failed: {e}")
        return None
