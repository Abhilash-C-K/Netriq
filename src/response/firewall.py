"""
NETRIQ V2
Response Engine - Firewall Controller
"""

import subprocess

def add_firewall_rule(ip: str, mode: str) -> bool:
    """
    Creates a block rule in Windows Firewall if mode == "Live".
    If mode == "Simulation", only logs the action.
    """
    print(f"[FIREWALL] Blocking IP {ip} (mode={mode})")
    if mode.lower() == "live":
        try:
            rule_name = f"NETRIQ Block {ip}"
            cmd = f'netsh advfirewall firewall add rule name="{rule_name}" dir=in action=block remoteip={ip}'
            res = subprocess.run(cmd, shell=True, capture_output=True, text=True)
            if res.returncode == 0:
                print(f"[FIREWALL] Successfully created block rule for {ip} via Windows Firewall.")
                return True
            else:
                print(f"[FIREWALL WARNING] Windows Firewall rule creation failed: {res.stderr.strip()}")
                return False
        except Exception as e:
            print(f"[FIREWALL ERROR] Command execution failed: {e}")
            return False
    return True

def remove_firewall_rule(ip: str, mode: str) -> bool:
    """
    Removes a block rule from Windows Firewall if mode == "Live".
    If mode == "Simulation", only logs.
    """
    print(f"[FIREWALL] Unblocking IP {ip} (mode={mode})")
    if mode.lower() == "live":
        try:
            rule_name = f"NETRIQ Block {ip}"
            cmd = f'netsh advfirewall firewall delete rule name="{rule_name}" remoteip={ip}'
            res = subprocess.run(cmd, shell=True, capture_output=True, text=True)
            print(f"[FIREWALL] Removed block rule for {ip} via Windows Firewall.")
            return True
        except Exception as e:
            print(f"[FIREWALL ERROR] Command execution failed: {e}")
            return False
    return True
