import { useState } from "react";
import API from "../services/api";
import { getDataBadge } from "../utils/dataBadge";

export default function ExplainableAIPanel({ threat, onFeedbackSubmitted }) {
  const [loading, setLoading] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(null);

  if (!threat) {
    return (
      <div className="card" style={{ padding: 28, textAlign: "center", color: "var(--text-muted)", fontSize: 13, borderRadius: 16 }}>
        🤖 Select any active threat or log entry below to view the AI Explanation & Reasoning.
      </div>
    );
  }

  const handleFeedback = (actionType) => {
    setLoading(true);
    API.post("/feedback", {
      threat_id: threat._id || threat.source_ip,
      action: actionType,
      notes: actionType === "FALSE_POSITIVE" ? "Admin marked as false positive" : "Admin confirmed threat"
    })
      .then(() => {
        setFeedbackSent(actionType);
        setLoading(false);
        if (onFeedbackSubmitted) onFeedbackSubmitted();
      })
      .catch((err) => {
        console.error("Feedback submission failed:", err);
        setLoading(false);
      });
  };

  const isAttack = (threat.prediction || "").toLowerCase() === "attack";
  const confidence = threat.confidence || 95;
  const badge = getDataBadge(threat);

  const reasons = threat.xai_reasons || (isAttack ? [
    `High velocity traffic pattern (${threat.packet_size || 64}B payload)`,
    `Deviation from standard baseline on port ${threat.destination_port || threat.dst_port || 80}`,
    "Connection characteristics match known attack profile"
  ] : [
    "Traffic pattern matches normal background network communication",
    "Standard payload size and protocol behavior"
  ]);

  const recommendation = threat.ai_recommendation || (isAttack
    ? `Recommend observing or isolating host ${threat.source_ip}`
    : "No defensive action required. Traffic is safe.");

  return (
    <div className="card" style={{
      padding: "26px 30px",
      border: `1px solid ${isAttack ? "rgba(239,68,68,0.25)" : "rgba(16,185,129,0.2)"}`,
      background: isAttack
        ? "linear-gradient(135deg, rgba(239,68,68,0.05) 0%, rgba(17,28,48,0.95) 100%)"
        : "linear-gradient(135deg, rgba(16,185,129,0.04) 0%, rgba(17,28,48,0.95) 100%)",
      borderRadius: 16,
      boxShadow: "0 8px 32px rgba(0,0,0,0.3)"
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: isAttack ? "rgba(239,68,68,0.12)" : "rgba(16,185,129,0.12)",
            border: `1px solid ${isAttack ? "rgba(239,68,68,0.3)" : "rgba(16,185,129,0.3)"}`,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22
          }}>
            🤖
          </div>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#fff", margin: 0 }}>
              NetrIQ AI Security Analyst Explanation
            </h3>
            <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "3px 0 0 0" }}>
              Target Host: <strong style={{ color: "#fff", fontFamily: "monospace" }}>{threat.source_ip}</strong> · Protocol: {threat.protocol || "TCP"}
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {/* Data Authenticity Badge */}
          <span style={{
            fontSize: 10, fontWeight: 800, padding: "4px 10px", borderRadius: 4,
            background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`
          }}>
            {badge.label}
          </span>
          <span style={{
            fontSize: 12, fontWeight: 800, padding: "5px 12px", borderRadius: 20,
            background: isAttack ? "rgba(239,68,68,0.15)" : "rgba(16,185,129,0.15)",
            color: isAttack ? "#ef4444" : "#10b981",
            border: `1px solid ${isAttack ? "rgba(239,68,68,0.3)" : "rgba(16,185,129,0.3)"}`
          }}>
            {confidence}% AI Confidence
          </span>
        </div>
      </div>

      {/* WHY AI DETECTED THIS */}
      <div style={{ background: "rgba(10,18,32,0.6)", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 20px", marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.06em", marginBottom: 10 }}>
          ❓ WHY DID THE AI REACH THIS DECISION?
        </div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-primary)", lineHeight: 1.8 }}>
          {reasons.map((reason, idx) => (
            <li key={idx}>{reason}</li>
          ))}
        </ul>
      </div>

      {/* AI RECOMMENDATION */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, background: "rgba(59,126,246,0.06)", border: "1px solid rgba(59,126,246,0.2)", borderRadius: 12, padding: "16px 20px", marginBottom: 20 }}>
        <span style={{ fontSize: 24 }}>💡</span>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--accent-blue)", letterSpacing: "0.05em" }}>
            AI Assistant Recommendation
          </div>
          <p style={{ fontSize: 13, fontWeight: 500, color: "#fff", margin: "4px 0 0 0", lineHeight: 1.4 }}>
            {recommendation}
          </p>
        </div>
      </div>

      {/* ADMIN HUMAN-IN-LOOP DECISION BUTTONS */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, borderTop: "1px solid var(--border)", paddingTop: 18 }}>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-muted)" }}>
          👤 Human Analyst Verification:
        </span>
        <div style={{ display: "flex", gap: 12 }}>
          {feedbackSent === "FALSE_POSITIVE" ? (
            <span style={{ fontSize: 12.5, color: "var(--accent-green)", fontWeight: 700 }}>
              ✅ Marked as False Positive (Whitelisted)
            </span>
          ) : feedbackSent === "CONFIRM_THREAT" ? (
            <span style={{ fontSize: 12.5, color: "var(--accent-red)", fontWeight: 700 }}>
              ✅ Confirmed Threat Recorded
            </span>
          ) : (
            <>
              <button
                disabled={loading}
                onClick={() => handleFeedback("FALSE_POSITIVE")}
                style={{
                  padding: "9px 18px", borderRadius: 8, border: "1px solid var(--border)",
                  background: "rgba(255,255,255,0.03)", color: "var(--text-secondary)",
                  fontSize: 12.5, fontWeight: 600, cursor: "pointer", transition: "all 0.2s"
                }}
              >
                👎 Mark False Positive
              </button>
              <button
                disabled={loading}
                onClick={() => handleFeedback("CONFIRM_THREAT")}
                style={{
                  padding: "9px 18px", borderRadius: 8, border: "1px solid rgba(239,68,68,0.4)",
                  background: "rgba(239,68,68,0.15)", color: "#ef4444",
                  fontSize: 12.5, fontWeight: 700, cursor: "pointer", transition: "all 0.2s"
                }}
              >
                👍 Confirm Threat
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}