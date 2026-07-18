import { useEffect, useState } from "react";
import API from "../../services/api";

/* Build a time-series from dashboard data with polling history */
const HISTORY_SIZE = 30;

function makePoint(normal, attacks) {
  return { normal: normal || 0, attacks: attacks || 0, t: Date.now() };
}

function makePath(pts, key, W, H, maxVal) {
  if (pts.length < 2) return "";
  return pts
    .map((p, i) => {
      const x = (i / (pts.length - 1)) * W;
      const y = H - (p[key] / (maxVal || 1)) * (H - 8);
      return `${x},${y}`;
    })
    .join(" ");
}

export default function ThreatTimeline({ refreshTrigger }) {
  const [history, setHistory] = useState([]);
  const [error, setError]     = useState(false);
  const W = 600, H = 130;

  useEffect(() => {
    let mounted = true;

    const load = () => {
      API.get("/dashboard")
        .then((r) => {
          if (!mounted) return;
          setError(false);
          setHistory((prev) => {
            const next = [...prev, makePoint(r.data.normal, r.data.attacks)];
            return next.slice(-HISTORY_SIZE);   // keep last 30 points
          });
        })
        .catch(() => {
          if (!mounted) return;
          setError(true);
        });
    };

    load();
    const iv = setInterval(load, 3000);   // new point every 3s
    return () => { mounted = false; clearInterval(iv); };
  }, [refreshTrigger]);

  const maxVal = Math.max(...history.map(p => Math.max(p.normal, p.attacks)), 1);
  const nPath  = makePath(history, "normal",  W, H, maxVal);
  const aPath  = makePath(history, "attacks", W, H, maxVal);

  const latestNormal  = history[history.length - 1]?.normal  ?? 0;
  const latestAttacks = history[history.length - 1]?.attacks ?? 0;

  return (
    <div className="card chart-card">
      <div className="section-header">
        <div>
          <p className="section-title">Threat Timeline</p>
          <p className="section-sub">
            Live · updates every 3s · {history.length} data points
          </p>
        </div>
        <div style={{ display: "flex", gap: 20, fontSize: 12 }}>
          <span style={{ color: "var(--text-muted)" }}>
            <span style={{ color: "#10b981", fontWeight: 700 }}>● {latestNormal}</span>
            &nbsp;Normal
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            <span style={{ color: "#ef4444", fontWeight: 700 }}>● {latestAttacks}</span>
            &nbsp;Attacks
          </span>
        </div>
      </div>

      {error ? (
        <div className="state-msg" style={{ color: "#ef4444" }}>
          Cannot reach backend. Is it running on port 8000?
        </div>
      ) : history.length < 2 ? (
        <div className="state-msg">Collecting live data… ({history.length} / 2 points)</div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="svg-chart"
            style={{ height: H, display: "block" }}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="tl-gn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0"  />
              </linearGradient>
              <linearGradient id="tl-ga" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.3"  />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0"  />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1={0} y1={H * f} x2={W} y2={H * f}
                stroke="#1e2d45" strokeWidth={1} strokeDasharray="4,4" />
            ))}

            {/* Normal area */}
            <polygon points={`0,${H} ${nPath} ${W},${H}`} fill="url(#tl-gn)" />
            <polyline points={nPath} fill="none" stroke="#10b981"
              strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

            {/* Attack area */}
            <polygon points={`0,${H} ${aPath} ${W},${H}`} fill="url(#tl-ga)" />
            <polyline points={aPath} fill="none" stroke="#ef4444"
              strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

            {/* Latest value dots */}
            {history.length >= 2 && (() => {
              const lx = W;
              const ly_n = H - (latestNormal  / maxVal) * (H - 8);
              const ly_a = H - (latestAttacks / maxVal) * (H - 8);
              return (
                <>
                  <circle cx={lx} cy={ly_n} r={4} fill="#10b981" />
                  <circle cx={lx} cy={ly_a} r={4} fill="#ef4444" />
                </>
              );
            })()}
          </svg>

          {/* Y-axis labels */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            {Array.from({ length: 6 }, (_, i) => {
              const idx = Math.round((i / 5) * (history.length - 1));
              const ts  = new Date(history[idx]?.t ?? Date.now());
              return (
                <span key={i} style={{ fontSize: 10, color: "var(--text-muted)" }}>
                  {ts.getHours().toString().padStart(2,"0")}:{ts.getMinutes().toString().padStart(2,"0")}:{ts.getSeconds().toString().padStart(2,"0")}
                </span>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
