"""
NETRIQ V2
Decision Engine
"""


class DecisionEngine:
    """
    Makes security decisions based on
    the calculated risk level.
    """

    def decide(self, risk):

        severity = risk["severity"]

        if severity == "None":

            return {
                "decision": "ALLOW",
                "response": "Traffic is safe."
            }

        elif severity == "Informational":

            return {
                "decision": "LOG",
                "response": "Store event for analysis."
            }

        elif severity == "Low":

            return {
                "decision": "MONITOR",
                "response": "Monitor this connection."
            }

        elif severity == "Medium":

            return {
                "decision": "ALERT",
                "response": "Notify administrator."
            }

        elif severity == "High":

            return {
                "decision": "BLOCK",
                "response": "Block source IP."
            }

        elif severity == "Critical":

            return {
                "decision": "QUARANTINE",
                "response": "Immediately isolate the device."
            }

        return {
            "decision": "UNKNOWN",
            "response": "Manual investigation required."
        }
