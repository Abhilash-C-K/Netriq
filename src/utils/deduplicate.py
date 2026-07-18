"""
NETRIQ V2
MongoDB Threat Log Deduplication Utility
"""

import sys
sys.path.insert(0, ".")

from src.database.database import threat_collection


from src.utils.logger import get_logger

logger = get_logger("src.utils.deduplicate")


def deduplicate():
    if threat_collection is None:
        logger.error("MongoDB connection is offline.")
        return

    logger.info("Scanning for duplicate threat logs...")
    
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
    logger.info(f"Found {len(duplicates)} unique groups containing duplicate records.")

    ids_to_delete = []
    for group in duplicates:
        doc_ids = group["docs"]
        # Keep the first logged document (index 0) and delete all subsequent duplicates
        ids_to_delete.extend(doc_ids[1:])

    if ids_to_delete:
        logger.info(f"Deleting {len(ids_to_delete)} duplicate documents from MongoDB...")
        res = threat_collection.delete_many({"_id": {"$in": ids_to_delete}})
        logger.info(f"Successfully deleted {res.deleted_count} duplicate records!")
    else:
        logger.info("No duplicate documents found. Database is clean!")


if __name__ == "__main__":
    deduplicate()
