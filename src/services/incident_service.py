"""
NETRIQ V2
Incident Management Service
"""

import datetime
from datetime import timedelta
from bson import ObjectId
from src.database.collections import incident_collection, threat_collection


def _serialize_doc(doc: dict) -> dict:
    """
    Recursively convert non-JSON-serializable MongoDB fields to safe Python types.
    Handles: datetime → ISO string, ObjectId → str, nested dicts/lists.
    """
    result = {}
    for key, value in doc.items():
        if isinstance(value, datetime.datetime):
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

def generate_incident_id():
    """
    Generate sequential incident ID (INC-YYYY-XXXX).
    """
    if incident_collection is None:
        return "INC-2026-0001"
    year = datetime.datetime.utcnow().year
    prefix = f"INC-{year}-"
    
    last_incident = incident_collection.find_one(
        {"incident_id": {"$regex": f"^{prefix}"}},
        sort=[("incident_id", -1)]
    )
    
    if last_incident:
        try:
            last_id_str = last_incident["incident_id"]
            seq = int(last_id_str.split("-")[-1])
            new_seq = seq + 1
        except Exception:
            new_seq = 1
    else:
        new_seq = 1
        
    return f"{prefix}{new_seq:04d}"

def create_incident(data):
    """
    Manually create an incident.
    """
    if incident_collection is None:
        return None
        
    incident_id = generate_incident_id()
    risk_score = data.get("risk_score", 50.0)
    
    new_incident = {
        "incident_id": incident_id,
        "title": data.get("title", "Unnamed Incident"),
        "attack_type": data.get("attack_type", "Unknown"),
        "severity": data.get("severity", "Medium"),
        "status": data.get("status", "Open"),
        "priority": data.get("priority", "Medium"),
        "source_ip": data.get("source_ip", "0.0.0.0"),
        "target_ip": data.get("target_ip", "0.0.0.0"),
        "created_at": datetime.datetime.utcnow(),
        "updated_at": datetime.datetime.utcnow(),
        "assigned_to": data.get("assigned_to"),
        "resolved_at": None,
        "resolution_reason": None,
        "comments": [],
        "timeline": [
            {
                "timestamp": datetime.datetime.utcnow(),
                "title": "AI detected attack",
                "description": f"AI Engine detected {data.get('attack_type', 'Unknown')} threat."
            },
            {
                "timestamp": datetime.datetime.utcnow(),
                "title": "Incident created",
                "description": f"Incident {incident_id} automatically generated."
            }
        ],
        "threat_count": data.get("threat_count", 0),
        "risk_score": risk_score
    }
    
    incident_collection.insert_one(new_incident)

    # Broadcast creation
    from src.websocket.manager import broadcast_incident_update
    broadcast_incident_update(incident_id, "incident_created")

    # Return serialized document (insert_one adds a raw ObjectId _id — must serialize)
    return get_incident_by_id(incident_id)

def add_timeline_event(incident_id, title, description=""):
    """
    Add a timeline event to an incident.
    """
    if incident_collection is None:
        return
    event = {
        "timestamp": datetime.datetime.utcnow(),
        "title": title,
        "description": description
    }
    incident_collection.update_one(
        {"incident_id": incident_id},
        {
            "$push": {"timeline": event},
            "$set": {"updated_at": datetime.datetime.utcnow()}
        }
    )
    
    # Broadcast update
    from src.websocket.manager import broadcast_incident_update
    broadcast_incident_update(incident_id, "incident_updated")

def get_incidents(filters=None):
    """
    Retrieve all incidents from the database.
    """
    if incident_collection is None:
        return []
    query = {}
    if filters:
        if "status" in filters and filters["status"]:
            query["status"] = filters["status"]
        if "severity" in filters and filters["severity"]:
            query["severity"] = filters["severity"]
        if "assigned_to" in filters and filters["assigned_to"]:
            query["assigned_to"] = filters["assigned_to"]
            
    # Return as list, fully serializing all datetime/ObjectId fields
    incidents = list(incident_collection.find(query).sort("created_at", -1))
    return [_serialize_doc(inc) for inc in incidents]

def get_incident_by_id(incident_id):
    """
    Get a single incident by INC ID.
    """
    if incident_collection is None:
        return None
    inc = incident_collection.find_one({"incident_id": incident_id})
    if inc:
        # Fetch related threat logs
        if threat_collection is not None:
            threats = list(threat_collection.find({"incident_id": incident_id}))
            inc["threats"] = [_serialize_doc(t) for t in threats]
        else:
            inc["threats"] = []
        inc = _serialize_doc(inc)
    return inc

def update_incident(incident_id, update_data):
    """
    Update incident fields (e.g. status, priority, severity, assigned_to).
    Logs timeline events automatically for assignments and status transitions.
    """
    if incident_collection is None:
        return None
        
    existing = incident_collection.find_one({"incident_id": incident_id})
    if not existing:
        return None
        
    update_fields = {}
    timeline_events = []
    
    # Assignee updates
    if "assigned_to" in update_data:
        new_assignee = update_data["assigned_to"]
        if existing.get("assigned_to") != new_assignee:
            update_fields["assigned_to"] = new_assignee
            # Transition status to Assigned if it was Open and we have an assignee
            if existing.get("status") == "Open" and new_assignee:
                update_fields["status"] = "Assigned"
                timeline_events.append({
                    "title": "Status updated: Assigned",
                    "description": f"Incident status transitioned to Assigned because assignee was set to {new_assignee}."
                })
            
            timeline_events.append({
                "title": f"Assigned to {new_assignee}" if new_assignee else "Incident Unassigned",
                "description": f"Incident assigned to operator {new_assignee}." if new_assignee else "Incident was unassigned."
            })
            
    # Status updates
    if "status" in update_data:
        new_status = update_data["status"]
        # If status changed and we didn't already transition it from the assignee logic
        if existing.get("status") != new_status and "status" not in update_fields:
            update_fields["status"] = new_status
            timeline_events.append({
                "title": f"Status updated: {new_status}",
                "description": f"Incident status transitioned to {new_status}."
            })
            
    if "title" in update_data:
        update_fields["title"] = update_data["title"]
    if "priority" in update_data:
        update_fields["priority"] = update_data["priority"]
    if "severity" in update_data:
        update_fields["severity"] = update_data["severity"]
        
    if "resolution_reason" in update_data:
        update_fields["resolution_reason"] = update_data["resolution_reason"]
        
    now = datetime.datetime.utcnow()
    if "status" in update_fields and update_fields["status"] in ["Resolved", "Closed"]:
        update_fields["resolved_at"] = now
        reason = update_data.get("resolution_reason") or "No resolution reason provided."
        timeline_events.append({
            "title": f"Incident Resolved / {update_fields['status']}",
            "description": f"Incident closed with resolution: {reason}"
        })
        
    update_fields["updated_at"] = now
    
    # Update in MongoDB
    incident_collection.update_one(
        {"incident_id": incident_id},
        {"$set": update_fields}
    )
    
    # Push timeline events
    if timeline_events:
        for ev in timeline_events:
            ev["timestamp"] = now
        incident_collection.update_one(
            {"incident_id": incident_id},
            {"$push": {"timeline": {"$each": timeline_events}}}
        )
        
    # Broadcast live update
    from src.websocket.manager import broadcast_incident_update
    broadcast_incident_update(incident_id, "incident_updated")

    return get_incident_by_id(incident_id)

def delete_incident(incident_id):
    """
    Delete an incident.
    """
    if incident_collection is None:
        return False
    # Unlink any related threats
    if threat_collection is not None:
        threat_collection.update_many(
            {"incident_id": incident_id},
            {"$unset": {"incident_id": ""}}
        )
    result = incident_collection.delete_one({"incident_id": incident_id})
    return result.deleted_count > 0

def add_comment(incident_id, user, text):
    """
    Add a comment to an incident. Logs comment creation on timeline.
    """
    if incident_collection is None:
        return None
        
    comment = {
        "user": user,
        "text": text,
        "timestamp": datetime.datetime.utcnow()
    }
    
    result = incident_collection.update_one(
        {"incident_id": incident_id},
        {
            "$push": {
                "comments": comment,
                "timeline": {
                    "timestamp": datetime.datetime.utcnow(),
                    "title": f"Comment from {user}",
                    "description": text
                }
            },
            "$set": {"updated_at": datetime.datetime.utcnow()}
        }
    )
    
    # Broadcast update
    from src.websocket.manager import broadcast_incident_update
    broadcast_incident_update(incident_id, "incident_updated")

    if result.matched_count > 0:
        return get_incident_by_id(incident_id)
    return None

def process_threat_for_incident(threat_doc):
    """
    Correlation rule engine: Group threat logs into incidents.
    """
    if threat_collection is None or incident_collection is None:
        return None

    threat_id = threat_doc.get("_id")
    source_ip = threat_doc.get("source_ip")
    destination_ip = threat_doc.get("destination_ip")
    attack_type = threat_doc.get("attack_type")
    severity = threat_doc.get("severity")
    timestamp = threat_doc.get("timestamp") or datetime.datetime.utcnow()
    threat_risk = threat_doc.get("risk_score") or 50.0

    # Time window for correlation (10 minutes)
    time_window = datetime.datetime.utcnow() - timedelta(minutes=10)

    # Find pre-existing active incident (Open/Assigned/In Progress)
    # with the same source_ip and attack_type updated within the window
    active_incident = incident_collection.find_one({
        "source_ip": source_ip,
        "attack_type": attack_type,
        "status": {"$in": ["Open", "Assigned", "In Progress"]},
        "updated_at": {"$gte": time_window}
    })

    if active_incident:
        incident_id = active_incident["incident_id"]
        # Link threat log
        threat_collection.update_one(
            {"_id": threat_id},
            {"$set": {"incident_id": incident_id}}
        )
        
        # Calculate new max risk score
        old_risk = active_incident.get("risk_score") or 0.0
        new_risk = max(old_risk, threat_risk)
        
        # Log timeline event
        timeline_event = {
            "timestamp": datetime.datetime.utcnow(),
            "title": "Threat associated",
            "description": f"Linked threat log from attacker {source_ip} (Severity: {severity}, Risk: {threat_risk})."
        }
        
        # Update incident threat count, risk score, updated_at, and timeline
        incident_collection.update_one(
            {"incident_id": incident_id},
            {
                "$inc": {"threat_count": 1},
                "$set": {
                    "updated_at": datetime.datetime.utcnow(),
                    "risk_score": new_risk
                },
                "$push": {"timeline": timeline_event}
            }
        )
        
        # Broadcast update
        from src.websocket.manager import broadcast_incident_update
        broadcast_incident_update(incident_id, "incident_updated")
        
        return incident_id

    # Create new incident if condition met
    should_create = False
    threats_to_group = [threat_id]

    if severity == "Critical":
        should_create = True
    else:
        # Count unlinked threats from same source IP and attack type in the last 10 minutes
        recent_unlinked = list(threat_collection.find({
            "source_ip": source_ip,
            "attack_type": attack_type,
            "incident_id": {"$exists": False},
            "timestamp": {"$gte": time_window}
        }))
        
        unlinked_ids = [t["_id"] for t in recent_unlinked]
        if threat_id not in unlinked_ids:
            unlinked_ids.append(threat_id)
            
        if len(unlinked_ids) >= 5:
            should_create = True
            threats_to_group = unlinked_ids

    if should_create:
        incident_id = generate_incident_id()
        title = f"Critical {attack_type} Attack" if severity == "Critical" else f"{attack_type} Threat Grouping"
        priority = "High" if severity in ["Critical", "High"] else "Medium" if severity == "Medium" else "Low"
        
        # Collect risk scores of all threats in the group
        risk_scores = [threat_risk]
        if len(threats_to_group) > 1:
            other_threats = threat_collection.find({"_id": {"$in": threats_to_group}})
            risk_scores.extend([t.get("risk_score") or 50.0 for t in other_threats])
        max_risk = max(risk_scores)

        new_incident = {
            "incident_id": incident_id,
            "title": title,
            "attack_type": attack_type,
            "severity": severity,
            "status": "Open",
            "priority": priority,
            "source_ip": source_ip,
            "target_ip": destination_ip or "Multiple",
            "created_at": datetime.datetime.utcnow(),
            "updated_at": datetime.datetime.utcnow(),
            "assigned_to": None,
            "resolved_at": None,
            "resolution_reason": None,
            "comments": [],
            "timeline": [
                {
                    "timestamp": datetime.datetime.utcnow(),
                    "title": "AI detected attack",
                    "description": f"AI Engine detected {attack_type} threat with max risk score {max_risk}."
                },
                {
                    "timestamp": datetime.datetime.utcnow(),
                    "title": "Incident created",
                    "description": f"Incident {incident_id} automatically generated with {len(threats_to_group)} threat logs."
                }
            ],
            "threat_count": len(threats_to_group),
            "risk_score": max_risk
        }
        
        incident_collection.insert_one(new_incident)
        
        # Link all grouped threats to the new incident
        threat_collection.update_many(
            {"_id": {"$in": threats_to_group}},
            {"$set": {"incident_id": incident_id}}
        )
        
        # Broadcast creation
        from src.websocket.manager import broadcast_incident_update
        broadcast_incident_update(incident_id, "incident_created")
        
        return incident_id

    return None
