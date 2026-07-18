"""
NETRIQ V2
MongoDB Collections Manager
"""

from src.database.database import db

threat_collection = db["threat_logs"] if db is not None else None
incident_collection = db["incidents"] if db is not None else None
blocked_ips_collection = db["blocked_ips"] if db is not None else None
whitelist_ips_collection = db["whitelist_ips"] if db is not None else None
quarantined_ips_collection = db["quarantined_ips"] if db is not None else None
response_logs_collection = db["response_logs"] if db is not None else None
ip_reputation_collection = db["ip_reputation"] if db is not None else None
