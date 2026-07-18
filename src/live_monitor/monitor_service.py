"""
NETRIQ V2
Live Monitor - Orchestration Service
"""

import queue
import threading
import time
from src.live_monitor.packet_capture import PacketSniffer
from src.live_monitor.feature_extractor import LiveFeatureExtractor
from src.live_monitor.live_predictor import LivePredictor
from src.websocket.manager import broadcast_threat

# Global singleton orchestrator instance
_monitor_instance = None

class LiveMonitorService:
    """
    Manages starting and stopping network card sniff loops,
    processing packet queues in batches, tracking performance metrics,
    and broadcasting live statistics over WebSockets.
    """
    def __init__(self):
        self.interface_name = None
        self.packet_queue = queue.Queue(maxsize=1000)
        self.sniffer = None
        self.extractor = LiveFeatureExtractor()
        self.predictor = LivePredictor()

        self.running = False
        self.process_thread = None
        self.stats_thread = None

        self.stats = {
            "packets_sec": 0.0,
            "bandwidth_kbps": 0.0,
            "connections_count": 0,
            "protocols": {"TCP": 0, "UDP": 0, "ICMP": 0, "Other": 0},
            "top_source_ips": {},
            "dropped_packets": 0
        }
        self.total_packets = 0
        self.total_bytes = 0
        self.start_time = None

    def start(self, interface_name):
        if self.running:
            self.stop()

        self.interface_name = interface_name
        self.packet_queue = queue.Queue(maxsize=1000)
        self.extractor.clear()
        self.running = True

        self.total_packets = 0
        self.total_bytes = 0
        self.start_time = time.time()
        self.stats = {
            "packets_sec": 0.0,
            "bandwidth_kbps": 0.0,
            "connections_count": 0,
            "protocols": {"TCP": 0, "UDP": 0, "ICMP": 0, "Other": 0},
            "top_source_ips": {},
            "dropped_packets": 0
        }

        # Start sniffer thread
        self.sniffer = PacketSniffer(interface_name, self.packet_queue)
        self.sniffer.start()

        # Start packet processing queue thread
        self.process_thread = threading.Thread(target=self._process_loop, daemon=True)
        self.process_thread.start()

        # Start live statistics broadcaster thread
        self.stats_thread = threading.Thread(target=self._stats_loop, daemon=True)
        self.stats_thread.start()

        from src.utils.logger import get_logger
        logger = get_logger("src.live_monitor.monitor_service")
        logger.info(f"Live network monitoring started on: {interface_name}")

    def stop(self):
        if not self.running:
            return

        self.running = False
        if self.sniffer:
            self.sniffer.stop()

        if self.process_thread:
            self.process_thread.join(timeout=1.0)
        if self.stats_thread:
            self.stats_thread.join(timeout=1.0)

        from src.utils.logger import get_logger
        logger = get_logger("src.live_monitor.monitor_service")
        logger.info("Live network monitoring stopped.")

    def _process_loop(self):
        batch = []
        last_prediction_time = time.time()

        while self.running:
            try:
                pkt = self.packet_queue.get(timeout=0.1)

                features = self.extractor.extract_features(pkt)
                if features:
                    batch.append(features)

                    self.total_packets += 1
                    self.total_bytes += features["Packet_Size"]

                    proto = features["Protocol"]
                    if proto in self.stats["protocols"]:
                        self.stats["protocols"][proto] += 1
                    else:
                        self.stats["protocols"]["Other"] = self.stats["protocols"].get("Other", 0) + 1

                    src_ip = features["Source_IP"]
                    self.stats["top_source_ips"][src_ip] = self.stats["top_source_ips"].get(src_ip, 0) + 1

                self.packet_queue.task_done()
            except queue.Empty:
                pass
            except Exception as e:
                from src.utils.logger import get_logger
                logger = get_logger("src.live_monitor.monitor_service")
                logger.error(f"Queue extraction processing error: {e}")

            # Predict in batches if size reached or elapsed timeout exceeded
            # (e.g. for real-time predictions speed benchmarking)
            now = time.time()
            if batch and (len(batch) >= 10 or (now - last_prediction_time) >= 0.5):
                try:
                    self.predictor.predict_batch(batch)
                except Exception as e:
                    from src.utils.logger import get_logger
                    logger = get_logger("src.live_monitor.monitor_service")
                    logger.error(f"Live batch prediction fail: {e}")
                batch = []
                last_prediction_time = now

    def _stats_loop(self):
        last_time = time.time()
        last_packets = 0
        last_bytes = 0

        while self.running:
            time.sleep(1.0)
            now = time.time()
            elapsed = now - last_time
            if elapsed <= 0:
                elapsed = 1.0

            current_packets = self.total_packets
            current_bytes = self.total_bytes

            diff_packets = current_packets - last_packets
            diff_bytes = current_bytes - last_bytes

            packets_sec = float(diff_packets / elapsed)
            bandwidth_kbps = float((diff_bytes * 8) / (1000.0 * elapsed))

            self.stats["packets_sec"] = float(round(packets_sec, 2))
            self.stats["bandwidth_kbps"] = float(round(bandwidth_kbps, 2))
            self.stats["connections_count"] = len(self.extractor.flows)

            sorted_ips = sorted(self.stats["top_source_ips"].items(), key=lambda x: x[1], reverse=True)[:5]
            top_ips = [{"ip": ip, "count": count} for ip, count in sorted_ips]

            # Broadcast live statistics to all connected WebSocket clients
            broadcast_threat({
                "type": "live_stats",
                "packets_sec": self.stats["packets_sec"],
                "bandwidth_kbps": self.stats["bandwidth_kbps"],
                "connections_count": self.stats["connections_count"],
                "protocols": self.stats["protocols"],
                "top_source_ips": top_ips,
                "dropped_packets": self.stats["dropped_packets"],
                "simulated": getattr(self.sniffer, "simulated", False) if self.sniffer else False
            })

            last_time = now
            last_packets = current_packets
            last_bytes = current_bytes

def get_monitor_service():
    global _monitor_instance
    if _monitor_instance is None:
        _monitor_instance = LiveMonitorService()
    return _monitor_instance
