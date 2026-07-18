"""
NETRIQ V2
Action Service - Handles threat status updates, incident response audits, blocks, whitelists, and incident lifecycle
"""

from datetime import datetime
from bson import ObjectId
from bson.errors import InvalidId
from src.database.database import (
    threat_collection,
    blocked_ips_collection,
    whitelist_ips_collection,
    incident_collection,
    audit_collection,
    ai_feedback_collection
)
from src.config_store import QUARANTINED_IPS
from src.websocket.manager import broadcast_threat


def record_ai_feedback(doc: dict, analyst_action: str, analyst: str):
    """Derive and save AI feedback entry based on the analyst's action vs the AI's prediction."""
    if ai_feedback_collection is None or not doc:
        return

    ai_prediction = doc.get("prediction", "Unknown")
    # Determine feedback category
    if ai_prediction.lower() == "attack":
        feedback = "Correct" if analyst_action in ("Blocked", "Quarantined") else "False Positive"
    else:
        feedback = "False Negative" if analyst_action in ("Blocked", "Quarantined") else "Correct"

    ai_feedback_collection.insert_one({
        "threat_id": str(doc.get("_id", "")),
        "source_ip": doc.get("source_ip", ""),
        "ai_prediction": ai_prediction,
        "confidence": doc.get("confidence", 0),
        "analyst_action": analyst_action,
        "feedback": feedback,
        "analyst": analyst,
        "timestamp": datetime.utcnow()
    })


def _log_audit(username: str, action: str, target: str):
    """Log operator response actions to audit_logs collection."""
    if audit_collection is not None:
        audit_collection.insert_one({
            "user": username,
            "action": action,
            "target": target,
            "timestamp": datetime.utcnow()
        })


def _update_threat_status(threat_id: str, status: str, handled_by: str, reason: str = None) -> dict:
    try:
        obj_id = ObjectId(threat_id)
    except InvalidId:
        return {"success": False, "message": "Invalid threat log ID format."}

    if threat_collection is None:
        return {"success": False, "message": "Database connection is offline."}

    # Find the target threat log document
    doc = threat_collection.find_one({"_id": obj_id})
    if not doc:
        return {"success": False, "message": "Threat log record not found."}

    now = datetime.utcnow()
    update_data = {
        "status": status,
        "handled_by": handled_by,
        "handled_at": now
    }
    if reason:
        update_data["reason"] = reason

    # Manage quarantine lists dynamically based on response action
    source_ip = doc.get("source_ip")
    if source_ip:
        if status in ("Blocked", "Quarantined"):
            QUARANTINED_IPS.add(source_ip)
            # Add to blocked_ips collection
            if blocked_ips_collection is not None:
                blocked_ips_collection.update_one(
                    {"ip": source_ip},
                    {"$set": {
                        "ip": source_ip,
                        "blocked_by": handled_by,
                        "blocked_at": now,
                        "reason": reason or "AI Threat Intelligence",
                        "active": True
                    }},
                    upsert=True
                )
            # Remove from whitelist if whitelisted previously
            if whitelist_ips_collection is not None:
                whitelist_ips_collection.delete_one({"ip": source_ip})

            # Resolve associated open incidents
            if incident_collection is not None:
                incident_collection.update_many(
                    {"source_ip": source_ip, "status": "Open"},
                    {"$set": {
                        "status": "Resolved",
                        "resolved_at": now,
                        "assigned_to": handled_by
                    }}
                )

        elif status == "Verified Safe":
            QUARANTINED_IPS.discard(source_ip)
            # Add to whitelist_ips collection
            if whitelist_ips_collection is not None:
                whitelist_ips_collection.update_one(
                    {"ip": source_ip},
                    {"$set": {
                        "ip": source_ip,
                        "verified_by": handled_by,
                        "verified_at": now,
                        "reason": reason or "Verified Internal Resource"
                    }},
                    upsert=True
                )
            # Remove from block list
            if blocked_ips_collection is not None:
                blocked_ips_collection.delete_one({"ip": source_ip})

            # Resolve associated open incidents
            if incident_collection is not None:
                incident_collection.update_many(
                    {"source_ip": source_ip, "status": "Open"},
                    {"$set": {
                        "status": "Resolved",
                        "resolved_at": now,
                        "assigned_to": handled_by
                    }}
                )

        elif status == "Under Investigation":
            # Update incident assignment status to active investigation
            if incident_collection is not None:
                incident_collection.update_many(
                    {"source_ip": source_ip, "status": "Open"},
                    {"$set": {
                        "status": "Investigating",
                        "assigned_to": handled_by
                    }}
                )

    threat_collection.update_one({"_id": obj_id}, {"$set": update_data})

    # Log action to associated incident timeline
    incident_id = doc.get("incident_id")
    if incident_id:
        from src.services.incident_service import add_timeline_event
        action_name = "Blocked IP" if status == "Blocked" else f"Action: {status}"
        add_timeline_event(
            incident_id,
            action_name,
            f"Operator {handled_by} performed action: {status} on IP {source_ip or 'unknown'} (Reason: {reason or 'AI Threat Intelligence'})."
        )

    # Log audit event
    _log_audit(handled_by, f"Marked threat as {status}", source_ip or f"Log {threat_id}")

    # Record AI feedback from analyst decision
    record_ai_feedback(doc, status, handled_by)

    # Broadcast event to force all dashboards to refresh in real-time
    broadcast_threat({
        "type": "action_update",
        "threat_id": threat_id,
        "status": status,
        "source_ip": source_ip,
        "reason": reason
    })

    return {"success": True, "message": f"Threat status updated to {status} successfully."}


def block_threat(threat_id: str, handled_by: str, reason: str = None) -> dict:
    """Mark a threat status as Blocked and add IP to quarantine."""
    return _update_threat_status(threat_id, "Blocked", handled_by, reason)


def quarantine_threat(threat_id: str, handled_by: str, reason: str = None) -> dict:
    """Mark a threat status as Quarantined and add IP to quarantine."""
    return _update_threat_status(threat_id, "Quarantined", handled_by, reason)


def whitelist_threat(threat_id: str, handled_by: str, reason: str = None) -> dict:
    """Mark a threat status as Verified Safe and release IP from quarantine."""
    return _update_threat_status(threat_id, "Verified Safe", handled_by, reason)


def investigate_threat(threat_id: str, handled_by: str, reason: str = None) -> dict:
    """Mark a threat status as Under Investigation."""
    return _update_threat_status(threat_id, "Under Investigation", handled_by, reason)


def delete_threat(threat_id: str) -> dict:
    """Remove a threat log document entirely from MongoDB."""
    try:
        obj_id = ObjectId(threat_id)
    except InvalidId:
        return {"success": False, "message": "Invalid threat log ID format."}

    if threat_collection is None:
        return {"success": False, "message": "Database connection is offline."}

    doc = threat_collection.find_one({"_id": obj_id})
    if not doc:
        return {"success": False, "message": "Threat log record not found."}

    source_ip = doc.get("source_ip")
    if source_ip:
        QUARANTINED_IPS.discard(source_ip)
        if blocked_ips_collection is not None:
            blocked_ips_collection.delete_one({"ip": source_ip})
        if whitelist_ips_collection is not None:
            whitelist_ips_collection.delete_one({"ip": source_ip})

    threat_collection.delete_one({"_id": obj_id})

    # Log audit event
    _log_audit("Admin", "Deleted Threat Record", source_ip or f"Log {threat_id}")

    # Broadcast deletion event to refresh the UI tables
    broadcast_threat({
        "type": "action_update",
        "threat_id": threat_id,
        "status": "Deleted"
    })

    return {"success": True, "message": "Threat record deleted successfully."}
