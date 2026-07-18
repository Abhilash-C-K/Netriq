"""
NETRIQ V2
Threat History Service
"""

from datetime import datetime
from src.database.database import threat_collection


def _serialize_doc(doc: dict) -> dict:
    """
    Convert all non-JSON-serializable fields in a MongoDB document to safe types.
    - datetime → ISO 8601 string
    - ObjectId → str
    """
    from bson import ObjectId
    result = {}
    for key, value in doc.items():
        if isinstance(value, datetime):
            result[key] = value.isoformat() + "Z"
        elif isinstance(value, ObjectId):
            result[key] = str(value)
        elif isinstance(value, list):
            result[key] = [
                _serialize_doc(item) if isinstance(item, dict) else item
                for item in value
            ]
        elif isinstance(value, dict):
            result[key] = _serialize_doc(value)
        else:
            result[key] = value
    return result


def get_threat_history(limit=100):

    if threat_collection is None:
        return []

    threats = list(
        threat_collection
        .find({})
        .sort("timestamp", -1)
        .limit(limit)
    )

    # Serialize all fields (ObjectId, datetime) for JSON compatibility
    return [_serialize_doc(t) for t in threats]