"""
NETRIQ V2
MongoDB Threat Log Deduplication Utility
"""

import sys
sys.path.insert(0, ".")

from src.database.database import threat_collection


def deduplicate():
    if threat_collection is None:
        print("[ERROR] MongoDB connection is offline.")
        return

    print("[DEDUPLICATE] Scanning for duplicate threat logs...")
    
    # Aggregation pipeline to group documents by key threat fields
    pipeline = [
        {
            "$group": {
                "_id": {
                    "source_ip": "$source_ip",
                    "destination_ip": "$destination_ip",
                    "protocol": "$protocol",
                    "source_port": "$source_port",
                    "destination_port": "$destination_port",
                    "attack_type": "$attack_type",
                    "prediction": "$prediction",
                    "confidence": "$confidence",
                    "severity": "$severity",
                    "action": "$action"
                },
                "docs": {"$push": "$_id"},
                "count": {"$sum": 1}
            }
        },
        {
            "$match": {
                "count": {"$gt": 1}
            }
        }
    ]

    duplicates = list(threat_collection.aggregate(pipeline))
    print(f"[DEDUPLICATE] Found {len(duplicates)} unique groups containing duplicate records.")

    ids_to_delete = []
    for group in duplicates:
        doc_ids = group["docs"]
        # Keep the first logged document (index 0) and delete all subsequent duplicates
        ids_to_delete.extend(doc_ids[1:])

    if ids_to_delete:
        print(f"[DEDUPLICATE] Deleting {len(ids_to_delete)} duplicate documents from MongoDB...")
        res = threat_collection.delete_many({"_id": {"$in": ids_to_delete}})
        print(f"[DEDUPLICATE] Successfully deleted {res.deleted_count} duplicate records!")
    else:
        print("[DEDUPLICATE] No duplicate documents found. Database is clean!")


if __name__ == "__main__":
    deduplicate()
