"""
NETRIQ V2
Live Monitor - Feature Extractor
"""

import time
from scapy.all import IP, TCP, UDP, ICMP

class LiveFeatureExtractor:
    """
    Extracts the 14 model feature columns from Scapy packet streams.
    Tracks network flow aggregation state in real-time.
    """
    def __init__(self):
        # Key: (src_ip, dst_ip, sport, dport, protocol)
        # Value: {start_time, last_time, packet_count, byte_count}
        self.flows = {}

    def clear(self):
        self.flows.clear()

    def extract_features(self, packet):
        """
        Convert a Scapy packet into a feature dict matching the model's structure.
        """
        now = time.time()

        if not packet.haslayer(IP):
            return None

        ip_layer = packet[IP]
        src_ip = ip_layer.src
        dst_ip = ip_layer.dst
        ttl = ip_layer.ttl

        protocol = "TCP"
        sport = 0
        dport = 0
        tcp_flags = "-"
        syn, ack, fin, rst = 0, 0, 0, 0

        if packet.haslayer(TCP):
            protocol = "TCP"
            tcp_layer = packet[TCP]
            sport = tcp_layer.sport
            dport = tcp_layer.dport
            # Flags parsing
            flags_str = str(tcp_layer.flags)
            tcp_flags = flags_str if flags_str else "-"
            syn = 1 if "S" in flags_str else 0
            ack = 1 if "A" in flags_str else 0
            fin = 1 if "F" in flags_str else 0
            rst = 1 if "R" in flags_str else 0
        elif packet.haslayer(UDP):
            protocol = "UDP"
            udp_layer = packet[UDP]
            sport = udp_layer.sport
            dport = udp_layer.dport
        elif packet.haslayer(ICMP):
            protocol = "ICMP"

        packet_size = getattr(packet, "wirelen", len(packet))

        # Flow aggregation
        flow_key = (src_ip, dst_ip, sport, dport, protocol)

        if flow_key not in self.flows:
            self.flows[flow_key] = {
                "start_time": now,
                "last_time": now,
                "packet_count": 1,
                "byte_count": packet_size
            }
        else:
            flow = self.flows[flow_key]
            # Reset flow if inactive for 2 minutes
            if now - flow["last_time"] > 120.0:
                flow["start_time"] = now
                flow["packet_count"] = 1
                flow["byte_count"] = packet_size
            else:
                flow["packet_count"] += 1
                flow["byte_count"] += packet_size
            flow["last_time"] = now

        flow = self.flows[flow_key]
        duration_ms = (now - flow["start_time"]) * 1000.0
        if duration_ms <= 0.0:
            duration_ms = 1.0

        packets_per_sec = float(flow["packet_count"] / (duration_ms / 1000.0))
        bytes_per_sec = float(flow["byte_count"] / (duration_ms / 1000.0))

        features = {
            "Destination_IP": dst_ip,
            "Src_Port": sport,
            "Dst_Port": dport,
            "Protocol": protocol,
            "Packet_Size": packet_size,
            "Duration_ms": float(round(duration_ms, 2)),
            "Packets_per_sec": float(round(packets_per_sec, 2)),
            "Bytes_per_sec": float(round(bytes_per_sec, 2)),
            "TCP_Flags": tcp_flags,
            "SYN": syn,
            "ACK": ack,
            "FIN": fin,
            "RST": rst,
            "TTL": ttl,
            # Meta tags
            "Source_IP": src_ip,
            "Timestamp": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(now))
        }

        return features
