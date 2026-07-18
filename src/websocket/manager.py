"""
NETRIQ V2
WebSocket Connection Manager
"""

import asyncio
import json
from datetime import datetime
from typing import List
from fastapi import WebSocket

# Module-level reference to the running event loop — set on first WS connect
# and also attempted on first broadcast so predictions never silently lose messages.
_server_loop = None


def _get_or_capture_loop():
    """
    Return the asyncio event loop for the uvicorn server thread.
    Tries (in order):
      1. Already-captured _server_loop
      2. asyncio.get_event_loop()  (works inside the main thread)
    """
    global _server_loop
    if _server_loop is not None and not _server_loop.is_closed():
        return _server_loop
    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            _server_loop = loop
            return _server_loop
    except RuntimeError:
        pass
    return None


class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.loop = None

    async def connect(self, websocket: WebSocket):
        global _server_loop
        await websocket.accept()
        self.active_connections.append(websocket)
        # Capture the running event loop from the async context
        try:
            loop = asyncio.get_running_loop()
            self.loop = loop
            _server_loop = loop
        except RuntimeError:
            pass

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        if not self.active_connections:
            return

        # Custom JSON encoder to serialize datetime objects to ISO strings
        class DateTimeEncoder(json.JSONEncoder):
            def default(self, obj):
                if isinstance(obj, datetime):
                    return obj.isoformat() + "Z"
                return super().default(obj)

        payload = json.dumps(message, cls=DateTimeEncoder)

        # Broadcast to all active connections
        for connection in list(self.active_connections):
            try:
                await connection.send_text(payload)
            except Exception:
                # Handle connection drop
                self.disconnect(connection)


manager = ConnectionManager()


def broadcast_threat(record: dict):
    """
    Synchronous thread-safe entrypoint to broadcast threat notifications
    to all active WebSocket connections.
    """
    if not manager.active_connections:
        return

    loop = _get_or_capture_loop() or manager.loop
    if loop is None or loop.is_closed():
        return

    try:
        # Schedule broadcast coroutine on the main event loop thread-safely
        asyncio.run_coroutine_threadsafe(manager.broadcast(record), loop)
    except Exception as e:
        from src.utils.logger import get_logger
        logger = get_logger("src.websocket")
        logger.error(f"WebSocket broadcast failed: {e}")


def broadcast_incident_update(incident_id: str, event_type: str = "incident_update"):
    """
    Broadcast incident update events to all active WebSocket connections.
    """
    broadcast_threat({
        "type": event_type,
        "incident_id": incident_id
    })

