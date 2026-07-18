import { useEffect, useState } from "react";
import API from "../services/api";

const SEVERITY_COLOR = {
  Critical: "#ef4444",
  High: "#f97316",
  Medium: "#eab308",
  Low: "#3b82f6",
  Informational: "#6b7280",
  None: "#22c55e",
};

function ThreatTable() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

 useEffect(() => {

  const loadThreats = () => {
    API.post("/predict", { file_name: "incoming-logs/network_log.csv" })
      .then((res) => {
        setResults(res.data.results || []);
        setLoading(false);
      })
      .catch(() => {
        setError("Could not load threat data. Is the backend running?");
        setLoading(false);
      });
  };

  loadThreats();

  const interval = setInterval(loadThreats, 5000);

  return () => clearInterval(interval);

}, []);

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>🛡️ Threat Log Table</h2>

      {loading && <p style={styles.msg}>Loading threat data...</p>}
      {error && <p style={{ ...styles.msg, color: "#ef4444" }}>{error}</p>}

      {!loading && !error && results.length === 0 && (
        <p style={styles.msg}>No threat records found.</p>
      )}

      {!loading && !error && results.length > 0 && (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                {["#", "Prediction", "Confidence", "Severity", "Action", "Decision", "Response"].map(
                  (h) => (
                    <th key={h} style={styles.th}>
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {results.map((row, i) => (
                <tr
                  key={i}
                  style={{
                    ...styles.tr,
                    background: i % 2 === 0 ? "#1e293b" : "#0f172a",
                  }}
                >
                  <td style={styles.td}>{i + 1}</td>
                  <td style={styles.td}>{row.prediction}</td>
                  <td style={styles.td}>{row.confidence}%</td>
                  <td style={styles.td}>
                    <span
                      style={{
                        ...styles.badge,
                        background: SEVERITY_COLOR[row.severity] || "#6b7280",
                      }}
                    >
                      {row.severity}
                    </span>
                  </td>
                  <td style={styles.td}>{row.action}</td>
                  <td style={styles.td}>{row.decision}</td>
                  <td style={styles.td}>{row.response}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
  msg: {
    color: "#94a3b8",
    fontSize: "14px",
  },
  tableWrapper: {
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "14px",
    color: "#cbd5e1",
  },
  th: {
    padding: "10px 14px",
    textAlign: "left",
    background: "#0f172a",
    color: "#94a3b8",
    fontWeight: "600",
    fontSize: "12px",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    borderBottom: "1px solid #334155",
  },
  tr: {
    transition: "background 0.2s",
  },
  td: {
    padding: "10px 14px",
    borderBottom: "1px solid #1e293b",
    verticalAlign: "middle",
  },
  badge: {
    display: "inline-block",
    padding: "2px 10px",
    borderRadius: "999px",
    color: "#fff",
    fontWeight: "600",
    fontSize: "12px",
  },
};

export default ThreatTable;
