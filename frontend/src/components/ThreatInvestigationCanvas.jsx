import { useState, useEffect } from "react";

export default function ThreatInvestigationCanvas({ threat, onAction }) {
  const [activeStep, setActiveStep] = useState(2);

  if (!threat) {
    return (
      <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)", borderRadius: 16 }}>
        🕸️ Select an incident or threat from the feed to launch the Interactive Attack Investigation Canvas.
      </div>
    );
  }

  const isAttack = (threat.prediction || "").toLowerCase() === "attack";
  const srcIp = threat.source_ip || "192.168.1.71";
  const dstIp = threat.destination_ip || "159.41.181.83";
  const proto = threat.protocol || "TCP";
  const port = threat.destination_port || threat.dst_port || "443";
  const confidence = threat.confidence || 94;

  const nodes = [
    { id: "source", title: "Source Host", sub: srcIp, icon: "💻", color: "#3b7ef6" },
    { id: "flow", title: "Traffic Stream", sub: `${proto} :${port}`, icon: "⚡", color: "#a855f7" },
    { id: "ai", title: "NetrIQ AI XAI", sub: `${confidence}% Anomaly`, icon: "🤖", color: isAttack ? "#ef4444" : "#10b981" },
    { id: "target", title: "Target Asset", sub: dstIp, icon: "🌐", color: "#00c8e0" },
    { id: "response", title: "SOAR Containment", sub: threat.status || "Pending Action", icon: "🛡️", color: "#eab308" }
  ];

  return (
    <div className="card" style={{
      padding: 24, borderRadius: 16,
      background: "linear-gradient(135deg, rgba(13,21,38,0.95) 0%, rgba(17,28,48,0.95) 100%)",
      border: `1px solid ${isAttack ? "rgba(239,68,68,0.3)" : "rgba(59,126,246,0.3)"}`,
      boxShadow: "0 12px 40px rgba(0,0,0,0.4)"
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--accent-blue)", letterSpacing: "0.08em" }}>
            Interactive Attack Graph & XAI Flow
          </span>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: "#fff", marginTop: 2 }}>
            Incident Investigation: {threat.attack_type || "Network Anomaly"}
          </h3>
        </div>
        <span style={{
          fontSize: 12, fontWeight: 800, padding: "5px 12px", borderRadius: 20,
          background: isAttack ? "rgba(239,68,68,0.15)" : "rgba(16,185,129,0.15)",
          color: isAttack ? "#ef4444" : "#10b981",
          border: `1px solid ${isAttack ? "rgba(239,68,68,0.3)" : "rgba(16,185,129,0.3)"}`
        }}>
          {isAttack ? "🔴 HIGH RISK" : "✅ ROUTINE TRAFFIC"}
        </span>
      </div>

      {/* Visual Node Graph Canvas */}
      <div style={{
        position: "relative", padding: "30px 20px", background: "rgba(8,14,26,0.8)",
        borderRadius: 14, border: "1px solid var(--border)", marginBottom: 20,
        display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16
      }}>
        {nodes.map((node, i) => {
          const isCurrent = activeStep === i;
          return (
            <div key={node.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                onClick={() => setActiveStep(i)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center",
                  padding: "14px 18px", borderRadius: 12, cursor: "pointer",
                  background: isCurrent ? `${node.color}18` : "rgba(255,255,255,0.02)",
                  border: `2px solid ${isCurrent ? node.color : "var(--border)"}`,
                  boxShadow: isCurrent ? `0 0 20px ${node.color}30` : "none",
                  transition: "all 0.3s transform ease",
                  transform: isCurrent ? "scale(1.05)" : "scale(1)"
                }}
              >
                <span style={{ fontSize: 26, marginBottom: 4 }}>{node.icon}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>{node.title}</span>
                <span style={{ fontSize: 10.5, fontFamily: "monospace", color: "var(--text-muted)", marginTop: 2 }}>{node.sub}</span>
              </div>
              {i < nodes.length - 1 && (
                <div style={{ display: "flex", alignItems: "center", color: isAttack ? "#ef4444" : "var(--accent-blue)", fontSize: 16, fontWeight: 800 }}>
                  ━━►
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Node Inspection Detail Drawer */}
      <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: 12, padding: 18 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 8 }}>
          Node Inspector Details ({nodes[activeStep].title}):
        </div>

        {activeStep === 2 ? (
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", marginBottom: 6 }}>
              🤖 AI Feature Importance & Explanation Breakdown:
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.7 }}>
              {(threat.xai_reasons || ["Packet payload anomalies detected", "Unusual connection frequency"]).map((r, idx) => (
                <li key={idx} style={{ color: "#fff" }}>{r}</li>
              ))}
            </ul>
          </div>
        ) : activeStep === 0 || activeStep === 3 ? (
          <div style={{ fontSize: 12.5, color: "#fff" }}>
            <strong>Host IP:</strong> <span style={{ fontFamily: "monospace" }}>{nodes[activeStep].sub}</span> · <strong>Status:</strong> Active Monitored Host
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: "#fff" }}>
            <strong>Action Engine Status:</strong> {nodes[activeStep].sub} · Ready for analyst confirmation.
          </div>
        )}
      </div>
    </div>
  );
}