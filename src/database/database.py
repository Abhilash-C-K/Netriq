"""
NETRIQ V2
MongoDB Connection
"""

from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
from datetime import datetime

from src.config import MONGO_URI, MONGO_DB_NAME


from src.utils.logger import get_logger

logger = get_logger("src.database")

def seed_ip_reputation(database):
    """Pre-seed known malicious IPs into the ip_reputation collection."""
    if database is None:
        return
    reputation_col = database["ip_reputation"]
    if reputation_col.count_documents({}) == 0:
        seeds = [
            {"ip": "185.220.101.5",  "reputation": "Malicious", "source": "Tor Exit Node List",           "last_updated": datetime.utcnow()},
            {"ip": "165.135.22.187", "reputation": "Malicious", "source": "HTTP Flood Threat Intel Feed", "last_updated": datetime.utcnow()},
            {"ip": "198.51.100.42",  "reputation": "Malicious", "source": "SSH Brute Force Blacklist",    "last_updated": datetime.utcnow()},
        ]
        reputation_col.insert_many(seeds)
        logger.info("Pre-seeded 3 Threat Intelligence IP Reputations.")


if not MONGO_URI:
    raise EnvironmentError("MONGO_URI is not configured.")

try:
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    client.admin.command("ping")
    logger.info("MongoDB Connected Successfully!")

except (ConnectionFailure, ServerSelectionTimeoutError) as e:
    logger.error(f"MongoDB Connection Failed: {e}")
    client = None


if client is not None:
    db = client[MONGO_DB_NAME]
    threat_collection = db["threat_logs"]
    user_collection = db["users"]
    blocked_ips_collection = db["blocked_ips"]
    whitelist_ips_collection = db["whitelist_ips"]
    quarantined_ips_collection = db["quarantined_ips"]
    response_logs_collection = db["response_logs"]
    incident_collection = db["incidents"]
    audit_collection = db["audit_logs"]
    ai_feedback_collection = db["ai_feedback"]
    report_collection = db["reports"]
    system_collection = db["system_logs"]
    settings_collection = db["settings"]
    ip_reputation_collection = db["ip_reputation"]

    # Seed default user accounts if not present
    from src.auth.auth import seed_users
    seed_users(db)

    # Seed threat intelligence reputation feeds
    seed_ip_reputation(db)

    # Create Database Indexes for High-Performance Queries
    try:
        # threat_logs indexes
        threat_collection.create_index([("source_ip", 1)])
        threat_collection.create_index([("timestamp", -1)])
        threat_collection.create_index([("prediction", 1)])
        threat_collection.create_index([("severity", 1)])
        threat_collection.create_index([("incident_id", 1)])
        
        # incidents indexes
        incident_collection.create_index([("incident_id", 1)], unique=True)
        incident_collection.create_index([("created_at", -1)])
        incident_collection.create_index([("status", 1)])
        incident_collection.create_index([("severity", 1)])
        
        # response-related indexes
        blocked_ips_collection.create_index([("ip", 1)])
        whitelist_ips_collection.create_index([("ip", 1)])
        
        logger.info("MongoDB indexes initialized successfully!")
    except Exception as e:
        logger.warning(f"Database indexing initialization failed: {e}")

else:
    db = None
    threat_collection = None
    user_collection = None
    blocked_ips_collection = None
    whitelist_ips_collection = None
    quarantined_ips_collection = None
    response_logs_collection = None
    ip_reputation_collection = None
    incident_collection = None
    audit_collection = None
    ai_feedback_collection = None
    report_collection = None
    system_collection = None
    settings_collection = None