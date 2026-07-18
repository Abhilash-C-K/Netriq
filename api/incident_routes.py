"""
NETRIQ V2
FastAPI Incident Endpoints (Sprint 16)
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List
from src.auth.dependencies import get_current_user, RoleChecker
from src.services.incident_service import (
    create_incident,
    get_incidents,
    get_incident_by_id,
    update_incident,
    delete_incident,
    add_comment
)

router = APIRouter(prefix="/incidents")

# Schema models
class CreateIncidentRequest(BaseModel):
    title: str
    attack_type: str
    severity: str
    status: Optional[str] = "Open"
    priority: str
    source_ip: str
    target_ip: str
    assigned_to: Optional[str] = None
    threat_count: Optional[int] = 0

class UpdateIncidentRequest(BaseModel):
    title: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    severity: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution_reason: Optional[str] = None

class CommentRequest(BaseModel):
    text: str

# Permissions
any_user = Depends(get_current_user)
analyst_or_admin = Depends(RoleChecker(["Admin", "SOC Analyst"]))
admin_only = Depends(RoleChecker(["Admin"]))

@router.get("")
def read_incidents(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    assigned_to: Optional[str] = None,
    user: dict = any_user
):
    """Retrieve all incidents with optional filters."""
    filters = {
        "status": status,
        "severity": severity,
        "assigned_to": assigned_to
    }
    return get_incidents(filters)

@router.get("/{id}")
def read_incident(id: str, user: dict = any_user):
    """Retrieve details of a specific incident including related threat logs."""
    inc = get_incident_by_id(id)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc

@router.post("")
def post_incident(req: CreateIncidentRequest, user: dict = analyst_or_admin):
    """Create a new incident manually."""
    inc = create_incident(req.dict())
    return inc

@router.put("/{id}")
def put_incident(id: str, req: UpdateIncidentRequest, user: dict = analyst_or_admin):
    """Update fields of an existing incident."""
    inc = update_incident(id, req.dict(exclude_unset=True))
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc

@router.delete("/{id}")
def remove_incident(id: str, user: dict = admin_only):
    """Delete an incident and unlink its associated threats."""
    success = delete_incident(id)
    if not success:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"success": True, "message": f"Incident {id} deleted successfully."}

@router.post("/{id}/comments")
def post_comment(id: str, req: CommentRequest, user: dict = analyst_or_admin):
    """Add a new analyst comment to the incident's investigation log."""
    inc = add_comment(id, user.get("username", "System"), req.text)
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc
