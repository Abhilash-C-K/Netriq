import { useEffect, useState } from "react";
import API from "../../services/api";
import { getDeviceName, getTrafficLabel, getSeverityLabel } from "../../utils/trafficLabel";
import { getDataBadge } from "../../utils/dataBadge";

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
          setError("Backend error: " + (err?.response?.data?.detail || err.message));
          setLoading(false);
        });
    };

    load();
    const iv = setInterval(load, 5000);
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  const display = results.slice(0, 8);

  return (
    <div className="card table-card" style={{ borderRadius: 16 }}>
      <div className="section-header">
        <div>
          <p className="section-title">Recent Activity Logs</p>
          <p className="section-sub">Human-readable log feed · data authenticity verified</p>
        </div>
        <button className="see-all-btn" onClick={onViewAll}>see all ↗</button>
      </div>

      {loading && <p className="state-msg">Fetching network activity logs…</p>}

      {error && (
        <p className="state-msg" style={{ color: "var(--accent-red)", lineHeight: 1.6 }}>
          ⚠ {error}
        </p>
      )}

      {!loading && !error && display.length === 0 && (
        <p className="state-msg">No log records found.</p>
      )}

      {!loading && !error && display.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>#</th>
                <th>Connected Device</th>
                <th>Log Activity Type</th>
                <th>Data Source Authenticity</th>
                <th>Status / Significance</th>
              </tr>
            </thead>
            <tbody>
              {display.map((row, i) => {
                const deviceName = getDeviceName(row.source_ip);
                const trafficInfo = getTrafficLabel(row);
                const sevInfo = getSeverityLabel(row.severity, row.prediction);
                const badge = getDataBadge(row);

                return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontWeight: 700, color: "#fff", fontSize: 12.5 }}>
                          {deviceName}
                        </span>
                        <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                          {row.source_ip || "—"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: "#fff" }}>
                          {trafficInfo.icon} {trafficInfo.title}
                        </span>
                        <span style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                          {trafficInfo.description}
                        </span>
                      </div>
                    </td>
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
                        background: sevInfo.bg, color: sevInfo.color, border: `1px solid ${sevInfo.color}35`
                      }}>
                        {sevInfo.icon} {sevInfo.text}
                      </span>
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