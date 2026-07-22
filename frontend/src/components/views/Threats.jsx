import { useEffect, useState } from "react";
import API from "../../services/api";
import ThreatInvestigationCanvas from "../ThreatInvestigationCanvas";
import { getDeviceName, getSeverityLabel } from "../../utils/trafficLabel";
import { getDataBadge } from "../../utils/dataBadge";

export default function Threats() {
  const [threats, setThreats] = useState([]);
  const [selectedThreat, setSelectedThreat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quarantined, setQuarantined] = useState([]);
  const [feedbackSent, setFeedbackSent] = useState({});

  const loadData = () => {
    API.get("/threats")
      .then((r) => {
        const raw = r.data.results || [];
        const filtered = raw.filter(l => l.prediction.toLowerCase() !== "normal");
        setThreats(filtered);
        if (filtered.length > 0 && !selectedThreat) {
          setSelectedThreat(filtered[0]);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));

    API.get("/quarantine")
      .then((r) => setQuarantined(r.data.quarantined_ips || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
    const iv = setInterval(loadData, 5000);
    return () => clearInterval(iv);
  }, []);

  const handleFeedback = (threatId, actionType) => {
    API.post("/feedback", {
      threat_id: threatId,
      action: actionType,
      notes: actionType === "FALSE_POSITIVE" ? "Marked as false positive" : "Confirmed threat"
    }).then(() => {
      setFeedbackSent(prev => ({ ...prev, [threatId]: actionType }));
      loadData();
    }).catch(err => console.error(err));
  };

  const handleQuarantineToggle = (ip) => {
    const isBlocked = quarantined.includes(ip);
    const req = isBlocked
      ? API.post("/response/unblock", { ip })
      : API.post("/response/quarantine", { ip, reason: "SOC Operations Center Containment" });
    req.then(loadData).catch(err => console.error(err));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

      {/* Page Title */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>🛡️ Enterprise Threat Operations Center</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
            AI Threat Correlation, Interactive Attack Path Canvas & Analyst Action Desk.
          </p>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <div className="card" style={{ padding: "8px 16px", borderRadius: 8, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>{threats.length} Flagged Threats</span>
          </div>
          <div className="card" style={{ padding: "8px 16px", borderRadius: 8, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent-cyan)" }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent-cyan)" }}>{quarantined.length} Quarantined</span>
          </div>
        </div>
      </div>

      {/* Interactive Attack Graph & XAI Investigation Canvas */}
      <ThreatInvestigationCanvas
        threat={selectedThreat || (threats.length > 0 ? threats[0] : null)}
        onAction={loadData}
      />

      {/* Main Threat Queue & Action Desk Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 24 }}>

        {/* Left Queue: Live Threat Feed */}
        <div className="card" style={{ padding: 20, borderRadius: 16 }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 700, color: "#fff", marginBottom: 14 }}>
            🚨 Active Security Incidents & Threat Feed
          </h3>

          {loading ? (
            <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>Loading threat feed…</div>
          ) : threats.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "#10b981", fontSize: 13 }}>
              ✨ No active threats detected. All systems operating safely.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 480, overflowY: "auto" }}>
              {threats.map((t, idx) => {
                const isSelected = selectedThreat?.source_ip === t.source_ip;
                const devName = getDeviceName(t.source_ip);
                const sevInfo = getSeverityLabel(t.severity, t.prediction);
                const badge = getDataBadge(t);

                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedThreat(t)}
                    style={{
                      padding: "14px 16px", borderRadius: 12, cursor: "pointer",
                      border: `1px solid ${isSelected ? "var(--accent-blue)" : "var(--border)"}`,
                      background: isSelected ? "rgba(59,126,246,0.08)" : "rgba(255,255,255,0.01)",
                      transition: "all 0.2s"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>{devName}</span>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span style={{
                          fontSize: 9, fontWeight: 800, padding: "2px 6px", borderRadius: 4,
                          background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`
                        }}>
                          {badge.label}
                        </span>
                        <span style={{
                          fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 20,
                          background: sevInfo.bg, color: sevInfo.color, border: `1px solid ${sevInfo.color}35`
                        }}>
                          {t.confidence}% {t.severity}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
                      <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--text-muted)" }}>{t.source_ip}</span>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{t.attack_type || "Anomaly"}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Pane: Analyst Action & Containment Desk */}
        {selectedThreat ? (
          <div className="card" style={{ padding: 24, borderRadius: 16, display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>Selected Target Host</span>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: "#fff", marginTop: 2 }}>{getDeviceName(selectedThreat.source_ip)}</h3>
                <span style={{ fontFamily: "monospace", fontSize: 12, color: "var(--accent-blue)" }}>{selectedThreat.source_ip}</span>
              </div>
              <span style={{
                fontSize: 10, fontWeight: 800, padding: "4px 10px", borderRadius: 4,
                background: getDataBadge(selectedThreat).bg, color: getDataBadge(selectedThreat).color, border: `1px solid ${getDataBadge(selectedThreat).border}`
              }}>
                {getDataBadge(selectedThreat).label}
              </span>
            </div>

            <div style={{ background: "rgba(0,0,0,0.25)", borderRadius: 12, padding: 16, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.7 }}>
              <div><strong>Threat Type:</strong> <span style={{ color: "#fff" }}>{selectedThreat.attack_type || "Network Anomaly"}</span></div>
              <div><strong>AI Prediction:</strong> <span style={{ color: "#ef4444", fontWeight: 700 }}>{selectedThreat.prediction} ({selectedThreat.confidence}%)</span></div>
              <div><strong>Protocol / Port:</strong> {selectedThreat.protocol || "TCP"} :{selectedThreat.destination_port || "443"}</div>
              <div><strong>Status:</strong> {quarantined.includes(selectedThreat.source_ip) ? "Quarantined Host" : "Active Monitored Traffic"}</div>
            </div>

            {/* 1-Click Analyst Containment Actions */}
            <div>
              <h4 style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 10 }}>
                ⚡ 1-Click Analyst Response Controls:
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <button
                  onClick={() => handleQuarantineToggle(selectedThreat.source_ip)}
                  style={{
                    padding: "12px 16px", borderRadius: 10, cursor: "pointer", fontWeight: 700, fontSize: 12.5,
                    background: quarantined.includes(selectedThreat.source_ip) ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                    border: `1px solid ${quarantined.includes(selectedThreat.source_ip) ? "var(--accent-green)" : "rgba(239,68,68,0.4)"}`,
                    color: quarantined.includes(selectedThreat.source_ip) ? "var(--accent-green)" : "#ef4444"
                  }}
                >
                  {quarantined.includes(selectedThreat.source_ip) ? "✅ Unblock Host" : "🔒 Quarantine Device"}
                </button>

                <button
                  onClick={() => handleFeedback(selectedThreat._id || selectedThreat.source_ip, "FALSE_POSITIVE")}
                  style={{
                    padding: "12px 16px", borderRadius: 10, cursor: "pointer", fontWeight: 700, fontSize: 12.5,
                    background: "rgba(255,255,255,0.03)", border: "1px solid var(--border)", color: "var(--text-secondary)"
                  }}
                >
                  👎 Mark False Positive
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)", borderRadius: 16 }}>
            Select an incident on the left to activate the Analyst Action Desk.
          </div>
        )}

      </div>

    </div>
  );
}