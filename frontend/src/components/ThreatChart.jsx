import { useEffect, useState } from "react";
import API from "../services/api";


function ThreatChart() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get("/dashboard")
      .then((res) => {
        setStats(res.data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={styles.container}>
        <h2 style={styles.title}>📊 Threat Overview</h2>
        <p style={{ color: "#94a3b8" }}>Loading chart data...</p>
      </div>
    );
  }

  if (!stats) return null;

  const total = stats.total_logs || 1;
  const bars = [
    { label: "Normal", value: stats.normal, color: "#22c55e" },
    { label: "Attacks", value: stats.attacks, color: "#ef4444" },
    { label: "Critical", value: stats.critical, color: "#f97316" },
  ];

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>📊 Threat Overview</h2>
      <div style={styles.chartArea}>
        {bars.map((bar) => {
          const pct = Math.round((bar.value / total) * 100);
          return (
            <div key={bar.label} style={styles.barRow}>
              <span style={styles.barLabel}>{bar.label}</span>
              <div style={styles.barTrack}>
                <div
                  style={{
                    ...styles.barFill,
                    width: `${pct}%`,
                    background: bar.color,
                  }}
                />
              </div>
              <span style={{ ...styles.barValue, color: bar.color }}>
                {bar.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  container: {
    background: "#1e293b",
    borderRadius: "12px",
    padding: "24px",
    marginTop: "24px",
  },
  title: {
    margin: "0 0 20px 0",
    color: "#f1f5f9",
    fontSize: "18px",
  },
  chartArea: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  barRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  barLabel: {
    width: "80px",
    color: "#94a3b8",
    fontSize: "14px",
    flexShrink: 0,
  },
  barTrack: {
    flex: 1,
    background: "#0f172a",
    borderRadius: "6px",
    height: "18px",
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: "6px",
    transition: "width 0.6s ease",
    minWidth: "4px",
  },
  barValue: {
    width: "110px",
    fontSize: "13px",
    textAlign: "right",
    flexShrink: 0,
  },
};

export default ThreatChart;
