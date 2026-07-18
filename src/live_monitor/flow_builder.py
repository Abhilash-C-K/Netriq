"""
NETRIQ V3.0 — Flow Builder Engine
===================================
Groups individual network packets into bidirectional traffic flows
over configurable time windows (5–10 seconds) or idle timeouts.
"""

import time
from scapy.all import IP, TCP, UDP, ICMP

class Flow:
    """Represents a single aggregated network traffic flow."""
    def __init__(self, src_ip, dst_ip, sport, dport, protocol):
        self.src_ip = src_ip
        self.dst_ip = dst_ip
        self.sport = sport
        self.dport = dport
        self.protocol = protocol
        
        self.start_time = time.time()
        self.last_time = self.start_time
        
        self.packet_count = 0
        self.total_bytes = 0
        self.packet_sizes = []
        self.ttls = []
        
        self.tcp_flags = set()
        self.syn = 0
        self.ack = 0
        self.fin = 0
        self.rst = 0

    def add_packet(self, pkt):
        """Append a raw packet to the flow stats."""
        self.last_time = time.time()
        self.packet_count += 1
        
        pkt_size = getattr(pkt, "wirelen", len(pkt))
        self.total_bytes += pkt_size
        self.packet_sizes.append(pkt_size)
        
        if pkt.haslayer(IP):
            self.ttls.append(pkt[IP].ttl)
            
        if pkt.haslayer(TCP):
            flags_str = str(pkt[TCP].flags)
            for char in flags_str:
                self.tcp_flags.add(char)
            if "S" in flags_str:
                self.syn = 1
            if "A" in flags_str:
                self.ack = 1
            if "F" in flags_str:
                self.fin = 1
            if "R" in flags_str:
                self.rst = 1

    def is_expired(self, now, window_size=5.0, idle_timeout=5.0):
        """Determines if the flow window duration or idle timeout has expired."""
        duration = now - self.start_time
        idle = now - self.last_time
        return duration >= window_size or idle >= idle_timeout


class FlowBuilder:
    """Manages active network flows and flushes completed entries."""
    def __init__(self, window_size=5.0, idle_timeout=5.0):
        self.window_size = window_size
        self.idle_timeout = idle_timeout
        self.active_flows = {}

    def add_packet(self, pkt):
        """Add a captured Scapy packet to its corresponding flow."""
        if not pkt.haslayer(IP):
            return None
            
        ip_layer = pkt[IP]
        src_ip = ip_layer.src
        dst_ip = ip_layer.dst
        
        protocol = "TCP"
        sport = 0
        dport = 0
        
        if pkt.haslayer(TCP):
            protocol = "TCP"
            sport = pkt[TCP].sport
            dport = pkt[TCP].dport
        elif pkt.haslayer(UDP):
            protocol = "UDP"
            sport = pkt[UDP].sport
            dport = pkt[UDP].dport
        elif pkt.haslayer(ICMP):
            protocol = "ICMP"
            
        # Bidirectional key to group inbound/outbound packets together
        flow_key = tuple(sorted([src_ip, dst_ip]) + sorted([sport, dport]) + [protocol])
        
        if flow_key not in self.active_flows:
            self.active_flows[flow_key] = Flow(src_ip, dst_ip, sport, dport, protocol)
            
        self.active_flows[flow_key].add_packet(pkt)
        return flow_key

    def flush_expired_flows(self):
        """Removes and returns completed flows that exceeded duration window or idle timeout."""
        now = time.time()
        expired_keys = []
        expired_flows = []
        
        for key, flow in self.active_flows.items():
            if flow.is_expired(now, self.window_size, self.idle_timeout):
                expired_keys.append(key)
                expired_flows.append(flow)
                
        for key in expired_keys:
            del self.active_flows[key]
            
        return expired_flows
