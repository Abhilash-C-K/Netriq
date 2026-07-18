import { useEffect, useState } from "react";
import API from "../../services/api";

export default function Threats() {
  const [threats, setThreats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quarantined, setQuarantined] = useState([]);

  // Fetch threats and initial quarantined list from backend
  const loadData = () => {
    API.get("/threats")
      .then((r) => {
        const raw = r.data.results || [];
        const filtered = raw.filter(l => l.prediction.toLowerCase() !== "normal");
        setThreats(filtered);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    API.get("/quarantine")
      .then((r) => {
        setQuarantined(r.data.quarantined_ips || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
    const iv = setInterval(loadData, 3000);
    return () => clearInterval(iv);
  }, []);

  const handleQuarantineToggle = (ip) => {
    const isBlocked = quarantined.includes(ip);
    if (isBlocked) {
      API.post("/response/unblock", { ip })
        .then(() => {
          loadData();
        })
        .catch((err) => {
          console.error("Unblock error:", err);
        });
    } else {
      API.post("/response/quarantine", { ip, reason: "Threat Containment Center Toggle" })
        .then(() => {
          loadData();
        })
        .catch((err) => {
          console.error("Quarantine error:", err);
        });
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Page Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>⚠️ Threat Response Center</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>AI-identified network anomalies and automated containment status.</p>
        </div>
      </div>

      {/* Overview stats cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-red)" }}>
          <p style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Total Flagged Incidents</p>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: "#fff", marginTop: 8 }}>{threats.length}</h2>
        </div>
        <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-cyan)" }}>
          <p style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Active Quarantines</p>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: "var(--accent-cyan)", marginTop: 8 }}>{quarantined.length}</h2>
        </div>
        <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-orange)" }}>
          <p style={{ fontSize: 12, color: "var(--text-muted)", textTransform: "uppercase" }}>Containment Rate</p>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: "var(--accent-orange)", marginTop: 8 }}>
            {threats.length > 0 ? Math.round((quarantined.length / threats.length) * 100) : 100}%
          </h2>
        </div>
      </div>

      {/* Threats Table */}
      {loading ? (
        <div className="state-msg">Scanning network datasets...</div>
      ) : threats.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--accent-green)" }}>
          ✨ No active threats detected. All systems operating within normal parameters.
        </div>
      ) : (
        <div className="card table-card" style={{ padding: 20 }}>
          <div style={{ marginBottom: 15 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff" }}>Containment Log</h3>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Target IP</th>
                <th>Anomaly Category</th>
                <th>Confidence</th>
                <th>Risk Score</th>
                <th>Response Command</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {threats.map((t, i) => {
                const isBlocked = quarantined.includes(t.source_ip);
                return (
                  <tr key={i} style={{ opacity: isBlocked ? 0.75 : 1 }}>
                    <td style={{ fontFamily: "monospace", color: "#fff", fontWeight: 600 }}>
                      {t.source_ip || "—"}
                    </td>
                    <td>
                      <span className="badge badge-critical">
                        {t.attack_type || "Generic Attack"}
                      </span>
                    </td>
                    <td>{t.confidence}%</td>
                    <td style={{ color: "var(--accent-red)", fontWeight: 700 }}>{t.risk_score}/100</td>
                    <td style={{ fontStyle: "italic", fontSize: 12.5 }}>{t.response}</td>
                    <td>
                      <button
                        onClick={() => handleQuarantineToggle(t.source_ip)}
                        style={{
                          background: isBlocked ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                          border: `1px solid ${isBlocked ? "var(--accent-green)" : "var(--accent-red)"}`,
                          color: isBlocked ? "var(--accent-green)" : "var(--accent-red)",
                          padding: "5px 12px",
                          borderRadius: 6,
                          fontSize: 12,
                          cursor: "pointer",
                          fontWeight: 600,
                          transition: "all 0.2s"
                        }}
                      >
                        {isBlocked ? "UNBLOCK IP" : "QUARANTINE IP"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
