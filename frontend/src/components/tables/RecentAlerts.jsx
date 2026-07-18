import { useEffect, useState } from "react";
import API from "../../services/api";

const SEVERITY_BADGE = {
  Critical:      "badge-critical",
  High:          "badge-high",
  Medium:        "badge-medium",
  Low:           "badge-low",
  Informational: "badge-info",
  None:          "badge-normal",
};

export default function RecentAlerts({ refreshTrigger, onViewAll }) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    let mounted = true;

    const load = () => {
      API.get("/threats")
        .then((r) => {
          if (!mounted) return;
          setResults(r.data.results || []);
          setLoading(false);
          setError(null);
        })
        .catch((err) => {
          if (!mounted) return;
          console.error("Predict error:", err?.response?.data || err.message);
          setError(`Backend error: ${err?.response?.data?.detail || err.message}`);
          setLoading(false);
        });
    };

    load();
    const iv = setInterval(load, 5000); // stable 5s poll — not reset by WS messages
    return () => { mounted = false; clearInterval(iv); };
  }, []); // run once

  const display = results.slice(0, 8);

  return (
    <div className="card table-card">
      <div className="section-header">
        <div>
          <p className="section-title">Recent Alerts</p>
          <p className="section-sub">Live threat log · auto-refreshes every 3 seconds</p>
        </div>
        <button className="see-all-btn" onClick={onViewAll}>See all →</button>
      </div>

      {loading && (
        <p className="state-msg">Fetching threat data…</p>
      )}

      {error && (
        <p className="state-msg" style={{ color: "var(--accent-red)", lineHeight: 1.6 }}>
          ⚠ {error}
        </p>
      )}

      {!loading && !error && display.length === 0 && (
        <p className="state-msg">No threat records found in log.</p>
      )}

      {!loading && !error && display.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                {["#", "Source IP", "Prediction", "Confidence", "Severity", "Decision"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {display.map((row, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td style={{ fontFamily: "monospace", fontSize: 12, color: "var(--text-primary)" }}>
                    {row.source_ip || "—"}
                  </td>
                  <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>{row.prediction}</td>
                  <td style={{ color: row.confidence >= 80 ? "#10b981" : "#eab308" }}>{row.confidence}%</td>
                  <td>
                    <span className={`badge ${SEVERITY_BADGE[row.severity] ?? "badge-info"}`}>
                      {row.severity}
                    </span>
                  </td>
                  <td style={{ color: "var(--text-secondary)" }}>{row.decision}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}