"""
NETRIQ V2
Response Engine - Firewall Controller
"""

import subprocess

from src.utils.logger import get_logger

logger = get_logger("src.response.firewall")

def add_firewall_rule(ip: str, mode: str) -> bool:
    """
    Creates a block rule in Windows Firewall if mode == "Live".
    If mode == "Simulation", only logs the action.
    """
    logger.info(f"Blocking IP {ip} (mode={mode})")
    if mode.lower() == "live":
        try:
            rule_name = f"NETRIQ Block {ip}"
            cmd = f'netsh advfirewall firewall add rule name="{rule_name}" dir=in action=block remoteip={ip}'
            res = subprocess.run(cmd, shell=True, capture_output=True, text=True)
            if res.returncode == 0:
                logger.info(f"Successfully created block rule for {ip} via Windows Firewall.")
                return True
            else:
                logger.warning(f"Windows Firewall rule creation failed: {res.stderr.strip()}")
                return False
        except Exception as e:
            logger.error(f"Command execution failed: {e}")
            return False
    return True

def remove_firewall_rule(ip: str, mode: str) -> bool:
    """
    Removes a block rule from Windows Firewall if mode == "Live".
    If mode == "Simulation", only logs.
    """
    logger.info(f"Unblocking IP {ip} (mode={mode})")
    if mode.lower() == "live":
        try:
            rule_name = f"NETRIQ Block {ip}"
            cmd = f'netsh advfirewall firewall delete rule name="{rule_name}" remoteip={ip}'
            res = subprocess.run(cmd, shell=True, capture_output=True, text=True)
            logger.info(f"Removed block rule for {ip} via Windows Firewall.")
            return True
        except Exception as e:
            logger.error(f"Command execution failed: {e}")
            return False
    return True
