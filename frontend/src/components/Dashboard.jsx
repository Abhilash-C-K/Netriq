import { useEffect, useState } from "react";
import SummaryCards       from "./cards/SummaryCard";
import ThreatTimeline     from "./charts/ThreatTimeline";
import ThreatDistribution from "./charts/ThreatDistribution";
import AttackTypeChart    from "./charts/AttackTypeChart";
import RecentAlerts       from "./tables/RecentAlerts";
import TopIPs             from "./tables/TopIPs";
import NetworkTraffic     from "./charts/NetworkTraffic";
import API                from "../services/api";

function Dashboard({ refreshTrigger, setActiveView }) {
  const [recommendation, setRecommendation] = useState("AI Engine checking network parameters...");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      API.get("/dashboard")
        .then((r) => {
          if (mounted) {
            setRecommendation(r.data.recommendation || "All systems operating normally.");
            setLoading(false);
          }
        })
        .catch(() => {
          if (mounted) setLoading(false);
        });
    };
    load();
    const iv = setInterval(load, 10000); // poll every 10s — stable
    return () => { mounted = false; clearInterval(iv); };
  }, []); // run once

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Row 1 — Summary Cards */}
      <SummaryCards refreshTrigger={refreshTrigger} />

      {/* Dynamic AI Recommendation Banner */}
      <div className="card" style={{
        padding: "16px 20px",
        background: "rgba(59, 126, 246, 0.04)",
        border: "1px solid rgba(59, 126, 246, 0.2)",
        borderRadius: 12,
        boxShadow: "0 0 16px rgba(59, 126, 246, 0.05)",
        display: "flex",
        alignItems: "center",
        gap: 12
      }}>
        <span style={{ fontSize: 20 }}>🤖</span>
        <div style={{ flex: 1 }}>
          <p style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "var(--accent-blue)",
            margin: 0
          }}>
            AI Threat Analyst
          </p>
          <p style={{
            fontSize: 13,
            fontWeight: 500,
            color: "#fff",
            marginTop: 3,
            lineHeight: 1.4
          }}>
            {loading ? "Analyzing logs..." : recommendation}
          </p>
        </div>
      </div>

      {/* Row 2 — Threat Timeline (wide) */}
      <ThreatTimeline refreshTrigger={refreshTrigger} />

      {/* Row 3 — Severity breakdown + Attack Types */}
      <div className="two-col">
        <ThreatDistribution refreshTrigger={refreshTrigger} />
        <AttackTypeChart refreshTrigger={refreshTrigger} />
      </div>

      {/* Row 4 — Recent Alerts + Top IPs */}
      <div className="two-col">
        <RecentAlerts refreshTrigger={refreshTrigger} onViewAll={() => setActiveView("History")} />
        <TopIPs refreshTrigger={refreshTrigger} />
      </div>

      {/* Row 5 — Network Traffic (full width) */}
      <NetworkTraffic refreshTrigger={refreshTrigger} />

    </div>
  );
}

export default Dashboard;