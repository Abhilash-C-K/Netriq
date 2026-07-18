"""
NETRIQ V2
Live Monitor - Network Adapter Manager
"""

import sys
from scapy.all import conf

def get_adapters():
    """
    Retrieve all available network interfaces on the host.
    """
    adapters = []
    try:
        # conf.ifaces lists all active interfaces in Scapy
        for key, iface in conf.ifaces.items():
            # Filter loopback and invalid interfaces for better user experience
            if iface.ip == "127.0.0.1" or not iface.ip:
                continue
            adapters.append({
                "name": iface.name,
                "description": iface.description or iface.name,
                "ip": iface.ip
            })
    except Exception as e:
        from src.utils.logger import get_logger
        logger = get_logger("src.live_monitor.adapter_manager")
        logger.warning(f"Scapy ifaces lookup failed: {e}")
        
    # If list is empty, return a fallback default mock adapter
    if not adapters:
        adapters.append({
            "name": "Ethernet",
            "description": "Primary Ethernet Controller (Simulated)",
            "ip": "192.168.1.10"
        })
        adapters.append({
            "name": "Wi-Fi",
            "description": "Intel(R) Wireless-AC (Simulated)",
            "ip": "192.168.1.15"
        })
    return adapters
