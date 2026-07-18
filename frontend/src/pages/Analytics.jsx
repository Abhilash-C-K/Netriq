import { useEffect, useState } from "react";
import API from "../services/api";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";

const SEVERITY_COLORS = {
  Critical: "#ef4444",
  High: "#f97316",
  Medium: "#eab308",
  Low: "#3b7ef6",
  Normal: "#10b981"
};

export default function Analytics({ refreshTrigger }) {
  const [summary, setSummary] = useState(null);
  const [severity, setSeverity] = useState(null);
  const [categories, setCategories] = useState(null);
  const [topIps, setTopIps] = useState([]);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = () => {
    Promise.all([
      API.get("/analytics/summary"),
      API.get("/analytics/severity"),
      API.get("/analytics/categories"),
      API.get("/analytics/top-ips"),
      API.get("/analytics/trends")
    ])
      .then(([summaryRes, severityRes, categoriesRes, topIpsRes, trendsRes]) => {
        setSummary(summaryRes.data);
        setSeverity(severityRes.data);
        setCategories(categoriesRes.data);
        setTopIps(topIpsRes.data);
        setTrends(trendsRes.data);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading analytics data:", err);
        setError("Failed to load analytics datasets. Ensure the backend is active.");
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 5000);
    return () => clearInterval(interval);
  }, [refreshTrigger]);

  if (loading) {
    return <div className="state-msg">Processing MongoDB security intelligence...</div>;
  }

  if (error) {
    return (
      <div className="card" style={{ padding: 40, color: "var(--accent-red)", textAlign: "center" }}>
        ⚠️ {error}
      </div>
    );
  }

  // Format severity data for PieChart
  const severityData = severity
    ? Object.entries(severity)
        .map(([name, value]) => ({ name, value }))
        .filter((item) => item.value > 0)
    : [];

  const totalSeverityCount = severityData.reduce((acc, curr) => acc + curr.value, 0) || 1;

  // Format attack types for BarChart
  const attackTypesData = categories
    ? Object.entries(categories)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
    : [];

  const maxAttackTypeCount = attackTypesData[0]?.value || 1;

  // Format Top IPs total count for percentage calculation
  const totalTopIpAttacks = topIps.reduce((acc, curr) => acc + curr.count, 0) || 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Page Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>📈 Security Analytics Dashboard</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Deep-dive analytical metrics, historical patterns, and network traffic anomaly analysis.
          </p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="summary-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
        
        {/* Today's Threats */}
        <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-red)" }}>
          <p style={{ fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
            Today's Threats
          </p>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: "#fff", marginTop: 8 }}>
            {summary?.today_threats ?? 0}
          </h2>
          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Active threat instances today</span>
        </div>

        {/* Weekly Total */}
        <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-orange)" }}>
          <p style={{ fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
            Weekly Threats
          </p>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: "#fff", marginTop: 8 }}>
            {summary?.this_week ?? 0}
          </h2>
          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Threat occurrences this week</span>
        </div>

        {/* Monthly Total */}
        <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-purple)" }}>
          <p style={{ fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
            Monthly Threats
          </p>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: "#fff", marginTop: 8 }}>
            {summary?.this_month ?? 0}
          </h2>
          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Threat occurrences this month</span>
        </div>

        {/* Avg Confidence */}
        <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-cyan)" }}>
          <p style={{ fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
            Avg AI Confidence
          </p>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: "var(--accent-cyan)", marginTop: 8 }}>
            {summary?.avg_confidence ?? 0}%
          </h2>
          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Model prediction reliability</span>
        </div>

        {/* Most Active Device */}
        <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-blue)" }}>
          <p style={{ fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
            Top Target
          </p>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "#fff", marginTop: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {summary?.most_active_device ?? "None"}
          </h2>
          <span style={{ fontSize: 11, color: "var(--text-secondary)", display: "block", marginTop: 4 }}>Most active IP address</span>
        </div>

        {/* Highest Risk Score */}
        <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-yellow)" }}>
          <p style={{ fontSize: 11.5, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>
            Peak Risk Score
          </p>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: "var(--accent-yellow)", marginTop: 8 }}>
            {summary?.highest_risk_score ?? 0}/100
          </h2>
          <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Highest danger rating logged</span>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="charts-row" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
        
        {/* Trend Area Chart */}
        <div className="card" style={{ padding: 20 }}>
          <div className="section-header">
            <div>
              <p className="section-title">Attack Trends (Last 7 Days)</p>
              <p className="section-sub">Dynamic attack patterns over the preceding week</p>
            </div>
          </div>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={trends} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendRed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-red)" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="var(--accent-red)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
                <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    color: "#fff"
                  }}
                  itemStyle={{ color: "var(--accent-red)" }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Attacks"
                  stroke="var(--accent-red)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#trendRed)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Severity Donut Chart */}
        <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column" }}>
          <div className="section-header">
            <div>
              <p className="section-title">Severity Breakdown</p>
              <p className="section-sub">DB security incident severity rates</p>
            </div>
          </div>
          {severityData.length === 0 ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)" }}>
              No severity stats available
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 15, flex: 1, justifyContent: "center" }}>
              <div style={{ width: "100%", height: 130 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={severityData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={60}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {severityData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry.name] || "#fff"} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "var(--bg-card)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        color: "#fff"
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Custom Legend */}
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }}>
                {severityData.map((item) => {
                  const pct = Math.round((item.value / totalSeverityCount) * 100);
                  const color = SEVERITY_COLORS[item.name] || "#fff";
                  return (
                    <div key={item.name} className="legend-item" style={{ display: "flex", alignItems: "center", fontSize: 12 }}>
                      <span className="legend-dot" style={{ background: color, width: 8, height: 8, borderRadius: "50%", marginRight: 8 }} />
                      <span className="legend-label" style={{ color: "var(--text-secondary)", flex: 1 }}>{item.name}</span>
                      <span className="legend-val" style={{ color: "#fff", fontWeight: 700, marginRight: 8 }}>{item.value}</span>
                      <span style={{ color: "var(--text-muted)", fontSize: 10 }}>({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Secondary Row: Attack Types & Top IPs */}
      <div className="two-col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        
        {/* Attack Types Distribution */}
        <div className="card" style={{ padding: 20 }}>
          <div className="section-header">
            <div>
              <p className="section-title">Attack Categories</p>
              <p className="section-sub">Distribution of identified threat classes</p>
            </div>
          </div>
          {attackTypesData.length === 0 ? (
            <div className="state-msg">No threat categories logged in database</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {attackTypesData.map((item) => {
                const pct = Math.round((item.value / maxAttackTypeCount) * 100);
                return (
                  <div key={item.name}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 12.5, color: "var(--text-secondary)", fontWeight: 500 }}>{item.name}</span>
                      <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600 }}>{item.value}</span>
                    </div>
                    <div className="bar-track" style={{ height: 6, background: "rgba(255,255,255,0.03)" }}>
                      <div className="bar-fill" style={{ width: `${pct}%`, background: "linear-gradient(90deg, var(--accent-purple), var(--accent-cyan))" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Attacking Source IPs */}
        <div className="card" style={{ padding: 20 }}>
          <div className="section-header">
            <div>
              <p className="section-title">Top Attacking Source IPs</p>
              <p className="section-sub">IP addresses generating the highest threat counts</p>
            </div>
          </div>
          {topIps.length === 0 ? (
            <div className="state-msg">No attacker IPs identified in database</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {topIps.map((item, idx) => {
                const pct = Math.round((item.count / totalTopIpAttacks) * 100);
                return (
                  <div key={item.ip} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-muted)", width: 14 }}>#{idx + 1}</span>
                        <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 700, color: "#fff" }}>
                          {item.ip}
                        </span>
                      </div>
                      <span style={{ fontSize: 12.5, color: "var(--accent-red)", fontWeight: 700 }}>
                        {item.count} attacks
                      </span>
                    </div>
                    <div className="bar-track" style={{ height: 4, background: "rgba(255,255,255,0.03)" }}>
                      <div className="bar-fill" style={{ width: `${pct}%`, background: "var(--accent-red)" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
