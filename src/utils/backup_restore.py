"""
NETRIQ V2 - Backup and Recovery Utility
========================================
Exports and imports MongoDB collections to/from JSON documents
for simple backups, recovery, and replication.

Usage:
  python src/utils/backup_restore.py --action backup [--output backups/]
  python src/utils/backup_restore.py --action restore [--input backups/]
"""

import sys
import os
import json
import argparse
from datetime import datetime
import pymongo
from bson import ObjectId

# Configure paths
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from src.config import MONGO_URI, MONGO_DB_NAME
from src.utils.logger import get_logger

logger = get_logger("src.utils.backup_restore")

COLLECTIONS = [
    "users",
    "threat_logs",
    "incidents",
    "blocked_ips",
    "quarantined_ips",
    "whitelist_ips",
    "response_logs",
    "audit_logs",
    "ai_feedback"
]

class BSONEncoder(json.JSONEncoder):
    """Custom JSON encoder to handle MongoDB ObjectID and datetime values."""
    def default(self, obj):
        if isinstance(obj, datetime):
            return {"$date": obj.isoformat()}
        if isinstance(obj, ObjectId):
            return {"$oid": str(obj)}
        return super().default(obj)

def bson_decoder(dct):
    """Custom JSON decoder hook to parse datetime and ObjectID back from backup files."""
    if "$date" in dct:
        return datetime.fromisoformat(dct["$date"])
    if "$oid" in dct:
        return ObjectId(dct["$oid"])
    return dct

def backup(db, out_dir):
    """Backup collections to JSON files in the specified directory."""
    os.makedirs(out_dir, exist_ok=True)
    logger.info(f"Starting database backup to directory: {out_dir}")
    
    for col_name in COLLECTIONS:
        try:
            col = db[col_name]
            docs = list(col.find())
            
            file_path = os.path.join(out_dir, f"{col_name}.json")
            with open(file_path, "w", encoding="utf-8") as f:
                json.dump(docs, f, cls=BSONEncoder, indent=2)
                
            logger.info(f"  [BACKUP SUCCESS] Collection '{col_name}' -> {len(docs)} documents saved.")
        except Exception as e:
            logger.error(f"  [BACKUP FAILED] Collection '{col_name}': {e}")

def restore(db, in_dir):
    """Restore database collections from JSON files in the specified directory."""
    logger.info(f"Starting database restore from directory: {in_dir}")
    
    for col_name in COLLECTIONS:
        file_path = os.path.join(in_dir, f"{col_name}.json")
        if not os.path.exists(file_path):
            logger.warning(f"  [SKIP] Backup file not found for collection '{col_name}': {file_path}")
            continue
            
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                docs = json.load(f, object_hook=bson_decoder)
                
            if docs:
                col = db[col_name]
                # Clear existing first to prevent duplication
                col.delete_many({})
                col.insert_many(docs)
                logger.info(f"  [RESTORE SUCCESS] Collection '{col_name}' <- {len(docs)} documents imported.")
            else:
                logger.info(f"  [RESTORE SKIP] Collection '{col_name}' backup file is empty.")
        except Exception as e:
            logger.error(f"  [RESTORE FAILED] Collection '{col_name}': {e}")

def main():
    parser = argparse.ArgumentParser(description="NetrIQ Database Backup & Recovery Utility")
    parser.add_argument(
        "--action",
        choices=["backup", "restore"],
        required=True,
        help="Action to perform: backup database or restore database."
    )
    parser.add_argument(
        "--path",
        default="backups",
        help="Directory path to save backup files or load restore files."
    )
    args = parser.parse_args()

    client = pymongo.MongoClient(MONGO_URI)
    db = client[MONGO_DB_NAME]

    if args.action == "backup":
        backup(db, args.path)
    elif args.action == "restore":
        restore(db, args.path)

if __name__ == "__main__":
    main()
