import { useState, useEffect } from "react";
import API from "../../services/api";

export default function AIPerformance({ refreshTrigger }) {
  const [perf, setPerf] = useState(null);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    Promise.all([
      API.get("/ai/performance"),
      API.get("/feedback")
    ])
      .then(([perfRes, feedRes]) => {
        setPerf(perfRes.data);
        setFeedback(feedRes.data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    const iv = setInterval(loadData, 10000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (refreshTrigger) loadData();
  }, [refreshTrigger]);

  const getAccuracyColor = (acc) => {
    if (acc >= 95) return "var(--accent-green)";
    if (acc >= 85) return "var(--accent-orange)";
    return "var(--accent-red)";
  };

  const getFeedbackBadge = (type) => {
    const styles = {
      Correct: { bg: "rgba(16,185,129,0.15)", border: "var(--accent-green)", color: "var(--accent-green)", label: "✅ Correct" },
      "False Positive": { bg: "rgba(251,191,36,0.15)", border: "var(--accent-orange)", color: "var(--accent-orange)", label: "⚠️ False Positive" },
      "False Negative": { bg: "rgba(239,68,68,0.15)", border: "var(--accent-red)", color: "var(--accent-red)", label: "🔴 False Negative" },
    };
    const s = styles[type] || { bg: "rgba(255,255,255,0.05)", border: "#333", color: "#aaa", label: type };
    return (
      <span style={{
        background: s.bg,
        border: `1px solid ${s.border}`,
        color: s.color,
        padding: "2px 10px",
        borderRadius: 12,
        fontSize: 11,
        fontWeight: 700
      }}>
        {s.label}
      </span>
    );
  };

  const maxBar = perf ? Math.max(...(perf.daily_confidence || []).map(d => d.avg_confidence), 1) : 100;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>🧠 AI Performance & Feedback</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Live accuracy metrics derived from analyst decisions and AI agreement tracking.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="state-msg">Computing AI performance metrics...</div>
      ) : (
        <>
          {/* KPI Metric Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 14 }}>
            {/* Accuracy */}
            <div className="card" style={{ padding: 20, borderTop: `3px solid ${getAccuracyColor(perf?.accuracy ?? 100)}`, textAlign: "center" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>AI Accuracy</p>
              <h2 style={{ fontSize: 34, fontWeight: 800, color: getAccuracyColor(perf?.accuracy ?? 100), marginTop: 6 }}>
                {perf?.accuracy ?? "—"}%
              </h2>
              <p style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>{perf?.correct ?? 0} correct decisions</p>
            </div>

            {/* Avg Confidence */}
            <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-cyan)", textAlign: "center" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>Avg Confidence</p>
              <h2 style={{ fontSize: 34, fontWeight: 800, color: "var(--accent-cyan)", marginTop: 6 }}>
                {perf?.avg_confidence ?? "—"}%
              </h2>
              <p style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>across {perf?.total_feedback ?? 0} decisions</p>
            </div>

            {/* False Positives */}
            <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-orange)", textAlign: "center" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>False Positives</p>
              <h2 style={{ fontSize: 34, fontWeight: 800, color: "var(--accent-orange)", marginTop: 6 }}>
                {perf?.false_positives ?? 0}
              </h2>
              <p style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>AI said Attack, Analyst disagreed</p>
            </div>

            {/* False Negatives */}
            <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-red)", textAlign: "center" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>False Negatives</p>
              <h2 style={{ fontSize: 34, fontWeight: 800, color: "var(--accent-red)", marginTop: 6 }}>
                {perf?.false_negatives ?? 0}
              </h2>
              <p style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>AI missed, Analyst blocked</p>
            </div>

            {/* Human Corrections */}
            <div className="card" style={{ padding: 20, borderTop: "3px solid var(--accent-purple, #a855f7)", textAlign: "center" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>Human Corrections</p>
              <h2 style={{ fontSize: 34, fontWeight: 800, color: "var(--accent-purple, #a855f7)", marginTop: 6 }}>
                {perf?.human_corrections ?? 0}
              </h2>
              <p style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>Total analyst overrides</p>
            </div>
          </div>

          {/* 7-Day Confidence Trend */}
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginBottom: 16 }}>
              📈 7-Day Average AI Confidence Trend
            </h3>
            {(perf?.daily_confidence || []).every(d => d.avg_confidence === 0) ? (
              <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                No confidence data available yet. Confidence trends will appear as analysts review threats.
              </p>
            ) : (
              <div style={{ display: "flex", alignItems: "flex-end", gap: 12, height: 120 }}>
                {(perf?.daily_confidence || []).map((d, i) => (
                  <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 10, color: "var(--accent-cyan)", fontWeight: 700 }}>
                      {d.avg_confidence > 0 ? `${d.avg_confidence}%` : ""}
                    </span>
                    <div style={{
                      width: "100%",
                      height: d.avg_confidence > 0 ? `${(d.avg_confidence / maxBar) * 80}px` : "4px",
                      background: d.avg_confidence > 0
                        ? "linear-gradient(180deg, var(--accent-cyan), rgba(6,182,212,0.3))"
                        : "rgba(255,255,255,0.05)",
                      borderRadius: "4px 4px 0 0",
                      transition: "height 0.4s ease",
                      minHeight: 4
                    }} />
                    <span style={{ fontSize: 10, color: "var(--text-muted)" }}>{d.day}</span>
                    {d.count > 0 && (
                      <span style={{ fontSize: 9, color: "var(--text-muted)" }}>{d.count}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Feedback Log Table */}
          <div className="card table-card" style={{ padding: 20 }}>
            <div style={{ marginBottom: 14 }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>📋 Analyst Feedback Log</h3>
              <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                Complete retraining dataset. Every analyst action recorded here can be used to improve the AI model offline.
              </p>
            </div>

            {feedback.length === 0 ? (
              <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                No feedback recorded yet. Feedback is automatically collected when analysts block, quarantine, or verify threats.
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Source IP</th>
                    <th>AI Prediction</th>
                    <th>Confidence</th>
                    <th>Analyst Action</th>
                    <th>Feedback</th>
                    <th>Analyst</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {feedback.map((f, i) => (
                    <tr key={i}>
                      <td style={{ fontFamily: "monospace", color: "#fff", fontWeight: 600 }}>
                        {f.source_ip || "—"}
                      </td>
                      <td>
                        <span className={f.ai_prediction?.toLowerCase() === "attack" ? "badge badge-critical" : "badge badge-safe"}>
                          {f.ai_prediction}
                        </span>
                      </td>
                      <td style={{ color: "var(--accent-cyan)" }}>{f.confidence?.toFixed(1)}%</td>
                      <td style={{ fontSize: 12 }}>{f.analyst_action}</td>
                      <td>{getFeedbackBadge(f.feedback)}</td>
                      <td style={{ color: "var(--text-secondary)", fontSize: 12 }}>{f.analyst}</td>
                      <td style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {f.timestamp ? new Date(f.timestamp).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
