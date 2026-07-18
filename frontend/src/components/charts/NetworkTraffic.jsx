import { useEffect, useState } from "react";
import API from "../../services/api";

/* Rolling window for animated chart — keeps last N real data points */
const WINDOW = 40;

export default function NetworkTraffic({ refreshTrigger }) {
  const [series, setSeries]   = useState([]);
  const [error, setError]     = useState(false);
  const [rawData, setRawData] = useState([]);

  // Fetch real traffic data, build rolling window
  useEffect(() => {
    let mounted = true;

    const load = () => {
      API.get("/traffic")
        .then((r) => {
          if (!mounted) return;
          const pts = r.data.series || [];
          if (pts.length > 0) {
            setRawData(pts);
            setSeries(pts.slice(-WINDOW));
            setError(false);
          }
        })
        .catch(() => {
          if (mounted) setError(true);
        });
    };

    load();
    const iv = setInterval(load, 3000);
    return () => { mounted = false; clearInterval(iv); };
  }, [refreshTrigger]);

  const W = 900, H = 110;
  const N = series.length;

  function normalize(arr) {
    const max = Math.max(...arr, 1);
    return arr.map((v) => (v / max) * 100);
  }

  const bytesArr   = series.map((r) => r.bytes_per_sec);
  const packetsArr = series.map((r) => r.packets_per_sec);
  const bytesNorm   = normalize(bytesArr);
  const packetsNorm = normalize(packetsArr);

  function makePath(arr) {
    if (arr.length < 2) return "";
    return arr.map((v, i) => `${(i / (arr.length - 1)) * W},${H - (v / 100) * H}`).join(" ");
  }

  const threatSpikes = series.map((r, i) => ({ i, isThreat: r.is_threat })).filter(p => p.isThreat);

  const latestBytes   = bytesArr[N - 1]   ?? 0;
  const latestPackets = packetsArr[N - 1] ?? 0;
  const threatCount   = series.filter(r => r.is_threat).length;

  const COLORS = { bytes: "#3b7ef6", packets: "#00c8e0", threats: "#ef4444" };

  const statItems = [
    { key: "bytes",   label: "Bytes/sec",    val: latestBytes.toLocaleString(),   unit: "B/s"     },
    { key: "packets", label: "Packets/sec",  val: latestPackets.toLocaleString(), unit: "pkt/s"   },
    { key: "threats", label: "Threat Events",val: threatCount.toString(),          unit: "in logs" },
  ];

  return (
    <div className="card traffic-card">
      <div className="section-header">
        <div>
          <p className="section-title">Network Traffic</p>
          <p className="section-sub">
            {error
              ? "Backend unreachable"
              : `Real data · ${rawData.length} log entries · live`}
          </p>
        </div>

        <div style={{ display: "flex", gap: 24 }}>
          {statItems.map((l) => (
            <div key={l.key} style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 5, justifyContent: "flex-end" }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: COLORS[l.key], display: "inline-block" }} />
                {l.label}
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#fff", textShadow: `0 0 16px ${COLORS[l.key]}88` }}>
                {l.val}
                <span style={{ fontSize: 10, fontWeight: 400, color: "var(--text-muted)", marginLeft: 3 }}>{l.unit}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {error ? (
        <div className="state-msg" style={{ color: "#ef4444" }}>
          ⚠ Cannot reach backend — is it running on port 8000?
        </div>
      ) : series.length < 2 ? (
        <div className="state-msg">Loading traffic data from logs…</div>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="svg-chart"
            style={{ height: H, display: "block" }} preserveAspectRatio="none">
            <defs>
              {Object.entries(COLORS).map(([key, color]) => (
                <linearGradient key={key} id={`nt-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor={color} stopOpacity="0.25" />
                  <stop offset="100%" stopColor={color} stopOpacity="0"    />
                </linearGradient>
              ))}
            </defs>

            {[25, 50, 75].map((y) => (
              <line key={y} x1={0} y1={H * y / 100} x2={W} y2={H * y / 100}
                stroke="#1e2d45" strokeWidth={1} strokeDasharray="4,6" />
            ))}

            {/* Threat spikes */}
            {threatSpikes.map(({ i }) => (
              <line key={i}
                x1={(i / (N - 1)) * W} y1={0}
                x2={(i / (N - 1)) * W} y2={H}
                stroke="#ef4444" strokeWidth={1.5} strokeOpacity={0.4}
              />
            ))}

            {/* Bytes/sec */}
            {bytesNorm.length > 1 && (() => {
              const p = makePath(bytesNorm);
              return <g>
                <polygon points={`0,${H} ${p} ${W},${H}`} fill="url(#nt-bytes)" />
                <polyline points={p} fill="none" stroke={COLORS.bytes} strokeWidth={2.5}
                  strokeLinejoin="round" strokeLinecap="round" />
              </g>;
            })()}

            {/* Packets/sec */}
            {packetsNorm.length > 1 && (() => {
              const p = makePath(packetsNorm);
              return <g>
                <polygon points={`0,${H} ${p} ${W},${H}`} fill="url(#nt-packets)" />
                <polyline points={p} fill="none" stroke={COLORS.packets} strokeWidth={2}
                  strokeLinejoin="round" strokeLinecap="round" />
              </g>;
            })()}
          </svg>

          {/* X-axis timestamps */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const idx = Math.min(Math.round(f * (series.length - 1)), series.length - 1);
              const ts  = series[idx]?.timestamp ?? "";
              const time = ts.includes(" ") ? ts.split(" ")[1] : ts;
              return <span key={f} style={{ fontSize: 10, color: "var(--text-muted)" }}>{time}</span>;
            })}
          </div>
        </>
      )}
    </div>
  );
}
