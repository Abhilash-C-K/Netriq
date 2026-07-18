"""
NETRIQ V3.0 — Live Monitor Feature Extractor
=============================================
Translates completed network flows into the 14-column format expected by the model.
"""

import time

class LiveFeatureExtractor:
    """Extracts ML features from completed traffic flows."""
    def extract_flow_features(self, flow):
        """
        Convert a Flow object into a feature dict matching the model's feature structure.
        """
        duration_ms = (flow.last_time - flow.start_time) * 1000.0
        if duration_ms <= 0.0:
            duration_ms = 1.0
            
        packets_per_sec = float(flow.packet_count / (duration_ms / 1000.0))
        bytes_per_sec = float(flow.total_bytes / (duration_ms / 1000.0))
        
        avg_packet_size = float(sum(flow.packet_sizes) / len(flow.packet_sizes)) if flow.packet_sizes else 0.0
        avg_ttl = float(sum(flow.ttls) / len(flow.ttls)) if flow.ttls else 64.0
        
        # Determine TCP flags string
        tcp_flags = "".join(sorted(list(flow.tcp_flags))) if flow.tcp_flags else "-"
        
        features = {
            "Destination_IP": flow.dst_ip,
            "Src_Port": flow.sport,
            "Dst_Port": flow.dport,
            "Protocol": flow.protocol,
            "Packet_Size": float(round(avg_packet_size, 2)),
            "Duration_ms": float(round(duration_ms, 2)),
            "Packets_per_sec": float(round(packets_per_sec, 2)),
            "Bytes_per_sec": float(round(bytes_per_sec, 2)),
            "TCP_Flags": tcp_flags,
            "SYN": flow.syn,
            "ACK": flow.ack,
            "FIN": flow.fin,
            "RST": flow.rst,
            "TTL": int(round(avg_ttl)),
            # Metadata for logs & websocket updates
            "Source_IP": flow.src_ip,
            "Timestamp": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(flow.last_time))
        }
        
        return features
