import { useEffect, useState } from "react";
import API from "../../services/api";

export default function Monitoring() {
  const [adapters, setAdapters] = useState([]);
  const [selectedAdapter, setSelectedAdapter] = useState("");
  const [running, setRunning] = useState(false);
  const [simulated, setSimulated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Live statistics state
  const [stats, setStats] = useState({
    packets_sec: 0,
    flows_sec: 0,
    bandwidth_kbps: 0,
    connections_count: 0,
    protocols: { TCP: 0, UDP: 0, ICMP: 0, Other: 0 },
    top_source_ips: [],
    dropped_packets: 0
  });

  // Scrolling packet stream state
  const [livePackets, setLivePackets] = useState([]);

  // Threat response audit trail logs state
  const [responseLogs, setResponseLogs] = useState([]);

  // Fetch adapters and current sniffer status
  const initMonitor = () => {
    setLoading(true);
    API.get("/network-adapters")
      .then((res) => {
        setAdapters(res.data || []);
        if (res.data && res.data.length > 0) {
          setSelectedAdapter(res.data[0].name);
        }
      })
      .catch((err) => {
        console.error("Error fetching network adapters:", err);
        setError("Failed to fetch network adapters.");
      });

    API.get("/monitor/status")
      .then((res) => {
        setRunning(res.data.running || false);
        if (res.data.interface) {
          setSelectedAdapter(res.data.interface);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading monitor status:", err);
        setLoading(false);
      });
  };

  const loadResponseLogs = () => {
    API.get("/response/history")
      .then((res) => {
        setResponseLogs(res.data || []);
      })
      .catch((err) => {
        console.error("Error fetching response logs:", err);
      });
  };

  useEffect(() => {
    initMonitor();
    loadResponseLogs();

    const responseTimer = setInterval(loadResponseLogs, 3000);

    // Start WebSocket listener for live packet statistics and predictions
    let ws;
    let reconnectTimer;

    const connectWebSocket = () => {
      const hostname = window.location.hostname;
      ws = new WebSocket(`ws://${hostname}:8000/ws`);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          // Handle live stats updates
          if (data.type === "live_stats") {
            setStats({
              packets_sec: data.packets_sec || 0,
              flows_sec: data.flows_sec || 0,
              bandwidth_kbps: data.bandwidth_kbps || 0,
              connections_count: data.connections_count || 0,
              protocols: data.protocols || { TCP: 0, UDP: 0, ICMP: 0, Other: 0 },
              top_source_ips: data.top_source_ips || [],
              dropped_packets: data.dropped_packets || 0
            });
            setSimulated(data.simulated || false);
          }
          // Handle live packet predictions
          else {
            const isAttack = (data.prediction || "").toLowerCase() === "attack";
            const newPacket = {
              id: Date.now() + Math.random(),
              timestamp: data.original_timestamp || data.timestamp || new Date().toLocaleTimeString(),
              source_ip: data.source_ip || "0.0.0.0",
              destination_ip: data.destination_ip || "10.0.7.138",
              protocol: data.protocol || "TCP",
              source_port: data.source_port || "0",
              destination_port: data.destination_port || "0",
              packet_size: data.packet_size || 64,
              prediction: data.prediction || "Safe",
              severity: data.severity || "Low",
              action: data.action || "Recommended Monitor"
            };

            setLivePackets((prev) => [newPacket, ...prev].slice(0, 50));
            // Trigger refresh response logs whenever a live threat lands
            if (isAttack) {
              loadResponseLogs();
            }
          }
        } catch (err) {
          console.error("Error parsing live WebSocket payload:", err);
        }
      };

      ws.onclose = () => {
        reconnectTimer = setTimeout(connectWebSocket, 3000);
      };

      ws.onerror = (err) => {
        console.error("Monitoring WebSocket error:", err);
        ws.close();
      };
    };

    connectWebSocket();

    return () => {
      if (ws) ws.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(responseTimer);
    };
  }, []);

  // Start Capture handler
  const handleStartCapture = () => {
    if (!selectedAdapter) return;
    API.post("/monitor/start", { interface: selectedAdapter })
      .then((res) => {
        setRunning(true);
        setLivePackets([]);
      })
      .catch((err) => {
        alert("Error starting monitoring capture: " + (err.response?.data?.detail || err.message));
      });
  };

  // Stop Capture handler
  const handleStopCapture = () => {
    API.post("/monitor/stop")
      .then((res) => {
        setRunning(false);
      })
      .catch((err) => {
        alert("Error stopping monitoring capture: " + (err.response?.data?.detail || err.message));
      });
  };

  // Status Badge styles helper
  const getSeverityStyle = (severity) => {
    const s = severity ? severity.toLowerCase() : "";
    if (s === "critical") {
      return { background: "rgba(239, 68, 68, 0.15)", color: "var(--accent-red)", border: "1px solid rgba(239, 68, 68, 0.3)" };
    }
    if (s === "high") {
      return { background: "rgba(245, 158, 11, 0.15)", color: "#f59e0b", border: "1px solid rgba(245, 158, 11, 0.3)" };
    }
    if (s === "medium") {
      return { background: "rgba(234, 179, 8, 0.15)", color: "#eab308", border: "1px solid rgba(234, 179, 8, 0.3)" };
    }
    return { background: "rgba(16, 185, 129, 0.12)", color: "var(--accent-green)", border: "1px solid rgba(16, 185, 129, 0.25)" };
  };

  const totalProtoPackets = Object.values(stats.protocols).reduce((a, b) => a + b, 0) || 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      
      {/* Page Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>📡 Live Network Monitoring Engine</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Capture, preprocess, and predict ethernet/wireless packet streams in real-time.
          </p>
        </div>
      </div>

      {/* Control Card & Network Adapter Manager */}
      <div className="card" style={{ padding: 20, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flex: 1, minWidth: 280 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%", maxWidth: 300 }}>
            <label style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>CAPTURE INTERFACE</label>
            <select
              value={selectedAdapter}
              onChange={(e) => setSelectedAdapter(e.target.value)}
              disabled={running}
              style={{
                background: "#0d1526", border: "1px solid var(--border)",
                color: "#fff", padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none", width: "100%"
              }}
            >
              {adapters.map((ad) => (
                <option key={ad.name} value={ad.name}>
                  {ad.description} ({ad.ip})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4, marginLeft: 8 }}>
            <label style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>CAPTURE STATUS</label>
            <div style={{ display: "flex", alignItems: "center", gap: 6, height: 34 }}>
              {running ? (
                <>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent-green)", animation: "pulse-green 2s infinite" }} />
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--accent-green)" }}>
                    ACTIVE {simulated && "(SIMULATED)"}
                  </span>
                </>
              ) : (
                <>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--text-muted)" }} />
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-muted)" }}>STOPPED</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div>
          {running ? (
            <button
              onClick={handleStopCapture}
              style={{
                background: "var(--accent-red)", border: "none", color: "#fff",
                padding: "10px 20px", borderRadius: 6, fontWeight: 700, fontSize: 13, cursor: "pointer"
              }}
            >
              ⏹ STOP SNIFFER CAPTURE
            </button>
          ) : (
            <button
              onClick={handleStartCapture}
              disabled={!selectedAdapter}
              style={{
                background: "linear-gradient(90deg, var(--accent-blue), var(--accent-cyan))",
                border: "none", color: "#fff", padding: "10px 20px", borderRadius: 6,
                fontWeight: 700, fontSize: 13, cursor: "pointer", opacity: selectedAdapter ? 1 : 0.5
              }}
            >
              ▶ START SNIFFER CAPTURE
            </button>
          )}
        </div>
      </div>

      {/* Live Statistics Cards Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16 }}>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Packets / Sec</span>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#fff", marginTop: 4, fontFamily: "monospace" }}>
              {stats.packets_sec} pps
            </div>
          </div>
          <span style={{ fontSize: 22 }}>📈</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Flows / Sec</span>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#fff", marginTop: 4, fontFamily: "monospace" }}>
              {stats.flows_sec} fps
            </div>
          </div>
          <span style={{ fontSize: 22 }}>🌊</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Bandwidth</span>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#fff", marginTop: 4, fontFamily: "monospace" }}>
              {stats.bandwidth_kbps} Kbps
            </div>
          </div>
          <span style={{ fontSize: 22 }}>⚡</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Current Connections</span>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#fff", marginTop: 4, fontFamily: "monospace" }}>
              {stats.connections_count}
            </div>
          </div>
          <span style={{ fontSize: 22 }}>🔗</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Dropped Packets</span>
            <div style={{ fontSize: 22, fontWeight: 800, color: stats.dropped_packets > 0 ? "var(--accent-red)" : "#fff", marginTop: 4, fontFamily: "monospace" }}>
              {stats.dropped_packets}
            </div>
          </div>
          <span style={{ fontSize: 22 }}>🗑️</span>
        </div>
      </div>

      {/* Analysis Grid (Protocols & Top Sources) */}
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 20 }}>
        
        {/* Protocol Distribution */}
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 600, color: "#fff", marginBottom: 16 }}>Protocol Volume Distribution</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {Object.entries(stats.protocols).map(([proto, count]) => {
              const pct = ((count / totalProtoPackets) * 100).toFixed(1);
              return (
                <div key={proto}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: "#fff" }}>{proto}</span>
                    <span style={{ color: "var(--text-secondary)" }}>{count} packets ({pct}%)</span>
                  </div>
                  <div style={{ width: "100%", height: 6, background: "rgba(255,255,255,0.03)", borderRadius: 3, overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${pct}%`, height: "100%",
                        background: proto === "TCP" ? "var(--accent-blue)" : proto === "UDP" ? "var(--accent-purple)" : "var(--accent-cyan)"
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Attacking / Source IPs */}
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 600, color: "#fff", marginBottom: 16 }}>Top Traffic Source Hosts</h3>
          {stats.top_source_ips.length === 0 ? (
            <div style={{ padding: "30px 0", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
              No traffic sources detected yet. Start capture.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {stats.top_source_ips.map((item, index) => (
                <div key={item.ip} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: "rgba(255,255,255,0.01)", border: "1px solid var(--border)", borderRadius: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)" }}>#{index + 1}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#fff", fontFamily: "monospace" }}>{item.ip}</span>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "var(--accent-blue)" }}>{item.count} packets</span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Automated Threat Response Audit Trail (SOAR Logs) */}
      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ fontSize: 14.5, fontWeight: 600, color: "#fff", marginBottom: 16 }}>
          🤖 Automated Threat Response Audit Trail (SOAR Logs)
        </h3>
        {responseLogs.length === 0 ? (
          <div style={{ padding: "30px 0", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
            No response logs recorded. Perform firewall actions or enable auto-response.
          </div>
        ) : (
          <div style={{ overflowX: "auto", maxHeight: 200 }}>
            <table className="threat-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>TIMESTAMP</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>ACTION</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>TARGET IP</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>TRIGGERED BY</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>DETAILS</th>
                </tr>
              </thead>
              <tbody>
                {responseLogs.map((log) => (
                  <tr key={log._id} style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.01)" }}>
                    <td style={{ padding: "8px 10px", color: "var(--text-muted)" }}>
                      {new Date(log.time).toLocaleTimeString()}
                    </td>
                    <td style={{ padding: "8px 10px", fontWeight: 700, color: log.action === "Block" ? "var(--accent-red)" : log.action === "Quarantine" ? "var(--accent-purple)" : "var(--accent-green)" }}>
                      {log.action.toUpperCase()}
                    </td>
                    <td style={{ padding: "8px 10px", fontFamily: "monospace", color: "#fff" }}>{log.ip}</td>
                    <td style={{ padding: "8px 10px", color: "var(--text-secondary)" }}>{log.performed_by}</td>
                    <td style={{ padding: "8px 10px", color: "var(--text-secondary)", fontSize: 11 }}>{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live Scrolling Packet Table */}
      <div className="card" style={{ padding: 20, minHeight: 300 }}>
        <h3 style={{ fontSize: 14.5, fontWeight: 600, color: "#fff", marginBottom: 16 }}>
          Live Packet Processing Stream (Last 50 packets)
        </h3>
        
        {livePackets.length === 0 ? (
          <div style={{ padding: "60px 0", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
            {running ? "Awaiting packets on socket stream..." : "Sniffer is idle. Click START CAPTURE to begin sniffing packet flows."}
          </div>
        ) : (
          <div style={{ overflowX: "auto", maxHeight: 400 }}>
            <table className="threat-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>TIMESTAMP</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>SOURCE IP</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>DESTINATION IP</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>PROTOCOL</th>
                  <th style={{ textAlign: "center", padding: "8px 10px" }}>SIZE</th>
                  <th style={{ textAlign: "center", padding: "8px 10px" }}>PREDICTION</th>
                  <th style={{ textAlign: "center", padding: "8px 10px" }}>SEVERITY</th>
                  <th style={{ textAlign: "left", padding: "8px 10px" }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {livePackets.map((pkt) => {
                  const isAttack = pkt.prediction.toLowerCase() === "attack";
                  return (
                    <tr
                      key={pkt.id}
                      style={{
                        borderBottom: "1px solid rgba(255, 255, 255, 0.01)",
                        background: isAttack ? "rgba(239, 68, 68, 0.02)" : "none"
                      }}
                    >
                      <td style={{ padding: "10px", color: "var(--text-muted)" }}>{pkt.timestamp}</td>
                      <td style={{ padding: "10px", fontWeight: 700, color: isAttack ? "var(--accent-red)" : "#fff", fontFamily: "monospace" }}>
                        {pkt.source_ip}
                      </td>
                      <td style={{ padding: "10px", color: "var(--text-secondary)", fontFamily: "monospace" }}>
                        {pkt.destination_ip}
                      </td>
                      <td style={{ padding: "10px" }}>
                        {pkt.protocol} (Port {pkt.source_port}→{pkt.destination_port})
                      </td>
                      <td style={{ padding: "10px", textAlign: "center", fontFamily: "monospace" }}>{pkt.packet_size} B</td>
                      <td style={{ padding: "10px", textAlign: "center", fontWeight: 700, color: isAttack ? "var(--accent-red)" : "var(--accent-green)" }}>
                        {pkt.prediction.toUpperCase()}
                      </td>
                      <td style={{ padding: "10px", textAlign: "center" }}>
                        <span className="badge" style={{ ...getSeverityStyle(pkt.severity), fontSize: 9, padding: "2px 5px", borderRadius: 3 }}>
                          {pkt.severity}
                        </span>
                      </td>
                      <td style={{ padding: "10px", color: isAttack ? "#fff" : "var(--text-muted)" }}>{pkt.action}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
