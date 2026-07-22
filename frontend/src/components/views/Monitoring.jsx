import { useState, useEffect } from "react";
import API from "../../services/api";
import { getDeviceName } from "../../utils/trafficLabel";
import { getDataBadge } from "../../utils/dataBadge";

export default function Monitoring({ refreshTrigger }) {
  const [domains, setDomains] = useState([]);
  const [activeDomain, setActiveDomain] = useState("network_traffic");
  const [isRunning, setIsRunning] = useState(false);
  const [events, setEvents] = useState([]);
  const [adapters, setAdapters] = useState([]);
  const [selectedAdapter, setSelectedAdapter] = useState("Wi-Fi");

  useEffect(() => {
    API.get("/monitor/domains")
      .then((r) => setDomains(r.data.domains || []))
      .catch(() => {});

    API.get("/network-adapters")
      .then((r) => {
        const list = r.data || [];
        setAdapters(list);
        if (list.length > 0) setSelectedAdapter(list[0].name || list[0]);
      })
      .catch(() => {});

    API.get("/monitor/status")
      .then((r) => {
        setIsRunning(r.data.active || false);
        if (r.data.domain) setActiveDomain(r.data.domain);
      })
      .catch(() => {});
  }, []);

  const handleStartMonitor = (domainId = activeDomain) => {
    API.post("/monitor/start", { interface: selectedAdapter, domain: domainId })
      .then(() => {
        setIsRunning(true);
        setActiveDomain(domainId);
      })
      .catch((err) => console.error("Start monitor error:", err));
  };

  const handleStopMonitor = () => {
    API.post("/monitor/stop")
      .then(() => setIsRunning(false))
      .catch((err) => console.error("Stop monitor error:", err));
  };

  useEffect(() => {
    let mounted = true;
    const loadThreats = () => {
      API.get("/threats")
        .then((r) => {
          if (!mounted) return;
          setEvents((r.data.results || []).slice(0, 15));
        })
        .catch(() => {});
    };
    loadThreats();
    const iv = setInterval(loadThreats, 8000);
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  const selectedDomainObj = domains.find(d => d.id === activeDomain) || { name: "Network Traffic", icon: "🌐" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>📡 Multi-Domain Live Monitoring SIEM Engine</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
            Real-time live monitoring and AI prediction pipeline across all 10 security domains.
          </p>
        </div>

        {/* Start / Stop Toggle */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {isRunning ? (
            <button
              onClick={handleStopMonitor}
              style={{
                padding: "10px 20px", borderRadius: 8, border: "1px solid rgba(239,68,68,0.4)",
                background: "rgba(239,68,68,0.15)", color: "#ef4444", fontWeight: 700, fontSize: 13, cursor: "pointer"
              }}
            >
              ⏹ Stop Live Ingestion
            </button>
          ) : (
            <button
              onClick={() => handleStartMonitor(activeDomain)}
              style={{
                padding: "10px 20px", borderRadius: 8, border: "1px solid rgba(16,185,129,0.4)",
                background: "rgba(16,185,129,0.15)", color: "#10b981", fontWeight: 700, fontSize: 13, cursor: "pointer"
              }}
            >
              ▶ Start Live Ingestion
            </button>
          )}
        </div>
      </div>

      {/* ── 10-DOMAIN SELECTION BAR ── */}
      <div className="card" style={{ padding: 16, borderRadius: 14 }}>
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.05em" }}>
          Select Security Monitoring Domain (10 AI Datasets):
        </span>
        <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 6, marginTop: 10 }}>
          {domains.map((d) => {
            const isActive = d.id === activeDomain;
            return (
              <button
                key={d.id}
                onClick={() => handleStartMonitor(d.id)}
                style={{
                  padding: "9px 14px", borderRadius: 8, whiteSpace: "nowrap", cursor: "pointer",
                  border: `1px solid ${isActive ? "var(--accent-blue)" : "var(--border)"}`,
                  background: isActive ? "rgba(59,126,246,0.15)" : "rgba(255,255,255,0.02)",
                  color: isActive ? "#fff" : "var(--text-secondary)",
                  fontWeight: isActive ? 700 : 500, fontSize: 12.5,
                  transition: "all 0.2s"
                }}
              >
                {d.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Domain Header Banner */}
      <div className="card" style={{ padding: "18px 24px", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(13,21,38,0.9)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontSize: 32 }}>{selectedDomainObj.icon || "🌐"}</span>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>
              Active Monitor: {selectedDomainObj.name}
            </h3>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
              AI Model: <strong style={{ color: "var(--accent-blue)", fontFamily: "monospace" }}>{selectedDomainObj.model || activeDomain}</strong>
            </p>
          </div>
        </div>
        <span style={{
          fontSize: 11, fontWeight: 800, padding: "4px 10px", borderRadius: 20,
          background: isRunning ? "rgba(16,185,129,0.15)" : "rgba(100,116,139,0.15)",
          color: isRunning ? "#10b981" : "var(--text-muted)"
        }}>
          {isRunning ? "● INGESTION LIVE" : "○ INGESTION IDLE"}
        </span>
      </div>

      {/* Live Stream Table */}
      <div className="card" style={{ padding: 20, borderRadius: 14 }}>
        <h3 style={{ fontSize: 14.5, fontWeight: 700, color: "#fff", marginBottom: 14 }}>
          ⚡ Real-Time Ingest Stream ({selectedDomainObj.name})
        </h3>

        {events.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
            No stream records captured yet. Click "Start Live Ingestion" above.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Source Device</th>
                  <th>Target Host</th>
                  <th>Activity / Protocol</th>
                  <th>Data Source Authenticity</th>
                  <th>AI Prediction</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev, i) => {
                  const devName = getDeviceName(ev.source_ip);
                  const isAttack = (ev.prediction || "").toLowerCase() === "attack";
                  const badge = getDataBadge(ev);

                  return (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td style={{ fontWeight: 700, color: "#fff" }}>{devName} <br/><span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "monospace" }}>{ev.source_ip}</span></td>
                      <td style={{ fontFamily: "monospace", fontSize: 11, color: "var(--text-secondary)" }}>{ev.destination_ip || "—"}</td>
                      <td style={{ fontSize: 12, color: "#fff" }}>{ev.attack_type || ev.protocol || "Traffic"}</td>
                      <td>
                        <span style={{
                          fontSize: 10, fontWeight: 800, padding: "3px 8px", borderRadius: 4,
                          background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`
                        }}>
                          {badge.label}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 4,
                          background: isAttack ? "rgba(239,68,68,0.15)" : "rgba(16,185,129,0.15)",
                          color: isAttack ? "#ef4444" : "#10b981"
                        }}>
                          {ev.prediction}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, color: ev.confidence >= 85 ? "#10b981" : "#eab308" }}>
                        {ev.confidence}%
                      </td>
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