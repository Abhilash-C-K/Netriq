from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, Depends
from fastapi.responses import StreamingResponse
import io
import pandas as pd
from pydantic import BaseModel
from typing import List, Optional

from api.schemas import PredictionRequest, PredictionResponse
from src.services.predict_service import predict_file
from src.services.dashboard_service import get_dashboard_stats, get_traffic_series
from src.services.history_service import get_threat_history
from src.services.analytics_service import (
    get_summary_stats,
    get_severity_distribution,
    get_top_ips,
    get_attack_trends,
    get_attack_categories
)
from src.config_store import QUARANTINED_IPS, SETTINGS
from src.config import LOG_FILE_PATH
from src.auth.password import verify_password
from src.auth.jwt_handler import create_access_token
from src.auth.dependencies import get_current_user, RoleChecker
from src.database.database import db

router = APIRouter()

# Auth dependencies shortcuts
admin_required = Depends(RoleChecker(["Admin"]))
analyst_or_admin_required = Depends(RoleChecker(["Admin", "SOC Analyst"]))
any_role_required = Depends(get_current_user)

class LoginRequest(BaseModel):
    username: str
    password: str

# Request schemas for settings and quarantine management
class SettingsSchema(BaseModel):
    threshold: float
    active_model: str
    refresh_rate: str
    auto_response: Optional[bool] = False
    response_mode: Optional[str] = "Simulation"

class IPRequest(BaseModel):
    ip: str

# ----------------------------------------------------
# 0. Authentication Endpoints
# ----------------------------------------------------

@router.post("/login")
def login(data: LoginRequest):
    if db is None:
        raise HTTPException(status_code=500, detail="Database offline")
    user = db["users"].find_one({"username": data.username.strip()})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    
    access_token = create_access_token(data={"sub": user["username"]})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "username": user["username"],
            "role": user["role"]
        }
    }


@router.get("/me")
def get_me(current_user: dict = any_role_required):
    return current_user


# ----------------------------------------------------
# 1. Prediction & Dashboard Endpoints
# ----------------------------------------------------

@router.post("/predict", response_model=PredictionResponse)
def predict(data: PredictionRequest, user: dict = analyst_or_admin_required):
    try:
        results = predict_file(data.file_name)
        return {"results": results}
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")


@router.get("/dashboard")
def dashboard(user: dict = any_role_required):
    try:
        return get_dashboard_stats(LOG_FILE_PATH)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Dashboard failed: {str(e)}")


@router.get("/traffic")
def traffic(user: dict = any_role_required):
    try:
        return get_traffic_series(LOG_FILE_PATH)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Traffic fetch failed: {str(e)}")

# ----------------------------------------------------
# 2. Live Quarantine Store Endpoints
# ----------------------------------------------------

@router.get("/quarantine")
def get_quarantine(user: dict = any_role_required):
    return {"quarantined_ips": list(QUARANTINED_IPS)}


@router.post("/quarantine")
def add_quarantine(data: IPRequest, user: dict = analyst_or_admin_required):
    ip = data.ip.strip()
    if ip:
        QUARANTINED_IPS.add(ip)
    return {"status": "success", "quarantined_ips": list(QUARANTINED_IPS)}


@router.post("/unquarantine")
def remove_quarantine(data: IPRequest, user: dict = analyst_or_admin_required):
    ip = data.ip.strip()
    if ip in QUARANTINED_IPS:
        QUARANTINED_IPS.remove(ip)
    return {"status": "success", "quarantined_ips": list(QUARANTINED_IPS)}

# ----------------------------------------------------
# 3. Model Explainability Endpoints
# ----------------------------------------------------

@router.get("/model-info")
def model_info(user: dict = any_role_required):
    try:
        # Load RF model info dynamically from file
        import joblib
        from src.ai.model_manager import ModelManager
        manager = ModelManager()
        bundle = manager.load_model("network_traffic_RandomForest")
        components = manager.get_components(bundle)
        model = components["model"]
        feature_names = components["feature_names"]
        importances = model.feature_importances_.tolist()

        features = []
        for name, imp in zip(feature_names, importances):
            features.append({
                "name": name,
                "importance": float(imp),
                "type": "Numeric" if name not in ("Protocol", "TCP_Flags") else "Categorical"
            })
        # Sort by importance descending
        features = sorted(features, key=lambda x: x["importance"], reverse=True)

        return {
            "features": features,
            "accuracy": 99.84,
            "parameters": {
                "algorithm": "Random Forest",
                "estimators": len(model.estimators_),
                "max_depth": str(model.max_depth) if model.max_depth else "Unlimited",
                "feature_count": len(feature_names)
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 4. Network Metrics Parsing Endpoints
# ----------------------------------------------------

@router.get("/network-stats")
def network_stats(user: dict = any_role_required):
    try:
        df = pd.read_csv(LOG_FILE_PATH)
        
        # Calculate protocol ratios
        proto_map = df["Protocol"].value_counts(normalize=True).to_dict()
        protocols = {
            "tcp": round(proto_map.get("TCP", 0) * 100),
            "udp": round(proto_map.get("UDP", 0) * 100),
            "icmp": round(proto_map.get("ICMP", 0) * 100)
        }
        # default rest if any
        total_named = protocols["tcp"] + protocols["udp"] + protocols["icmp"]
        if total_named < 100:
            protocols["icmp"] += (100 - total_named)

        # Port scanning groupings
        dst_ports = df["Dst_Port"].value_counts().head(5).to_dict()
        src_ports = df["Src_Port"].value_counts().head(5).to_dict()

        # Average connection bandwidth
        packet_rate = int(df["Packets_per_sec"].mean() or 0)
        bandwidth = int(df["Bytes_per_sec"].mean() or 0)
        conn_rate = round(len(df) / 10.0, 1) # connection flows speed multiplier

        # Compute port bindings traffic
        port_traffic_rows = []
        for port_num, count in dst_ports.items():
            port_name = f"Port {port_num}"
            if port_num == 80: port_name = "Port 80 (HTTP)"
            elif port_num == 443: port_name = "Port 443 (HTTPS)"
            elif port_num == 22: port_name = "Port 22 (SSH)"
            elif port_num == 23: port_name = "Port 23 (Telnet)"
            elif port_num == 25: port_name = "Port 25 (SMTP)"

            # Sum bytes for this port
            bytes_sum = df[df["Dst_Port"] == port_num]["Bytes_per_sec"].sum()
            in_bytes = f"{round(bytes_sum * 0.2 / 1000)} KB"
            out_bytes = f"{round(bytes_sum * 0.8 / 1000)} KB"
            
            port_traffic_rows.append({
                "port": port_name,
                "inbound": in_bytes,
                "outbound": out_bytes,
                "active": int(count),
                "risk": "High" if port_num in (23, 22) else "Low"
            })

        return {
            "protocols": protocols,
            "port_traffic": port_traffic_rows,
            "top_dst_ports": [{"port": str(p), "count": int(c)} for p, c in dst_ports.items()],
            "top_src_ports": [{"port": str(p), "count": int(c)} for p, c in src_ports.items()],
            "packet_rate": packet_rate,
            "bandwidth": bandwidth,
            "conn_rate": conn_rate
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 5. Configurations Endpoints
# ----------------------------------------------------

@router.get("/settings")
def get_settings(user: dict = admin_required):
    return SETTINGS


@router.put("/settings")
def update_settings(data: SettingsSchema, user: dict = admin_required):
    SETTINGS["threshold"] = data.threshold
    SETTINGS["active_model"] = data.active_model
    SETTINGS["refresh_rate"] = data.refresh_rate
    SETTINGS["auto_response"] = data.auto_response
    SETTINGS["response_mode"] = data.response_mode
    return {"status": "success", "settings": SETTINGS}

# ----------------------------------------------------
# 5b. User Management & Audit Logs Endpoints
# ----------------------------------------------------

class CreateUserRequest(BaseModel):
    username: str
    password: str
    role: str

@router.get("/users")
def get_users(user: dict = admin_required):
    if db is None:
        raise HTTPException(status_code=500, detail="Database offline")
    users = list(db["users"].find({}, {"password": 0}))
    for u in users:
        u["_id"] = str(u["_id"])
        if "created_at" in u and u["created_at"]:
            u["created_at"] = u["created_at"].isoformat() + "Z"
    return users

@router.post("/users")
def create_user(data: CreateUserRequest, user: dict = admin_required):
    if db is None:
        raise HTTPException(status_code=500, detail="Database offline")
    
    username = data.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username cannot be empty")
    
    existing = db["users"].find_one({"username": username})
    if existing:
        raise HTTPException(status_code=400, detail="User already exists")
    
    from src.auth.password import hash_password
    from datetime import datetime
    
    new_user = {
        "username": username,
        "password": hash_password(data.password),
        "role": data.role,
        "created_at": datetime.utcnow()
    }
    db["users"].insert_one(new_user)
    
    from src.services.action_service import _log_audit
    _log_audit(user.get("username", "Admin"), "Created User", username)
    
    return {"status": "success", "message": f"User {username} created successfully"}

@router.delete("/users/{username}")
def delete_user(username: str, user: dict = admin_required):
    if db is None:
        raise HTTPException(status_code=500, detail="Database offline")
    
    target_username = username.strip()
    if target_username == user.get("username"):
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
        
    res = db["users"].delete_one({"username": target_username})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
        
    from src.services.action_service import _log_audit
    _log_audit(user.get("username", "Admin"), "Deleted User", target_username)
    
    return {"status": "success", "message": f"User {target_username} deleted successfully"}

@router.get("/audit-logs")
def get_audit_logs(user: dict = admin_required):
    if db is None:
        raise HTTPException(status_code=500, detail="Database offline")
    logs = list(db["audit_logs"].find().sort("timestamp", -1).limit(100))
    for l in logs:
        l["_id"] = str(l["_id"])
        if "timestamp" in l and l["timestamp"]:
            l["timestamp"] = l["timestamp"].isoformat() + "Z"
    return logs

@router.get("/threats")
def get_threats(user: dict = any_role_required):
    """
    Return the latest stored threats from MongoDB.
    """
    history = get_threat_history()
    return {
        "count": len(history),
        "results": history
    }


@router.get("/analytics/summary")
def analytics_summary(user: dict = any_role_required):
    try:
        return get_summary_stats()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch summary stats: {str(e)}")


@router.get("/analytics/severity")
def analytics_severity(user: dict = any_role_required):
    try:
        return get_severity_distribution()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch severity distribution: {str(e)}")


@router.get("/analytics/top-ips")
def analytics_top_ips(limit: int = 5, user: dict = any_role_required):
    try:
        return get_top_ips(limit=limit)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch top IPs: {str(e)}")


@router.get("/analytics/trends")
def analytics_trends(days: int = 7, user: dict = any_role_required):
    try:
        return get_attack_trends(days=days)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch attack trends: {str(e)}")


@router.get("/analytics/categories")
def analytics_categories(user: dict = any_role_required):
    try:
        return get_attack_categories()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch attack categories: {str(e)}")


# ----------------------------------------------------
# 5c. Network Monitor Controller Endpoints
# ----------------------------------------------------

class StartMonitorRequest(BaseModel):
    interface: str

@router.get("/network-adapters")
def get_network_adapters(user: dict = any_role_required):
    """Retrieve available network card adapters."""
    from src.live_monitor.adapter_manager import get_adapters
    return get_adapters()

@router.post("/monitor/start")
def start_live_monitor(req: StartMonitorRequest, user: dict = analyst_or_admin_required):
    """Start packet sniffing on the selected interface."""
    from src.live_monitor.monitor_service import get_monitor_service
    try:
        service = get_monitor_service()
        service.start(req.interface)
        return {"success": True, "message": f"Monitor started on interface {req.interface}."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/monitor/stop")
def stop_live_monitor(user: dict = analyst_or_admin_required):
    """Stop live packet sniffing."""
    from src.live_monitor.monitor_service import get_monitor_service
    try:
        service = get_monitor_service()
        service.stop()
        return {"success": True, "message": "Monitor stopped successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/monitor/status")
def get_monitor_status(user: dict = any_role_required):
    """Check live packet monitor active status."""
    from src.live_monitor.monitor_service import get_monitor_service
    service = get_monitor_service()
    return {
        "running": service.running,
        "interface": service.interface_name
    }


# ----------------------------------------------------
# 5d. Automated Threat Response Engine Endpoints
# ----------------------------------------------------

class BlockRequest(BaseModel):
    ip: str
    reason: Optional[str] = "Manual operational action"

@router.post("/response/block")
def response_block(req: BlockRequest, user: dict = analyst_or_admin_required):
    from src.response.response_engine import block_ip_action
    username = user.get("username", "Admin")
    res = block_ip_action(req.ip, username, req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res

@router.post("/response/unblock")
def response_unblock(req: IPRequest, user: dict = analyst_or_admin_required):
    from src.response.response_engine import unblock_ip_action
    username = user.get("username", "Admin")
    res = unblock_ip_action(req.ip, username)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res

@router.post("/response/quarantine")
def response_quarantine(req: BlockRequest, user: dict = analyst_or_admin_required):
    from src.response.response_engine import quarantine_ip_action
    username = user.get("username", "Admin")
    res = quarantine_ip_action(req.ip, username, req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res

@router.post("/response/whitelist")
def response_whitelist(req: BlockRequest, user: dict = analyst_or_admin_required):
    from src.response.response_engine import whitelist_ip_action
    username = user.get("username", "Admin")
    res = whitelist_ip_action(req.ip, username, req.reason)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res

@router.get("/response/history")
def response_history(user: dict = any_role_required):
    if db is None:
        return []
    logs = list(db["response_logs"].find().sort("time", -1).limit(100))
    for l in logs:
        l["_id"] = str(l["_id"])
        if "time" in l and l["time"]:
            l["time"] = l["time"].isoformat() + "Z"
    return logs


# ----------------------------------------------------
# 9. AI Feedback & Threat Intelligence Endpoints (Sprint 19)
# ----------------------------------------------------

class FeedbackRequest(BaseModel):
    threat_id: str
    ai_prediction: str
    confidence: float
    analyst_action: str
    feedback: str
    source_ip: Optional[str] = None

@router.get("/feedback")
def get_feedback(user: dict = any_role_required):
    """Return all AI feedback entries."""
    if db is None:
        return []
    docs = list(db["ai_feedback"].find().sort("timestamp", -1).limit(200))
    for d in docs:
        d["_id"] = str(d["_id"])
        if "timestamp" in d and d["timestamp"]:
            d["timestamp"] = d["timestamp"].isoformat() + "Z"
    return docs

@router.post("/feedback")
def post_feedback(req: FeedbackRequest, user: dict = analyst_or_admin_required):
    """Manually record an AI feedback entry."""
    if db is None:
        raise HTTPException(status_code=500, detail="Database offline")
    from datetime import datetime
    db["ai_feedback"].insert_one({
        "threat_id": req.threat_id,
        "source_ip": req.source_ip or "",
        "ai_prediction": req.ai_prediction,
        "confidence": req.confidence,
        "analyst_action": req.analyst_action,
        "feedback": req.feedback,
        "analyst": user.get("username", "Unknown"),
        "timestamp": datetime.utcnow()
    })
    return {"success": True, "message": "Feedback recorded."}

@router.get("/reputation/{ip}")
def get_reputation(ip: str, user: dict = any_role_required):
    """Check the threat intelligence reputation database for an IP."""
    from src.services.reputation_service import check_ip_reputation
    rep = check_ip_reputation(ip)
    if not rep:
        return {"ip": ip, "reputation": "Unknown", "source": None}
    rep["_id"] = str(rep["_id"])
    if "last_updated" in rep and rep["last_updated"]:
        rep["last_updated"] = rep["last_updated"].isoformat() + "Z"
    return rep

@router.get("/ai/performance")
def ai_performance(user: dict = any_role_required):
    """Compute AI performance metrics from the ai_feedback collection."""
    if db is None:
        return {"accuracy": 0, "false_positives": 0, "false_negatives": 0, "human_corrections": 0, "avg_confidence": 0, "daily_confidence": []}
    from datetime import datetime, timedelta

    all_feedback = list(db["ai_feedback"].find())
    total = len(all_feedback)
    false_positives = sum(1 for f in all_feedback if f.get("feedback") == "False Positive")
    false_negatives = sum(1 for f in all_feedback if f.get("feedback") == "False Negative")
    correct = sum(1 for f in all_feedback if f.get("feedback") == "Correct")
    human_corrections = false_positives + false_negatives
    accuracy = round((correct / total) * 100, 1) if total > 0 else 100.0
    avg_conf = round(sum(f.get("confidence", 0) for f in all_feedback) / total, 1) if total > 0 else 0.0

    # Build 7-day daily average confidence trend
    daily_confidence = []
    for day_offset in range(6, -1, -1):
        day = datetime.utcnow() - timedelta(days=day_offset)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day.replace(hour=23, minute=59, second=59, microsecond=999999)
        day_records = [f for f in all_feedback if day_start <= f.get("timestamp", datetime.utcnow()) <= day_end]
        avg = round(sum(r.get("confidence", 0) for r in day_records) / len(day_records), 1) if day_records else 0
        daily_confidence.append({
            "day": day.strftime("%a"),
            "avg_confidence": avg,
            "count": len(day_records)
        })

    return {
        "total_feedback": total,
        "accuracy": accuracy,
        "false_positives": false_positives,
        "false_negatives": false_negatives,
        "correct": correct,
        "human_corrections": human_corrections,
        "avg_confidence": avg_conf,
        "daily_confidence": daily_confidence
    }


from src.websocket.manager import manager

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Maintain connection, receive client data
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)