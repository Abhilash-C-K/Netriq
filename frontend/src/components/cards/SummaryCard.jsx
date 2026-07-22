import { useEffect, useState } from "react";
import API from "../../services/api";

const CARD_CONFIG = [
  { key: "total_logs", label: "Connections Monitored", icon: "📋", accentColor: "#3b7ef6", tag: "since last reset" },
  { key: "attacks",    label: "High/Critical Flags",  icon: "⚔️", accentColor: "#ef4444", tag: "may include false positives" },
  { key: "normal",     label: "Normal Traffic",       icon: "✅", accentColor: "#10b981", tag: "clean" },
  { key: "critical",   label: "Critical Alerts",      icon: "🔥", accentColor: "#f97316", tag: "immediate action" },
];

function SummaryCard({ label, icon, accentColor, value, tag, loading, error }) {
  return (
    <div style={{
      background: "#111c30",
      border: `1px solid #1e2d45`,
      borderTop: `3px solid ${accentColor}`,
      borderRadius: 14,
      padding: "20px 22px",
      display: "flex",
      flexDirection: "column",
      gap: 10,
      position: "relative",
      transition: "transform 0.2s, box-shadow 0.2s",
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 8px 32px ${accentColor}22`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)";    e.currentTarget.style.boxShadow = "none"; }}
    >
      {/* Label + icon */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#4a637d", textTransform: "uppercase", letterSpacing: "0.07em" }}>
          {label}
        </span>
        <span style={{
          width: 34, height: 34, borderRadius: 9,
          background: `${accentColor}22`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 17,
        }}>{icon}</span>
      </div>

      {/* Number */}
      <div style={{
        fontSize: 48,
        fontWeight: 900,
        lineHeight: 1,
        color: "#ffffff",
        textShadow: `0 0 24px ${accentColor}99`,
        letterSpacing: "-0.03em",
        minHeight: 52,
      }}>
        {loading ? (
          <div style={{ width: 70, height: 40, borderRadius: 8, background: "#1a2840", animation: "pulse 1.5s infinite" }} />
        ) : error ? (
          <span style={{ fontSize: 14, color: "#ef4444" }}>Error</span>
        ) : (
          value ?? 0
        )}
      </div>

      {/* Tag */}
      <div>
        <span style={{
          fontSize: 11, fontWeight: 600,
          padding: "3px 9px", borderRadius: 20,
          background: `${accentColor}18`,
          color: accentColor,
          border: `1px solid ${accentColor}35`,
        }}>
          {tag}
        </span>
      </div>
    </div>
  );
}

export default function SummaryCards({ refreshTrigger }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;

    const load = () => {
      API.get("/dashboard")
        .then((r) => {
          if (!mounted) return;
          setStats(r.data);
          setLoading(false);
          setError(false);
        })
        .catch((err) => {
          if (!mounted) return;
          console.error("Dashboard fetch failed:", err);
          setLoading(false);
          setError(true);
        });
    };

    load();
    const iv = setInterval(load, 5000);   // poll every 5s — stable, not reset by WS messages
    return () => { mounted = false; clearInterval(iv); };
  }, []);  // run once — WebSocket refreshTrigger is no longer needed here

  return (
    <>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gap: 16,
      }}>
        {CARD_CONFIG.map((cfg) => (
          <SummaryCard
            key={cfg.key}
            label={cfg.label}
            icon={cfg.icon}
            accentColor={cfg.accentColor}
            value={stats ? stats[cfg.key] : null}
            tag={cfg.tag}
            loading={loading}
            error={error}
          />
        ))}
      </div>
    </>
  );
}