"""
NETRIQ V2
Live Monitor - Live Predictor Pipeline
"""

import subprocess
from datetime import datetime
import pandas as pd
from src.ai.model_manager import ModelManager
from src.ai.predictor import Predictor
from src.ai.risk_engine import RiskEngine
from src.ai.decision_engine import DecisionEngine
from src.services.threat_service import save_threat
from src.websocket.manager import broadcast_threat
from src.config import MODEL_NAME
from src.config_store import QUARANTINED_IPS
from src.config_store import SETTINGS

class LivePredictor:
    """
    Handles real-time classification pipeline, risk assessment,
    MongoDB storage, incident correlation triggers, and firewall block actions.
    """
    def __init__(self):
        self.predictor = None
        self.risk_engine = RiskEngine()
        self.decision_engine = DecisionEngine()
        self._load_model()

    def _load_model(self):
        try:
            manager = ModelManager()
            bundle = manager.load_model(MODEL_NAME)
            components = manager.get_components(bundle)
            self.predictor = Predictor(components)
        except Exception as e:
            from src.utils.logger import get_logger
            logger = get_logger("src.live_monitor.live_predictor")
            logger.error(f"LivePredictor failed loading model components: {e}")

    def predict_batch(self, features_list):
        """
        Predict threats for a batch of packet feature maps.
        """
        if not self.predictor or not features_list:
            return []

        df = pd.DataFrame(features_list)
        predictions = self.predictor.predict(df)

        results = []
        for i, pred in enumerate(predictions):
            raw = features_list[i]
            source_ip = raw.get("Source_IP")
            prediction = pred["prediction"]
            confidence = pred["confidence"]

            # Quarantined list override
            reputation_flag = None
            if source_ip in QUARANTINED_IPS:
                prediction = "Attack"
                confidence = 100.0
            else:
                # Threat Intelligence reputation check
                from src.services.reputation_service import check_ip_reputation
                reputation = check_ip_reputation(source_ip)
                if reputation and reputation.get("reputation") == "Malicious":
                    prediction = "Attack"
                    confidence = 99.9
                    reputation_flag = reputation.get("source", "Threat Intelligence")

            is_attack = prediction.lower() == "attack"

            risk = self.risk_engine.calculate(prediction, confidence)
            decision = self.decision_engine.decide(risk)

            # Map fields matching prediction record structure.
            # Use live UTC time as timestamp so dedup check in save_threat
            # never blocks real-time sniffed inserts (each flow is unique).
            record = {
                "source_ip": source_ip,
                "destination_ip": raw.get("Destination_IP"),
                "protocol": raw.get("Protocol"),
                "source_port": str(raw.get("Src_Port")),
                "destination_port": str(raw.get("Dst_Port")),
                "attack_type": "Threat Intel Blacklist" if reputation_flag else ("HTTP Flood" if is_attack else "None"),
                "original_timestamp": datetime.utcnow().isoformat() + "Z",
                "prediction": prediction,
                "confidence": confidence,
                "risk_score": risk["risk_score"],
                "severity": risk["severity"],
                "action": risk["action"],
                "decision": decision["decision"],
                "response": decision["response"],
                "reputation_flag": reputation_flag
            }

            if is_attack:
                # Save to database (this auto-creates incidents and broadcasts updates)
                save_threat(record)

                # SOAR Auto Firewall Blocking (Sprint 18)
                if SETTINGS.get("auto_response", False) and risk["severity"] == "Critical":
                    from src.response.response_engine import block_ip_action
                    block_ip_action(source_ip, "AI Engine", f"Automated block of Critical {record.get('attack_type')} attack.")
            else:
                # Broadcast safe packets to feed monitoring logs live
                broadcast_threat({
                    "prediction": "Safe",
                    "source_ip": source_ip,
                    "destination_ip": raw.get("Destination_IP"),
                    "protocol": raw.get("Protocol"),
                    "source_port": str(raw.get("Src_Port")),
                    "destination_port": str(raw.get("Dst_Port")),
                    "packet_size": raw.get("Packet_Size"),
                    "timestamp": raw.get("Timestamp")
                })

            results.append(record)
        return results

    def apply_firewall_block(self, ip):
        """
        Orchestrate automated firewall blocking rules.
        """
        from src.utils.logger import get_logger
        logger = get_logger("src.live_monitor.live_predictor")
        try:
            rule_name = f"NETRIQ Block {ip}"
            cmd = f'netsh advfirewall firewall add rule name="{rule_name}" dir=in action=block remoteip={ip}'
            subprocess.run(cmd, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            logger.info(f"Automatically blocked attacker IP {ip} via Windows Firewall.")
            QUARANTINED_IPS.add(ip)
        except Exception as e:
            logger.warning(f"Auto firewall rule insertion failed: {e}")
