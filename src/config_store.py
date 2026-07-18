"""
NETRIQ V2
Global Configurations Memory Store
"""

# In-memory sets and dictionaries that act as our DB for simulated actions
QUARANTINED_IPS = set()

SETTINGS = {
    "threshold": 85.0, # default 85% probability cutoff
    "active_model": "Random Forest (Production)",
    "refresh_rate": "3s",
    "auto_response": False,
    "response_mode": "Simulation"
}
