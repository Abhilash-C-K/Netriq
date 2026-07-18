import { useState, useEffect } from "react";
import API from "../../services/api";

export default function Incidents({ user, refreshTrigger }) {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [newAssignee, setNewAssignee] = useState("");
  const [resolutionReason, setResolutionReason] = useState("");
  const [operators, setOperators] = useState(["admin", "analyst", "viewer"]);
  const [quarantined, setQuarantined] = useState([]);

  const role = user?.role || "Viewer";
  const isReadOnly = role === "Viewer";

  // Load all incidents
  const loadIncidents = () => {
    setLoading(true);
    let url = "/incidents?";
    if (filterStatus) url += `status=${filterStatus}&`;
    if (filterSeverity) url += `severity=${filterSeverity}&`;
    
    API.get(url)
      .then((res) => {
        setIncidents(res.data || []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading incidents:", err);
        setLoading(false);
      });

    API.get("/quarantine")
      .then((res) => {
        setQuarantined(res.data.quarantined_ips || []);
      })
      .catch(() => {});
  };

  // Load operators list
  const loadOperators = () => {
    API.get("/users")
      .then((res) => {
        const usernames = (res.data || []).map((u) => u.username);
        if (usernames.length > 0) {
          setOperators(usernames);
        }
      })
      .catch((err) => {
        console.warn("Could not retrieve user list. Using seeded fallbacks.");
      });
  };

  useEffect(() => {
    loadIncidents();
    loadOperators();
  }, [filterStatus, filterSeverity]);

  // Handle live WebSocket refresh updates
  useEffect(() => {
    if (refreshTrigger) {
      loadIncidents();
      if (selectedIncident) {
        handleReloadIncidentDetails(selectedIncident.incident_id);
      }
    }
  }, [refreshTrigger]);

  // Load detail view of selected incident
  const handleSelectIncident = (incId) => {
    setDetailsLoading(true);
    API.get(`/incidents/${incId}`)
      .then((res) => {
        setSelectedIncident(res.data);
        setNewStatus(res.data.status);
        setNewAssignee(res.data.assigned_to || "");
        setResolutionReason(res.data.resolution_reason || "");
        setDetailsLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching incident details:", err);
        setDetailsLoading(false);
      });
  };

  // Reload details without loading overlays (for silent WebSocket updates)
  const handleReloadIncidentDetails = (incId) => {
    API.get(`/incidents/${incId}`)
      .then((res) => {
        setSelectedIncident(res.data);
      })
      .catch((err) => {
        console.error("Error re-loading incident details:", err);
      });
  };

  // Update Status, Assignee, and Resolution
  const handleSaveLifecycle = () => {
    if (!selectedIncident) return;
    const payload = {
      status: newStatus,
      assigned_to: newAssignee || null,
      resolution_reason: (newStatus === "Resolved" || newStatus === "Closed") ? resolutionReason : null
    };

    API.put(`/incidents/${selectedIncident.incident_id}`, payload)
      .then((res) => {
        setSelectedIncident(res.data);
        loadIncidents();
      })
      .catch((err) => {
        alert("Error updating incident lifecycle: " + (err.response?.data?.detail || err.message));
      });
  };

  // Add Comment
  const handleAddComment = (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selectedIncident) return;

    API.post(`/incidents/${selectedIncident.incident_id}/comments`, { text: commentText })
      .then((res) => {
        setSelectedIncident(res.data);
        setCommentText("");
      })
      .catch((err) => {
        alert("Error adding comment: " + (err.response?.data?.detail || err.message));
      });
  };

  // Block/Unblock IP from Incident details view
  const handleBlockIP = (ip) => {
    const isBlocked = quarantined.includes(ip);
    const endpoint = isBlocked ? "/response/unblock" : "/response/block";
    const payload = isBlocked ? { ip } : { ip, reason: `Blocked during investigation of ${selectedIncident.incident_id}` };
    
    API.post(endpoint, payload)
      .then(() => {
        loadIncidents();
        handleSelectIncident(selectedIncident.incident_id);
      })
      .catch((err) => {
        alert("Defensive action failed: " + (err.response?.data?.detail || err.message));
      });
  };

  // Priority Colored Badge Utility
  const getPriorityBadge = (priority) => {
    const p = priority ? priority.toLowerCase() : "";
    if (p === "critical") {
      return <span style={{ color: "var(--accent-red)", fontWeight: 700 }}>🔴 Critical</span>;
    }
    if (p === "high") {
      return <span style={{ color: "#f59e0b", fontWeight: 700 }}>🟠 High</span>;
    }
    if (p === "medium") {
      return <span style={{ color: "#eab308", fontWeight: 700 }}>🟡 Medium</span>;
    }
    return <span style={{ color: "var(--accent-green)", fontWeight: 700 }}>🟢 Low</span>;
  };

  // Severity color utility
  const getSeverityBadgeStyle = (sev) => {
    const s = sev ? sev.toLowerCase() : "";
    if (s === "critical") {
      return { background: "rgba(239, 68, 68, 0.12)", color: "var(--accent-red)", border: "1px solid rgba(239, 68, 68, 0.25)" };
    }
    if (s === "high") {
      return { background: "rgba(245, 158, 11, 0.12)", color: "#f59e0b", border: "1px solid rgba(245, 158, 11, 0.25)" };
    }
    if (s === "medium") {
      return { background: "rgba(234, 179, 8, 0.12)", color: "#eab308", border: "1px solid rgba(234, 179, 8, 0.25)" };
    }
    return { background: "rgba(16, 185, 129, 0.12)", color: "var(--accent-green)", border: "1px solid rgba(16, 185, 129, 0.25)" };
  };

  // Status color utility
  const getStatusBadgeStyle = (status) => {
    const s = status ? status.toLowerCase() : "";
    if (s === "resolved" || s === "closed") {
      return { background: "rgba(16, 185, 129, 0.15)", color: "var(--accent-green)", border: "1px solid rgba(16, 185, 129, 0.3)" };
    }
    if (s === "in progress") {
      return { background: "rgba(59, 126, 246, 0.15)", color: "var(--accent-blue)", border: "1px solid rgba(59, 126, 246, 0.3)" };
    }
    if (s === "assigned") {
      return { background: "rgba(168, 85, 247, 0.15)", color: "var(--accent-purple)", border: "1px solid rgba(168, 85, 247, 0.3)" };
    }
    return { background: "rgba(239, 68, 68, 0.1)", color: "#fff", border: "1px solid rgba(255,255,255,0.15)" };
  };

  // Calculate incident statistics from list
  const openCount = incidents.filter(i => i.status === "Open").length;
  const investigatingCount = incidents.filter(i => i.status === "Assigned" || i.status === "In Progress").length;
  const resolvedCount = incidents.filter(i => i.status === "Resolved").length;
  const closedCount = incidents.filter(i => i.status === "Closed").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      
      {/* Header */}
      <div className="section-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>🛡️ Incident Management</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Correlate raw threat events into high-level security incidents for lifecycle investigation.
          </p>
        </div>
        <button
          onClick={loadIncidents}
          style={{
            background: "rgba(255, 255, 255, 0.05)", border: "1px solid var(--border)",
            color: "#fff", padding: "6px 12px", borderRadius: 6, fontSize: 12, cursor: "pointer"
          }}
        >
          🔄 Refresh Feed
        </button>
      </div>

      {/* Incident Statistics Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Open</span>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent-red)", marginTop: 4 }}>{openCount}</div>
          </div>
          <span style={{ fontSize: 24 }}>🚨</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Investigating</span>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent-blue)", marginTop: 4 }}>{investigatingCount}</div>
          </div>
          <span style={{ fontSize: 24 }}>🔍</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Resolved</span>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--accent-green)", marginTop: 4 }}>{resolvedCount}</div>
          </div>
          <span style={{ fontSize: 24 }}>✅</span>
        </div>
        <div className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Closed</span>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--text-secondary)", marginTop: 4 }}>{closedCount}</div>
          </div>
          <span style={{ fontSize: 24 }}>🔒</span>
        </div>
      </div>

      {/* Main Grid View */}
      <div style={{ display: "grid", gridTemplateColumns: selectedIncident ? "1.1fr 1.1fr" : "1fr", gap: 20, alignItems: "start" }}>
        
        {/* Left Side: Incidents List Card */}
        <div className="card" style={{ padding: 20, minHeight: 450 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff" }}>Active Security Incidents ({incidents.length})</h3>
            
            {/* Quick Filters */}
            <div style={{ display: "flex", gap: 8 }}>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{ background: "#0d1526", border: "1px solid var(--border)", color: "#fff", fontSize: 11.5, padding: "4px 8px", borderRadius: 4 }}
              >
                <option value="">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Assigned">Assigned</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
              
              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                style={{ background: "#0d1526", border: "1px solid var(--border)", color: "#fff", fontSize: 11.5, padding: "4px 8px", borderRadius: 4 }}
              >
                <option value="">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>Loading incidents...</div>
          ) : incidents.length === 0 ? (
            <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>No incidents matching search parameters.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="threat-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>INCIDENT ID</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>TITLE</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>PRIORITY</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>STATUS</th>
                    <th style={{ textAlign: "left", padding: "10px 12px" }}>ASSIGNED</th>
                    <th style={{ textAlign: "center", padding: "10px 12px" }}>THREATS</th>
                    <th style={{ textAlign: "center", padding: "10px 12px" }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {incidents.map((inc) => (
                    <tr
                      key={inc.incident_id}
                      style={{
                        borderBottom: "1px solid rgba(255, 255, 255, 0.02)",
                        background: selectedIncident?.incident_id === inc.incident_id ? "rgba(59, 126, 246, 0.05)" : "none",
                        cursor: "pointer"
                      }}
                      onClick={() => handleSelectIncident(inc.incident_id)}
                    >
                      <td style={{ padding: "12px", fontFamily: "monospace", fontWeight: 700, color: "var(--accent-blue)" }}>
                        {inc.incident_id}
                      </td>
                      <td style={{ padding: "12px", fontWeight: 600, color: "#fff" }}>
                        {inc.title}
                      </td>
                      <td style={{ padding: "12px", fontSize: 11.5 }}>
                        {getPriorityBadge(inc.priority || inc.severity)}
                      </td>
                      <td style={{ padding: "12px" }}>
                        <span className="badge" style={{ ...getStatusBadgeStyle(inc.status), fontSize: 10, padding: "2px 6px", borderRadius: 4 }}>
                          {inc.status}
                        </span>
                      </td>
                      <td style={{ padding: "12px", color: inc.assigned_to ? "#fff" : "var(--text-muted)" }}>
                        {inc.assigned_to ? inc.assigned_to : "Unassigned"}
                      </td>
                      <td style={{ padding: "12px", textAlign: "center", fontWeight: 600 }}>
                        {inc.threat_count}
                      </td>
                      <td style={{ padding: "12px", textAlign: "center" }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectIncident(inc.incident_id);
                          }}
                          style={{
                            background: "rgba(59, 126, 246, 0.1)", border: "1px solid rgba(59, 126, 246, 0.3)",
                            color: "var(--accent-blue)", padding: "4px 8px", borderRadius: 4, fontSize: 11, cursor: "pointer"
                          }}
                        >
                          Investigate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Side: Incident Details Card */}
        {selectedIncident && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            
            {/* Details Panel */}
            <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 12, fontFamily: "monospace", color: "var(--accent-cyan)", fontWeight: 700 }}>
                      {selectedIncident.incident_id}
                    </span>
                    <span className="badge" style={{ ...getSeverityBadgeStyle(selectedIncident.severity), fontSize: 9, padding: "1px 4px", borderRadius: 3 }}>
                      {selectedIncident.severity}
                    </span>
                    <span className="badge" style={{ ...getStatusBadgeStyle(selectedIncident.status), fontSize: 9, padding: "1px 4px", borderRadius: 3 }}>
                      {selectedIncident.status}
                    </span>
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: "#fff", marginTop: 6 }}>{selectedIncident.title}</h3>
                </div>
                <button
                  onClick={() => setSelectedIncident(null)}
                  style={{ background: "none", border: "none", color: "var(--text-secondary)", fontSize: 16, cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>

              {detailsLoading ? (
                <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-muted)" }}>Loading investigation log...</div>
              ) : (
                <>
                  {/* AI Risk Score Surface */}
                  <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: 8, padding: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>INCIDENT RISK SCORE</span>
                      <strong style={{ fontSize: 14, color: (selectedIncident.risk_score || 50) >= 80 ? "var(--accent-red)" : "#f59e0b" }}>
                        {selectedIncident.risk_score || 50} / 100
                      </strong>
                    </div>
                    {/* Glowing Risk Progress Bar */}
                    <div style={{ width: "100%", height: 6, background: "rgba(255,255,255,0.05)", borderRadius: 3, overflow: "hidden" }}>
                      <div
                        style={{
                          width: `${selectedIncident.risk_score || 50}%`,
                          height: "100%",
                          background: (selectedIncident.risk_score || 50) >= 80 ? "var(--accent-red)" : "#f59e0b",
                          boxShadow: (selectedIncident.risk_score || 50) >= 80 ? "0 0 10px rgba(239,68,68,0.5)" : "none"
                        }}
                      />
                    </div>
                  </div>

                  {/* Grid details */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 16px", background: "rgba(255,255,255,0.01)", padding: 14, borderRadius: 8, border: "1px solid var(--border)" }}>
                    <div>
                      <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Attack Type</span>
                      <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600 }}>{selectedIncident.attack_type}</span>
                    </div>
                    <div>
                      <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Priority</span>
                      <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600 }}>{getPriorityBadge(selectedIncident.priority)}</span>
                    </div>
                    <div>
                      <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Affected Host</span>
                      <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600, fontFamily: "monospace" }}>{selectedIncident.target_ip}</span>
                    </div>
                    <div>
                      <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Threats count</span>
                      <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600 }}>{selectedIncident.threat_count} Threat Logs</span>
                    </div>
                    <div>
                      <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Attacker IP</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                        <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600, fontFamily: "monospace" }}>{selectedIncident.source_ip}</span>
                        {!isReadOnly && (
                          <button
                            onClick={() => handleBlockIP(selectedIncident.source_ip)}
                            style={{
                              background: quarantined.includes(selectedIncident.source_ip) ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
                              border: `1px solid ${quarantined.includes(selectedIncident.source_ip) ? "var(--accent-green)" : "var(--accent-red)"}`,
                              color: quarantined.includes(selectedIncident.source_ip) ? "var(--accent-green)" : "var(--accent-red)",
                              padding: "2px 8px", borderRadius: 4, fontSize: 10, cursor: "pointer", fontWeight: 600
                            }}
                          >
                            {quarantined.includes(selectedIncident.source_ip) ? "🔓 UNBLOCK" : "🚫 BLOCK"}
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Assigned Status</span>
                      <span style={{ fontSize: 12.5, color: "#fff", fontWeight: 600 }}>
                        {selectedIncident.assigned_to ? `Assigned: ${selectedIncident.assigned_to}` : "Unassigned"}
                      </span>
                    </div>
                    {selectedIncident.resolution_reason && (
                      <div style={{ gridColumn: "1 / span 2" }}>
                        <span style={{ display: "block", fontSize: 10, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Resolution Details</span>
                        <span style={{ fontSize: 12, color: "var(--accent-green)", fontWeight: 600 }}>✔ {selectedIncident.resolution_reason}</span>
                      </div>
                    )}
                  </div>

                  {/* Incident Lifecycle Operations (Assign & Status) */}
                  {!isReadOnly && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "12px 0", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
                      <h4 style={{ fontSize: 12, fontWeight: 600, color: "#fff" }}>🛠️ Incident Assignment & Lifecycle Actions</h4>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          <label style={{ fontSize: 10, color: "var(--text-muted)" }}>ASSIGN TO</label>
                          <select
                            value={newAssignee}
                            onChange={(e) => setNewAssignee(e.target.value)}
                            style={{ background: "#0d1526", border: "1px solid var(--border)", color: "#fff", fontSize: 12, padding: "6px", borderRadius: 4 }}
                          >
                            <option value="">Assign To...</option>
                            {operators.map((op) => (
                              <option key={op} value={op}>{op}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          <label style={{ fontSize: 10, color: "var(--text-muted)" }}>STATUS</label>
                          <select
                            value={newStatus}
                            onChange={(e) => setNewStatus(e.target.value)}
                            style={{ background: "#0d1526", border: "1px solid var(--border)", color: "#fff", fontSize: 12, padding: "6px", borderRadius: 4 }}
                          >
                            <option value="Open">Open</option>
                            <option value="Assigned">Assigned</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                            <option value="Closed">Closed</option>
                          </select>
                        </div>
                      </div>

                      {/* Dynamic Resolution Reason Dropdown */}
                      {(newStatus === "Resolved" || newStatus === "Closed") && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
                          <label style={{ fontSize: 10, color: "var(--text-muted)" }}>RESOLUTION REASON</label>
                          <select
                            value={resolutionReason}
                            onChange={(e) => setResolutionReason(e.target.value)}
                            style={{ background: "#0d1526", border: "1px solid var(--border)", color: "#fff", fontSize: 12, padding: "6px", borderRadius: 4 }}
                          >
                            <option value="">Select Resolution Reason...</option>
                            <option value="False Positive">False Positive</option>
                            <option value="Firewall Rule Applied">Firewall Rule Applied</option>
                            <option value="Threat Eliminated">Threat Eliminated</option>
                            <option value="Network Restored">Network Restored</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      )}

                      <button
                        onClick={handleSaveLifecycle}
                        disabled={((newStatus === "Resolved" || newStatus === "Closed") && !resolutionReason)}
                        style={{
                          alignSelf: "flex-end", background: "var(--accent-blue)", border: "none",
                          color: "#fff", padding: "6px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", marginTop: 4,
                          opacity: ((newStatus === "Resolved" || newStatus === "Closed") && !resolutionReason) ? 0.5 : 1
                        }}
                      >
                        Apply Lifecycle Updates
                      </button>
                    </div>
                  )}

                  {/* Investigation Timeline Card */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <h4 style={{ fontSize: 12.5, fontWeight: 600, color: "#fff" }}>📈 Operational Investigation Timeline</h4>
                    <div style={{
                      maxHeight: 180, overflowY: "auto", paddingLeft: 16,
                      borderLeft: "2px solid rgba(255,255,255,0.05)", position: "relative",
                      display: "flex", flexDirection: "column", gap: 16
                    }}>
                      {(!selectedIncident.timeline || selectedIncident.timeline.length === 0) ? (
                        <div style={{ fontStyle: "italic", color: "var(--text-muted)", fontSize: 11.5 }}>No events recorded.</div>
                      ) : (
                        selectedIncident.timeline.map((ev, idx) => (
                          <div key={idx} style={{ position: "relative" }}>
                            {/* Visual Timeline Connector Dot */}
                            <div style={{
                              position: "absolute", left: -22, top: 4, width: 8, height: 8,
                              borderRadius: "50%", background: ev.title.includes("Resolved") ? "var(--accent-green)" : "var(--accent-blue)",
                              border: "2px solid var(--bg-card)", boxShadow: "0 0 6px rgba(59,126,246,0.5)"
                            }} />
                            <div style={{ fontSize: 11.5 }}>
                              <span style={{ color: "var(--text-muted)", fontSize: 9.5, display: "block" }}>
                                {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <strong style={{ color: "#fff", display: "block", marginTop: 2 }}>{ev.title}</strong>
                              <span style={{ color: "var(--text-secondary)", display: "block", fontSize: 11, marginTop: 2, lineHeight: 1.4 }}>
                                {ev.description}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Operational Notes / Comments */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                    <h4 style={{ fontSize: 12.5, fontWeight: 600, color: "#fff" }}>💬 Analyst Notes / Discussion</h4>
                    
                    {/* Notes Feed */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 150, overflowY: "auto" }}>
                      {(!selectedIncident.comments || selectedIncident.comments.length === 0) ? (
                        <div style={{ fontStyle: "italic", color: "var(--text-muted)", fontSize: 11.5 }}>No operational comments logged.</div>
                      ) : (
                        selectedIncident.comments.map((comment, index) => (
                          <div key={index} style={{ borderBottom: "1px solid rgba(255,255,255,0.02)", paddingBottom: 8 }}>
                            <div style={{ display: "flex", gap: 6, fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>
                              <span style={{ color: "var(--accent-cyan)", fontWeight: 700 }}>
                                {new Date(comment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span>•</span>
                              <strong style={{ color: "#fff" }}>{comment.user}</strong>
                            </div>
                            <p style={{ fontSize: 11.5, color: "var(--text-secondary)", lineHeight: 1.4, paddingLeft: 12, borderLeft: "2px solid rgba(59,126,246,0.3)" }}>
                              {comment.text}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add Comment Box */}
                    {!isReadOnly && (
                      <form onSubmit={handleAddComment} style={{ display: "flex", gap: 8, marginTop: 4 }}>
                        <input
                          type="text"
                          placeholder="Log operational update..."
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          style={{
                            flex: 1, background: "#0d1526", border: "1px solid var(--border)",
                            color: "#fff", padding: "6px 10px", borderRadius: 6, fontSize: 12, outline: "none"
                          }}
                        />
                        <button
                          type="submit"
                          style={{
                            background: "rgba(255, 255, 255, 0.05)", border: "1px solid var(--border)",
                            color: "#fff", padding: "6px 12px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer"
                          }}
                        >
                          Post
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Associated Threat Events Table */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                    <h4 style={{ fontSize: 12.5, fontWeight: 600, color: "#fff" }}>🔍 Associated Threat Events ({selectedIncident.threats?.length || 0})</h4>
                    <div style={{ maxHeight: 180, overflowY: "auto" }}>
                      <table className="threat-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid var(--border)" }}>
                            <th style={{ textAlign: "left", padding: "6px 8px" }}>TIMESTAMP</th>
                            <th style={{ textAlign: "left", padding: "6px 8px" }}>SRC IP</th>
                            <th style={{ textAlign: "left", padding: "6px 8px" }}>DST IP</th>
                            <th style={{ textAlign: "left", padding: "6px 8px" }}>PROTOCOL</th>
                            <th style={{ textAlign: "left", padding: "6px 8px" }}>ATTACK TYPE</th>
                            <th style={{ textAlign: "center", padding: "6px 8px" }}>CONFIDENCE</th>
                            <th style={{ textAlign: "center", padding: "6px 8px" }}>SEVERITY</th>
                          </tr>
                        </thead>
                        <tbody>
                          {!selectedIncident.threats || selectedIncident.threats.length === 0 ? (
                            <tr>
                              <td colSpan="7" style={{ textAlign: "center", padding: 12, color: "var(--text-muted)" }}>
                                No raw threat logs grouped under this incident.
                              </td>
                            </tr>
                          ) : (
                            selectedIncident.threats.map((threat) => (
                              <tr key={threat._id} style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.01)" }}>
                                <td style={{ padding: "6px 8px", color: "var(--text-muted)" }}>
                                  {new Date(threat.timestamp).toLocaleTimeString()}
                                </td>
                                <td style={{ padding: "6px 8px", fontFamily: "monospace", color: "#fff" }}>
                                  {threat.source_ip}
                                </td>
                                <td style={{ padding: "6px 8px", fontFamily: "monospace", color: "var(--text-secondary)" }}>
                                  {threat.destination_ip || "10.0.7.138"}
                                </td>
                                <td style={{ padding: "6px 8px" }}>
                                  {threat.protocol} (Port {threat.source_port}→{threat.destination_port})
                                </td>
                                <td style={{ padding: "6px 8px", color: "var(--text-secondary)" }}>
                                  {threat.attack_type}
                                </td>
                                <td style={{ padding: "6px 8px", textAlign: "center", fontWeight: 600 }}>
                                  {threat.confidence}%
                                </td>
                                <td style={{ padding: "6px 8px", textAlign: "center" }}>
                                  <span style={{ color: threat.severity === "Critical" ? "var(--accent-red)" : "#f59e0b" }}>
                                    {threat.severity}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
