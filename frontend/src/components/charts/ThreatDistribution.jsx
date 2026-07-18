import { useEffect, useState } from "react";
import API from "../../services/api";

export default function ThreatDistribution({ refreshTrigger }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      API.get("/dashboard")
        .then((r) => { if (mounted) { setStats(r.data); setError(false); } })
        .catch(() => { if (mounted) setError(true); });
    };
    load();
    const iv = setInterval(load, 3000);
    return () => { mounted = false; clearInterval(iv); };
  }, [refreshTrigger]);

  const total = stats ? (stats.total_logs || 1) : 1;
  const bars = stats ? [
    { label: "Normal",   value: stats.normal   || 0, color: "#10b981" },
    { label: "Attacks",  value: stats.attacks  || 0, color: "#ef4444" },
    { label: "Critical", value: stats.critical || 0, color: "#f97316" },
  ] : [];

  // SVG Donut
  const SIZE = 110, STROKE = 20, R = (SIZE - STROKE) / 2;
  const CIRC = 2 * Math.PI * R;
  const CX = SIZE / 2, CY = SIZE / 2;
  let cumulative = 0;

  return (
    <div className="card chart-card">
      <div className="section-header">
        <div>
          <p className="section-title">Severity Breakdown</p>
          <p className="section-sub">Live · updates every 3s</p>
        </div>
      </div>

      {error && <p className="state-msg" style={{ color: "#ef4444" }}>Backend unreachable</p>}
      {!error && !stats && <p className="state-msg">Loading…</p>}

      {stats && (
        <>
          {/* Bar chart */}
          <div style={{ marginBottom: 20 }}>
            {bars.map((b) => {
              const pct = Math.round((b.value / total) * 100);
              return (
                <div key={b.label} style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 5 }}>
                    <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{b.label}</span>
                    <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                      <span style={{ fontSize: 20, fontWeight: 800, color: "#fff", textShadow: `0 0 12px ${b.color}88` }}>
                        {b.value}
                      </span>
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{pct}%</span>
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%`, background: b.color }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Donut + legend */}
          <div className="donut-wrap">
            <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ flexShrink: 0 }}>
              <circle cx={CX} cy={CY} r={R} fill="none" stroke="#0d1526" strokeWidth={STROKE} />
              {bars.map((seg) => {
                const pct  = seg.value / total;
                const dash = pct * CIRC;
                const gap  = CIRC - dash;
                const off  = CIRC * 0.25 - cumulative * CIRC;
                cumulative += pct;
                return (
                  <circle key={seg.label} cx={CX} cy={CY} r={R}
                    fill="none" stroke={seg.color} strokeWidth={STROKE}
                    strokeDasharray={`${dash} ${gap}`} strokeDashoffset={off}
                    style={{ transition: "stroke-dasharray 0.6s ease" }}
                  />
                );
              })}
              <text x={CX} y={CY - 4}  textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">{total}</text>
              <text x={CX} y={CY + 10} textAnchor="middle" fontSize="8"  fill="#4a637d">TOTAL</text>
            </svg>

            <div className="donut-legend">
              {bars.map((b) => (
                <div key={b.label} className="legend-item">
                  <span className="legend-dot" style={{ background: b.color }} />
                  <span className="legend-label">{b.label}</span>
                  <span className="legend-val" style={{ color: "#fff", fontWeight: 700 }}>{b.value}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
