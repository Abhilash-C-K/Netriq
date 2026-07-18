import { useEffect, useState } from "react";
import API from "../services/api";

export default function History({ refreshTrigger, user }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter states
  const [searchIp, setSearchIp] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterDate, setFilterDate] = useState("");

  const fetchHistory = () => {
    API.get("/threats")
      .then((res) => {
        setLogs(res.data.results || []);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching threat history:", err);
        setError("Failed to fetch threat history. Is the backend running?");
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchHistory();
    // Poll history every 5 seconds
    const interval = setInterval(fetchHistory, 5000);
    return () => clearInterval(interval);
  }, [refreshTrigger]);

  const handleAction = (id, ip, actionType) => {
    const actionLabel = actionType.toUpperCase();
    const confirmMsg = `Are you sure you want to trigger action [${actionLabel}] on threat IP: ${ip}?`;
    if (!window.confirm(confirmMsg)) return;

    // Prompt for reason (Sprint 15 requirement)
    const reason = window.prompt(
      "Enter reason for action (e.g. AI Recommendation, Threat Intelligence, Manual Review, Suspicious Behaviour):",
      "AI Recommendation"
    );
    if (reason === null) return; // User clicked cancel

    const reasonVal = reason.trim() || "Manual Review";

    let endpoint = "";
    if (actionType === "block") endpoint = "/threat/block";
    else if (actionType === "quarantine") endpoint = "/threat/quarantine";
    else if (actionType === "whitelist") endpoint = "/threat/whitelist";
    else if (actionType === "investigate") endpoint = "/threat/investigate";

    API.post(endpoint, { id, reason: reasonVal })
      .then(() => {
        fetchHistory();
      })
      .catch((err) => {
        alert(`Action failed: ${err?.response?.data?.detail || err.message}`);
      });
  };

  const handleDelete = (id, ip) => {
    if (!window.confirm(`Are you sure you want to permanently delete the threat log for IP ${ip}?`)) return;

    API.delete(`/threat/${id}`)
      .then(() => {
        fetchHistory();
      })
      .catch((err) => {
        alert(`Delete failed: ${err?.response?.data?.detail || err.message}`);
      });
  };

  const clearFilters = () => {
    setSearchIp("");
    setFilterSeverity("");
    setFilterDate("");
  };

  // Local filtering logic
  const filteredLogs = logs.filter((log) => {
    const matchesIp = searchIp
      ? log.source_ip?.toLowerCase().includes(searchIp.toLowerCase())
      : true;

    const matchesSeverity = filterSeverity
      ? log.severity?.toLowerCase() === filterSeverity.toLowerCase()
      : true;

    let matchesDate = true;
    if (filterDate && log.timestamp) {
      const d = new Date(log.timestamp);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const localDateStr = `${year}-${month}-${day}`;
      matchesDate = localDateStr === filterDate;
    }

    return matchesIp && matchesSeverity && matchesDate;
  });

  const formatTime = (timestamp) => {
    if (!timestamp) return "—";
    try {
      const d = new Date(timestamp);
      const hrs = String(d.getHours()).padStart(2, "0");
      const mins = String(d.getMinutes()).padStart(2, "0");
      return `${hrs}:${mins}`;
    } catch {
      return "—";
    }
  };

  const formatDateSub = (timestamp) => {
    if (!timestamp) return "";
    try {
      const d = new Date(timestamp);
      return d.toLocaleDateString("en-US", { day: "2-digit", month: "short" });
    } catch {
      return "";
    }
  };

  const getSeverityBadgeClass = (severity) => {
    if (!severity) return "badge-info";
    const sev = severity.toLowerCase();
    if (sev === "critical") return "badge-critical";
    if (sev === "high") return "badge-high";
    if (sev === "medium") return "badge-medium";
    if (sev === "low") return "badge-low";
    if (sev === "none" || sev === "normal") return "badge-normal";
    return "badge-info";
  };

  const getPredictionBadgeClass = (prediction) => {
    if (!prediction) return "badge-info";
    const pred = prediction.toLowerCase();
    if (pred === "attack") return "badge-critical";
    if (pred === "normal") return "badge-normal";
    return "badge-info";
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Page Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>📅 Threat & Traffic History</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Review historical predictions, severity levels, and perform real-time incident response management.
          </p>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
          
          {/* IP Search */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 200px" }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 500 }}>
              🔍 Search by IP
            </label>
            <input
              type="text"
              placeholder="e.g. 192.168.1.1"
              value={searchIp}
              onChange={(e) => setSearchIp(e.target.value)}
              style={{
                background: "#0d1526",
                border: "1px solid var(--border)",
                color: "#fff",
                padding: "8px 12px",
                borderRadius: 6,
                fontSize: 13,
                outline: "none",
                width: "100%"
              }}
            />
          </div>

          {/* Severity Filter */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 150px" }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 500 }}>
              ⚠️ Filter by Severity
            </label>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              style={{
                background: "#0d1526",
                border: "1px solid var(--border)",
                color: "#fff",
                padding: "8px 12px",
                borderRadius: 6,
                fontSize: 13,
                outline: "none",
                width: "100%"
              }}
            >
              <option value="">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
              <option value="None">None</option>
            </select>
          </div>

          {/* Date Filter */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 150px" }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)", fontWeight: 500 }}>
              📅 Filter by Date
            </label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              style={{
                background: "#0d1526",
                border: "1px solid var(--border)",
                color: "#fff",
                padding: "7px 12px",
                borderRadius: 6,
                fontSize: 13,
                outline: "none",
                width: "100%"
              }}
            />
          </div>

          {/* Clear Button */}
          <button
            onClick={clearFilters}
            style={{
              background: "none",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
              padding: "9px 16px",
              borderRadius: 6,
              fontSize: 13,
              cursor: "pointer",
              transition: "all 0.2s",
              height: 38,
              fontWeight: 500
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "#fff";
              e.currentTarget.style.borderColor = "var(--text-secondary)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--text-secondary)";
              e.currentTarget.style.borderColor = "var(--border)";
            }}
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Logs Table Card */}
      {loading ? (
        <div className="state-msg">Loading history records...</div>
      ) : error ? (
        <div className="card" style={{ padding: 30, color: "var(--accent-red)", textAlign: "center" }}>
          ⚠️ {error}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-secondary)" }}>
          No records matching the filter criteria were found.
        </div>
      ) : (
        <div className="card table-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 15 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff" }}>Historical Logs</h3>
            <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500 }}>
              Showing {filteredLogs.length} of {logs.length} entries
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: "90px" }}>Time</th>
                  <th>Source IP</th>
                  <th>Prediction</th>
                  <th>Confidence</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Handled By</th>
                  <th>Action Time</th>
                  <th style={{ width: "350px" }}>Response Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log, idx) => {
                  const isNormal = log.prediction?.toLowerCase() === "normal";
                  
                  // Status parsing matching incident lifecycle
                  let statusLabel = log.status || "Open";
                  let statusColor = "#9ca3af"; // Default Open grey
                  let statusDot = "⚪";

                  if (isNormal) {
                    statusLabel = "Safe";
                    statusColor = "#10b981"; // Safe green
                    statusDot = "🟢";
                  } else if (log.status === "Blocked") {
                    statusColor = "#ef4444"; // Blocked red
                    statusDot = "🔴";
                  } else if (log.status === "Quarantined") {
                    statusColor = "#f97316"; // Quarantined orange
                    statusDot = "🟠";
                  } else if (log.status === "Verified Safe") {
                    statusColor = "#10b981"; // Verified Safe green
                    statusDot = "🟢";
                  } else if (log.status === "Under Investigation") {
                    statusColor = "#eab308"; // Investigation yellow
                    statusDot = "🟡";
                  }

                  // Determine blocked impossible action guards
                  const isBlocked = log.status === "Blocked";
                  const isQuarantined = log.status === "Quarantined";
                  const isSafe = log.status === "Verified Safe";
                  const isInvestigating = log.status === "Under Investigation";

                  return (
                    <tr key={idx}>
                      <td>
                        <div style={{ fontWeight: 600, color: "#fff" }}>
                          {formatTime(log.timestamp)}
                        </div>
                        <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                          {formatDateSub(log.timestamp)}
                        </div>
                      </td>
                      <td style={{ fontFamily: "monospace", fontWeight: 600, color: "var(--text-primary)" }}>
                        {log.source_ip || "—"}
                      </td>
                      <td>
                        <span className={`badge ${getPredictionBadgeClass(log.prediction)}`}>
                          {log.prediction || "Unknown"}
                        </span>
                      </td>
                      <td style={{ color: log.confidence >= 80 ? "#10b981" : "#eab308", fontWeight: 600 }}>
                        {log.confidence !== undefined && log.confidence !== null ? `${log.confidence}%` : "—"}
                      </td>
                      <td>
                        <span className={`badge ${getSeverityBadgeClass(log.severity)}`}>
                          {log.severity || "None"}
                        </span>
                      </td>
                      <td>
                        <span style={{ 
                          display: "inline-flex", 
                          alignItems: "center", 
                          gap: 6,
                          fontSize: 12,
                          fontWeight: 700,
                          color: statusColor,
                          background: `${statusColor}18`,
                          border: `1px solid ${statusColor}30`,
                          padding: "2px 8px",
                          borderRadius: 4
                        }}>
                          <span>{statusDot}</span>
                          <span>{statusLabel}</span>
                        </span>
                      </td>
                      <td style={{ color: "var(--text-secondary)", fontWeight: 500 }}>
                        {log.handled_by || "—"}
                      </td>
                      <td>
                        {log.handled_at ? (
                          <>
                            <div style={{ fontWeight: 600, color: "var(--text-secondary)" }}>
                              {formatTime(log.handled_at)}
                            </div>
                            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                              {formatDateSub(log.handled_at)}
                            </div>
                          </>
                        ) : (
                          <div style={{ color: "var(--text-muted)" }}>—</div>
                        )}
                      </td>
                      <td>
                        {isNormal ? (
                          <span style={{ 
                            fontSize: 12, 
                            color: "var(--accent-green)", 
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4
                          }}>
                            ✔ No Action Required
                          </span>
                        ) : user?.role === "Admin" || user?.role === "SOC Analyst" ? (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              onClick={() => handleAction(log._id, log.source_ip, "block")}
                              disabled={isBlocked || isQuarantined}
                              style={{
                                background: "rgba(239, 68, 68, 0.05)",
                                border: "1px solid var(--accent-red)",
                                color: "var(--accent-red)",
                                padding: "4px 8px",
                                borderRadius: 5,
                                cursor: (isBlocked || isQuarantined) ? "not-allowed" : "pointer",
                                fontSize: 11,
                                fontWeight: 600,
                                opacity: (isBlocked || isQuarantined) ? 0.35 : 1,
                                transition: "opacity 0.2s"
                              }}
                              title={isBlocked ? "Already Blocked" : isQuarantined ? "IP Quarantined" : "Block IP"}
                            >
                              🚫 Block
                            </button>
                            <button
                              onClick={() => handleAction(log._id, log.source_ip, "quarantine")}
                              disabled={isQuarantined}
                              style={{
                                background: "rgba(249, 115, 22, 0.05)",
                                border: "1px solid var(--accent-orange)",
                                color: "var(--accent-orange)",
                                padding: "4px 8px",
                                borderRadius: 5,
                                cursor: isQuarantined ? "not-allowed" : "pointer",
                                fontSize: 11,
                                fontWeight: 600,
                                opacity: isQuarantined ? 0.35 : 1,
                                transition: "opacity 0.2s"
                              }}
                              title={isQuarantined ? "Already Quarantined" : "Quarantine Device"}
                            >
                              🔒 Quarantine
                            </button>
                            <button
                              onClick={() => handleAction(log._id, log.source_ip, "investigate")}
                              disabled={isInvestigating}
                              style={{
                                background: "rgba(234, 179, 8, 0.05)",
                                border: "1px solid var(--accent-yellow)",
                                color: "var(--accent-yellow)",
                                padding: "4px 8px",
                                borderRadius: 5,
                                cursor: isInvestigating ? "not-allowed" : "pointer",
                                fontSize: 11,
                                fontWeight: 600,
                                opacity: isInvestigating ? 0.35 : 1,
                                transition: "opacity 0.2s"
                              }}
                              title={isInvestigating ? "Already Investigating" : "Investigate"}
                            >
                              📋 Investigate
                            </button>
                            <button
                              onClick={() => handleAction(log._id, log.source_ip, "whitelist")}
                              disabled={isSafe}
                              style={{
                                background: "rgba(16, 185, 129, 0.05)",
                                border: "1px solid var(--accent-green)",
                                color: "var(--accent-green)",
                                padding: "4px 8px",
                                borderRadius: 5,
                                cursor: isSafe ? "not-allowed" : "pointer",
                                fontSize: 11,
                                fontWeight: 600,
                                opacity: isSafe ? 0.35 : 1,
                                transition: "opacity 0.2s"
                              }}
                              title={isSafe ? "Already Verified Safe" : "Verify Safe"}
                            >
                              ✅ Verify Safe
                            </button>
                            {user?.role === "Admin" && (
                              <button
                                onClick={() => handleDelete(log._id, log.source_ip)}
                                style={{
                                  background: "rgba(239, 68, 68, 0.15)",
                                  border: "1px solid #ef4444",
                                  color: "#ef4444",
                                  padding: "4px 8px",
                                  borderRadius: 5,
                                  cursor: "pointer",
                                  fontSize: 11,
                                  fontWeight: 600,
                                  transition: "background 0.2s"
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.background = "rgba(239, 68, 68, 0.25)";
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.background = "rgba(239, 68, 68, 0.15)";
                                }}
                              >
                                🗑️ Delete
                              </button>
                            )}
                          </div>
                        ) : (
                          <div style={{ fontSize: 13, color: "var(--text-muted)" }}>—</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
