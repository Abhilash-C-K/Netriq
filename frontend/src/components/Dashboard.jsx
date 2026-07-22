import { useEffect, useState } from "react";
import SummaryCards       from "./cards/SummaryCard";
import ThreatTimeline     from "./charts/ThreatTimeline";
import ThreatDistribution from "./charts/ThreatDistribution";
import AttackTypeChart    from "./charts/AttackTypeChart";
import RecentAlerts       from "./tables/RecentAlerts";
import TopIPs             from "./tables/TopIPs";
import NetworkTraffic     from "./charts/NetworkTraffic";
import ExplainableAIPanel from "./ExplainableAIPanel";
import API                from "../services/api";

function Dashboard({ refreshTrigger, setActiveView }) {
  const [stats, setStats] = useState(null);
  const [threats, setThreats] = useState([]);
  const [selectedThreat, setSelectedThreat] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    API.get("/dashboard")
      .then((r) => { setStats(r.data); setLoading(false); })
      .catch(() => setLoading(false));

    API.get("/threats")
      .then((r) => {
        const raw = r.data.results || [];
        setThreats(raw);
        if (raw.length > 0 && !selectedThreat) {
          setSelectedThreat(raw[0]);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
    const iv = setInterval(loadData, 8000);
    return () => clearInterval(iv);
  }, []);

  const critical = stats?.critical || 0;
  const attacks = stats?.attacks || 0;
  const total = stats?.total_logs || 0;

  const isAllClear = !loading && critical === 0 && attacks === 0;
  const hasCritical = !loading && critical > 0;
  const statusIcon = loading ? "🔄" : hasCritical ? "🔴" : attacks > 0 ? "⚠️" : "✅";
  const statusColor = hasCritical ? "#ef4444" : attacks > 0 ? "#eab308" : "#10b981";
  const statusBg = hasCritical ? "rgba(239,68,68,0.06)" : attacks > 0 ? "rgba(234,179,8,0.05)" : "rgba(16,185,129,0.06)";
  const statusBorder = hasCritical ? "rgba(239,68,68,0.25)" : attacks > 0 ? "rgba(234,179,8,0.2)" : "rgba(16,185,129,0.2)";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>

      {/* ── SPACIOUS STATUS HERO BANNER ── */}
      <div style={{
        padding: "26px 32px", borderRadius: 16, display: "flex", alignItems: "center", gap: 24,
        background: statusBg, border: `1px solid ${statusBorder}`,
        boxShadow: "0 8px 32px rgba(0,0,0,0.25)", transition: "all 0.4s", flexWrap: "wrap"
      }}>
        <span style={{ fontSize: 48, lineHeight: 1 }}>{statusIcon}</span>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div style={{ fontSize: 19, fontWeight: 800, color: statusColor, lineHeight: 1.2 }}>
            {loading
              ? "Analyzing your network traffic…"
              : hasCritical
                ? `${critical} Critical Alert${critical > 1 ? "s" : ""} - Action Required`
                : attacks > 0
                  ? `${attacks} Activity Logs Flagged (Routine Background)`
                  : "All Clear — Your Network Is Operating Normally"}
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6 }}>
            {loading
              ? "Connecting to live sniffer socket…"
              : isAllClear
                ? `${total.toLocaleString()} connections monitored · No threats detected. All systems operating within normal parameters.`
                : `${total.toLocaleString()} connections monitored · ${attacks} routine background flags · AI assistant actively monitoring.`}
          </div>
        </div>
        <div>
          <button
            onClick={() => setActiveView("Threats")}
            style={{
              padding: "11px 22px", borderRadius: 10, border: `1px solid ${statusColor}`,
              background: "transparent", color: statusColor,
              fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
              transition: "all 0.2s"
            }}
          >
            View Threat Center →
          </button>
        </div>
      </div>

      {/* ── SUMMARY METRIC CARDS ── */}
      <SummaryCards refreshTrigger={refreshTrigger} />

      {/* ── NETRIQ AI SECURITY ANALYST EXPLAINABLE AI PANEL ── */}
      <ExplainableAIPanel
        threat={selectedThreat || (threats.length > 0 ? threats[0] : null)}
        onFeedbackSubmitted={loadData}
      />

      {/* ── THREAT TIMELINE CHART ── */}
      <ThreatTimeline refreshTrigger={refreshTrigger} />

      {/* ── SEVERITY & ATTACK TYPE CHARTS ── */}
      <div className="two-col" style={{ gap: 24 }}>
        <ThreatDistribution refreshTrigger={refreshTrigger} />
        <AttackTypeChart refreshTrigger={refreshTrigger} />
      </div>

      {/* ── RECENT ACTIVITY LOGS & TOP HOSTS ── */}
      <div className="two-col" style={{ gap: 24 }}>
        <RecentAlerts refreshTrigger={refreshTrigger} onViewAll={() => setActiveView("History")} />
        <TopIPs refreshTrigger={refreshTrigger} />
      </div>

      {/* ── NETWORK TRAFFIC VOLUME ── */}
      <NetworkTraffic refreshTrigger={refreshTrigger} />

    </div>
  );
}

export default Dashboard;