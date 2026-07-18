import { useEffect, useState } from "react";
import API from "../../services/api";

const COLORS = {
  "HTTP Flood":    "#ef4444",
  "SYN Flood":     "#f97316",
  "Brute Force":   "#eab308",
  "Port Scan":     "#7c3aed",
  "Telnet Scan":   "#3b7ef6",
  "SMTP Spam":     "#ec4899",
  "None":          "#10b981",
  "Normal":        "#10b981",
  "Other":         "#6b7280",
};

function getColor(label) {
  return COLORS[label] || COLORS["Other"];
}

function formatAttackTypes(map) {
  const dataMap = map || {};
  const total = Object.values(dataMap).reduce((s, v) => s + v, 0) || 1;

  return Object.entries(dataMap)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / total) * 100),
      color: getColor(label),
    }));
}

export default function AttackTypeChart({ refreshTrigger }) {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      API.get("/analytics/categories")
        .then((r) => {
          setTypes(formatAttackTypes(r.data));
          setLoading(false);
        })
        .catch(() => setLoading(false));
    };
    load();
    const iv = setInterval(load, 5000);
    return () => clearInterval(iv);
  }, [refreshTrigger]);

  return (
    <div className="card chart-card">
      <div className="section-header">
        <div>
          <p className="section-title">Attack Types</p>
          <p className="section-sub">From your actual logs · live</p>
        </div>
      </div>

      {loading && <p className="state-msg">Loading…</p>}

      {!loading && types.length === 0 && (
        <p className="state-msg">No attack types detected in current logs.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {types.map((a) => (
          <div key={a.label}>
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "baseline", marginBottom: 5
            }}>
              <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{a.label}</span>
              <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: a.color }}>{a.count}</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{a.pct}%</span>
              </span>
            </div>
            <div className="bar-track" style={{ height: 6 }}>
              <div
                className="bar-fill"
                style={{ width: `${a.pct}%`, background: a.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
