"""
NETRIQ V2
Response Engine - Orchestrator
"""

from datetime import datetime
from src.database.database import db
from src.config_store import SETTINGS
from src.response.firewall import add_firewall_rule, remove_firewall_rule
from src.response.whitelist import is_whitelisted, add_to_whitelist, remove_from_whitelist
from src.response.quarantine import add_to_quarantine, remove_from_quarantine
from src.websocket.manager import broadcast_threat

def log_response_action(action: str, ip: str, performed_by: str, details: str = ""):
    """
    Log an entry in the response_logs collection for audit trailing.
    """
    if db is None:
        return
    db["response_logs"].insert_one({
        "action": action,
        "ip": ip,
        "performed_by": performed_by,
        "time": datetime.utcnow(),
        "details": details
    })

def block_ip_action(ip: str, blocked_by: str, reason: str) -> dict:
    """
    Blocks an IP. Checks whitelist immunity, registers block in DB, logs audit trail,
    adds timeline event to associated incidents, and issues live firewall rule if Live mode.
    """
    if db is None:
        return {"success": False, "message": "Database offline"}

    if is_whitelisted(ip):
        return {"success": False, "message": f"IP {ip} is whitelisted and cannot be blocked."}

    mode = SETTINGS.get("response_mode", "Simulation")

    # Check if already blocked in blocked_ips
    existing = db["blocked_ips"].find_one({"ip": ip, "status": "Active"})
    if existing:
        return {"success": False, "message": f"IP {ip} is already blocked."}

    # Execute Firewall block rule
    fw_success = add_firewall_rule(ip, mode)

    # Insert into blocked_ips collection
    doc = {
        "ip": ip,
        "blocked_by": blocked_by,
        "blocked_at": datetime.utcnow(),
        "reason": reason,
        "status": "Active",
        "mode": mode
    }
    db["blocked_ips"].insert_one(doc)

    # Log response history log
    log_response_action("Block", ip, blocked_by, f"Blocked IP via Windows Firewall in {mode} mode. Reason: {reason}.")

    # Update active threat logs to "Blocked"
    from src.database.database import threat_collection
    threat_collection.update_many({"source_ip": ip, "status": {"$ne": "Blocked"}}, {"$set": {"status": "Blocked"}})

    # Log timeline event to related incidents
    from src.database.database import incident_collection
    from src.services.incident_service import add_timeline_event
    incidents = list(incident_collection.find({"source_ip": ip, "status": {"$in": ["Open", "Assigned", "In Progress"]}}))
    for inc in incidents:
        add_timeline_event(
            inc["incident_id"],
            "Blocked IP",
            f"IP address {ip} blocked by {blocked_by} (Reason: {reason}) under {mode} mode."
        )

    # Broadcast socket action update
    broadcast_threat({
        "type": "action_update",
        "source_ip": ip,
        "status": "Blocked"
    })

    return {"success": True, "message": f"IP {ip} blocked successfully ({mode} mode).", "fw_success": fw_success}

def unblock_ip_action(ip: str, performed_by: str) -> dict:
    """
    Unblocks an IP. Removes firewall rules, clears blocked status from DB, logs audit trail,
    and updates threat logs status.
    """
    if db is None:
        return {"success": False, "message": "Database offline"}

    mode = SETTINGS.get("response_mode", "Simulation")

    res = db["blocked_ips"].delete_many({"ip": ip})
    if res.deleted_count == 0:
         # Check if blocked in quarantine instead, or just delete rule anyway
         pass

    # Remove Windows Firewall rule
    fw_success = remove_firewall_rule(ip, mode)

    # Log audit
    log_response_action("Unblock", ip, performed_by, f"Unblocked IP. Firewall rule deleted in {mode} mode.")

    # Reset threat log statuses back to Open
    from src.database.database import threat_collection
    threat_collection.update_many({"source_ip": ip, "status": "Blocked"}, {"$set": {"status": "Open"}})

    # Log timeline event to related incidents
    from src.database.database import incident_collection
    from src.services.incident_service import add_timeline_event
    incidents = list(incident_collection.find({"source_ip": ip}))
    for inc in incidents:
        add_timeline_event(
            inc["incident_id"],
            "Unblocked IP",
            f"IP address {ip} unblocked by {performed_by} ({mode} mode)."
        )

    # Broadcast socket action update
    broadcast_threat({
        "type": "action_update",
        "source_ip": ip,
        "status": "Open"
    })

    return {"success": True, "message": f"IP {ip} unblocked successfully.", "fw_success": fw_success}

def quarantine_ip_action(ip: str, quarantined_by: str, reason: str) -> dict:
    """
    Quarantines an IP. Performs firewall blocks, saves to quarantined_ips, updates threat statuses.
    """
    if db is None:
        return {"success": False, "message": "Database offline"}

    if is_whitelisted(ip):
        return {"success": False, "message": f"IP {ip} is whitelisted and cannot be quarantined."}

    mode = SETTINGS.get("response_mode", "Simulation")

    # Add to quarantine manager
    res = add_to_quarantine(ip, quarantined_by, reason)
    if not res["success"]:
        return res

    # Execute Firewall block rule as part of quarantine isolation
    fw_success = add_firewall_rule(ip, mode)

    # Log audit
    log_response_action("Quarantine", ip, quarantined_by, f"Quarantined and isolated IP via Windows Firewall in {mode} mode. Reason: {reason}.")

    # Update active threat logs to "Quarantined"
    from src.database.database import threat_collection
    threat_collection.update_many({"source_ip": ip, "status": {"$ne": "Quarantined"}}, {"$set": {"status": "Quarantined"}})

    # Log timeline event to related incidents
    from src.database.database import incident_collection
    from src.services.incident_service import add_timeline_event
    incidents = list(incident_collection.find({"source_ip": ip, "status": {"$in": ["Open", "Assigned", "In Progress"]}}))
    for inc in incidents:
        add_timeline_event(
            inc["incident_id"],
            "Isolated Host",
            f"IP address {ip} quarantined and isolated by {quarantined_by} (Reason: {reason}) under {mode} mode."
        )

    # Broadcast socket action update
    broadcast_threat({
        "type": "action_update",
        "source_ip": ip,
        "status": "Quarantined"
    })

    return {"success": True, "message": f"IP {ip} quarantined successfully ({mode} mode).", "fw_success": fw_success}

def whitelist_ip_action(ip: str, approved_by: str, reason: str) -> dict:
    """
    Whitelists an IP. Removes any active block or quarantine rules.
    """
    if db is None:
        return {"success": False, "message": "Database offline"}

    res = add_to_whitelist(ip, approved_by, reason)
    if not res["success"]:
        return res

    # Log audit
    log_response_action("Whitelist", ip, approved_by, f"Whitelisted IP address. Reason: {reason}.")

    # Auto safety check: if IP is currently blocked or quarantined, unblock it!
    db["blocked_ips"].delete_many({"ip": ip})
    remove_from_quarantine(ip)
    remove_firewall_rule(ip, SETTINGS.get("response_mode", "Simulation"))

    # Update active threat logs back to "Open" (or whitelist note)
    from src.database.database import threat_collection
    threat_collection.update_many({"source_ip": ip, "status": {"$in": ["Blocked", "Quarantined"]}}, {"$set": {"status": "Open"}})

    # Log timeline event to related incidents
    from src.database.database import incident_collection
    from src.services.incident_service import add_timeline_event
    incidents = list(incident_collection.find({"source_ip": ip}))
    for inc in incidents:
        add_timeline_event(
            inc["incident_id"],
            "Whitelisted Host",
            f"IP address {ip} added to whitelist by {approved_by} (Reason: {reason}). Active blocks removed."
        )

    # Broadcast socket action update
    broadcast_threat({
        "type": "action_update",
        "source_ip": ip,
        "status": "Open"
    })

    return {"success": True, "message": f"IP {ip} whitelisted successfully."}

def unwhitelist_ip_action(ip: str, performed_by: str) -> dict:
    if db is None:
        return {"success": False, "message": "Database offline"}

    success = remove_from_whitelist(ip)
    if not success:
        return {"success": False, "message": f"IP {ip} is not currently whitelisted."}

    # Log audit
    log_response_action("Remove Whitelist", ip, performed_by, f"Removed IP address from whitelist.")

    return {"success": True, "message": f"IP {ip} removed from whitelist successfully."}
