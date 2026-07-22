import { useState, useEffect } from "react";
import API from "../../services/api";
import { getDeviceName } from "../../utils/trafficLabel";
import { getDataBadge } from "../../utils/dataBadge";

export default function Incidents({ refreshTrigger }) {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadIncidents = () => {
    API.get("/incidents")
      .then((res) => {
        const list = res.data || [];
        setIncidents(list);
        if (list.length > 0 && !selectedIncident) {
          setSelectedIncident(list[0]);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadIncidents();
    const iv = setInterval(loadIncidents, 8000);
    return () => clearInterval(iv);
  }, []);

  const handleStatusChange = (incId, newStatus) => {
    API.put(`/incidents/${incId}`, { status: newStatus })
      .then(() => loadIncidents())
      .catch(err => console.error(err));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

      {/* Header */}
      <div>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>🚨 SOC Incident Management</h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
          Tracked security incidents correlated automatically from threat logs.
        </p>
      </div>

      {loading ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>Loading incident tickets…</div>
      ) : incidents.length === 0 ? (
        <div className="card" style={{ padding: "48px 24px", textAlign: "center", borderRadius: 16 }}>
          <span style={{ fontSize: 40 }}>✅</span>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#10b981", marginTop: 12 }}>No Security Incidents</h3>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>No correlated security incident tickets exist.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 24 }}>

          {/* Left List of Incidents */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {incidents.map((inc) => {
              const isSelected = selectedIncident?.incident_id === inc.incident_id;
              const isResolved = inc.status === "Resolved";
              const badge = getDataBadge(inc);
              return (
                <div
                  key={inc.incident_id}
                  onClick={() => setSelectedIncident(inc)}
                  className="card"
                  style={{
                    padding: "16px 20px", borderRadius: 12, cursor: "pointer",
                    border: `1px solid ${isSelected ? "var(--accent-blue)" : "var(--border)"}`,
                    background: isSelected ? "rgba(59,126,246,0.06)" : "var(--bg-card)",
                    transition: "all 0.2s"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 12, color: "var(--accent-blue)" }}>{inc.incident_id}</span>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <span style={{
                        fontSize: 9, fontWeight: 800, padding: "2px 6px", borderRadius: 4,
                        background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`
                      }}>
                        {badge.label}
                      </span>
                      <span style={{
                        fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 20,
                        background: isResolved ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                        color: isResolved ? "#10b981" : "#ef4444"
                      }}>
                        {inc.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginTop: 6 }}>
                    {getDeviceName(inc.source_ip || inc.title)}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                    {inc.attack_type || "Network Anomaly"} · {inc.severity || "Medium"} Severity
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Detail Pane */}
          {selectedIncident && (
            <div className="card" style={{ padding: 24, borderRadius: 14, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <span style={{ fontFamily: "monospace", fontSize: 12, color: "var(--accent-blue)", fontWeight: 700 }}>{selectedIncident.incident_id}</span>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: "#fff", marginTop: 2 }}>{getDeviceName(selectedIncident.source_ip)}</h3>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{
                    fontSize: 10, fontWeight: 800, padding: "4px 10px", borderRadius: 4,
                    background: getDataBadge(selectedIncident).bg, color: getDataBadge(selectedIncident).color, border: `1px solid ${getDataBadge(selectedIncident).border}`
                  }}>
                    {getDataBadge(selectedIncident).label}
                  </span>
                  {selectedIncident.status !== "Resolved" ? (
                    <button
                      onClick={() => handleStatusChange(selectedIncident.incident_id, "Resolved")}
                      style={{ padding: "6px 14px", borderRadius: 6, background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid rgba(16,185,129,0.3)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      ✅ Mark Resolved
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStatusChange(selectedIncident.incident_id, "Open")}
                      style={{ padding: "6px 14px", borderRadius: 6, background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      🔄 Re-open Ticket
                    </button>
                  )}
                </div>
              </div>

              <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: 10, padding: 14, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                <div><strong>Source IP:</strong> <span style={{ fontFamily: "monospace", color: "#fff" }}>{selectedIncident.source_ip || "—"}</span></div>
                <div><strong>Attack Type:</strong> {selectedIncident.attack_type || "Network Anomaly"}</div>
                <div><strong>Severity:</strong> {selectedIncident.severity || "Medium"}</div>
                <div><strong>Status:</strong> {selectedIncident.status}</div>
                <div><strong>Data Authenticity:</strong> <span style={{ color: getDataBadge(selectedIncident).color, fontWeight: 700 }}>{getDataBadge(selectedIncident).label}</span></div>
              </div>

              <div>
                <h4 style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 10 }}>Incident Timeline</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(selectedIncident.timeline || [{ title: "Incident Auto-Created", time: selectedIncident.created_at }]).map((ev, i) => (
                    <div key={i} style={{ fontSize: 12, padding: "8px 12px", background: "rgba(255,255,255,0.01)", border: "1px solid var(--border)", borderRadius: 6, display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#fff" }}>{ev.title || ev.description}</span>
                      <span style={{ color: "var(--text-muted)", fontSize: 11 }}>{new Date(ev.time || Date.now()).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}