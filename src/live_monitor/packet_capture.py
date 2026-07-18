"""
NETRIQ V2
Live Monitor - Packet Capture
"""

import threading
import queue
import time
import random
from scapy.all import sniff, Ether, IP, TCP, UDP

class PacketSniffer:
    """
    Spawns a background thread to sniff live packets using Scapy.
    Safely falls back to a simulated traffic generator if sniffing interface fails.
    """
    def __init__(self, interface_name, packet_queue):
        self.interface_name = interface_name
        self.packet_queue = packet_queue
        self.running = False
        self.thread = None
        self.simulated = False

    def start(self):
        self.running = True
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()

    def stop(self):
        self.running = False

    def _run(self):
        from src.utils.logger import get_logger
        logger = get_logger("src.live_monitor.packet_capture")
        logger.info(f"Starting packet capture on interface {self.interface_name}...")

        def packet_handler(pkt):
            if not self.running:
                return True  # Terminate Scapy sniff loop
            try:
                self.packet_queue.put_nowait(pkt)
            except queue.Full:
                pass  # Drop packet on buffer exhaustion (load shedding)

        try:
            # Sniff using Scapy
            sniff(iface=self.interface_name, prn=packet_handler, store=0, stop_filter=lambda x: not self.running)
        except Exception as e:
            logger.warning(f"Live sniff failed on interface '{self.interface_name}': {e}.")
            logger.info("Falling back to simulated network traffic generator.")
            self.simulated = True

            # Attack configuration
            attacker_ip = "165.135.22.187"
            normal_ips = [
                "192.168.1.15", "192.168.1.42", "192.168.1.103",
                "192.168.35.12", "192.168.150.112"
            ]

            while self.running:
                # Generate packet at regular intervals
                time.sleep(random.uniform(0.1, 0.3))

                is_attack = random.random() < 0.12  # 12% attacks
                src_ip = attacker_ip if is_attack else random.choice(normal_ips)
                dst_ip = "10.0.7.138"

                protocol = "TCP" if is_attack else random.choice(["TCP", "UDP", "ICMP"])
                sport = random.choice([80, 443, 9204]) if is_attack else random.randint(1024, 65535)
                dport = 445 if is_attack else random.choice([80, 443, 53, 22])

                try:
                    pkt = Ether() / IP(src=src_ip, dst=dst_ip)
                    if protocol == "TCP":
                        pkt = pkt / TCP(sport=sport, dport=dport, flags="S" if is_attack else "A")
                    elif protocol == "UDP":
                        pkt = pkt / UDP(sport=sport, dport=dport)

                    # Simulated packet size
                    pkt.wirelen = random.randint(64, 1500)

                    self.packet_queue.put_nowait(pkt)
                except Exception:
                    pass

            logger.info("Stopped simulated network traffic thread.")
