"""
NETRIQ V2
Risk Assessment Engine
"""

from src.config_store import SETTINGS

class RiskEngine:
    """
    Calculates risk score and severity
    from AI prediction confidence.
    """

    def calculate(self, prediction, confidence):
        confidence = float(confidence)
        threshold = float(SETTINGS.get("threshold", 85.0))

        # Normal traffic
        if prediction.lower() == "normal":
            return {
                "risk_score": float(0),
                "severity": "None",
                "action": "Allow"
            }

        # Attack traffic - check against the dynamically set threshold slider value
        if confidence < threshold:
            # Below cutoff - downgraded to Low risk
            severity = "Low"
            action = "Log & Observe"
        else:
            # Above cutoff - categorize risk based on distance to 100%
            remaining = 100.0 - threshold
            if confidence >= threshold + (remaining * 0.6):
                severity = "Critical"
                action = "Block Immediately"
            elif confidence >= threshold + (remaining * 0.25):
                severity = "High"
                action = "Block"
            else:
                severity = "Medium"
                action = "Monitor"

        return {
            "risk_score": round(confidence, 2),
            "severity": severity,
            "action": action
        }
