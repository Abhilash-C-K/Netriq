"""
NETRIQ V2
FastAPI Action Endpoints for Incident Response (Sprint 15)
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from src.auth.dependencies import RoleChecker
from src.services.action_service import (
    block_threat,
    quarantine_threat,
    whitelist_threat,
    investigate_threat,
    delete_threat
)

router = APIRouter(prefix="/threat")


class ActionRequest(BaseModel):
    id: str
    reason: str = None


# Restrict response actions to Admin and SOC Analyst
analyst_or_admin = Depends(RoleChecker(["Admin", "SOC Analyst"]))
# Restrict destructive deletion to Admin only
admin_only = Depends(RoleChecker(["Admin"]))


@router.post("/block")
def post_block_threat(req: ActionRequest, user: dict = analyst_or_admin):
    """Block an IP address related to a threat record."""
    res = block_threat(req.id, user.get("username", "System"), req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@router.post("/quarantine")
def post_quarantine_threat(req: ActionRequest, user: dict = analyst_or_admin):
    """Quarantine an endpoint related to a threat record."""
    res = quarantine_threat(req.id, user.get("username", "System"), req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@router.post("/whitelist")
def post_whitelist_threat(req: ActionRequest, user: dict = analyst_or_admin):
    """Whitelist a threat record and mark it safe."""
    res = whitelist_threat(req.id, user.get("username", "System"), req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@router.post("/investigate")
def post_investigate_threat(req: ActionRequest, user: dict = analyst_or_admin):
    """Mark a threat record as under active investigation."""
    res = investigate_threat(req.id, user.get("username", "System"), req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@router.delete("/{id}")
def delete_threat_log(id: str, user: dict = admin_only):
    """Permanently delete a threat record from MongoDB."""
    res = delete_threat(id)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res
