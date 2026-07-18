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
        from src.utils.logger import get_logger
        logger = get_logger("src.services.reputation_service")
        logger.warning(f"IP reputation query failed: {e}")
        return None
