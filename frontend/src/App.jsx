import { useState, useEffect } from "react";
import "./index.css";
import Sidebar      from "./components/layout/Sidebar";
import Header       from "./components/layout/Header";
import Dashboard    from "./components/Dashboard";      // Overview page
import Monitoring   from "./components/views/Monitoring";
import Threats      from "./components/views/Threats";
import Network      from "./components/views/Network";
import Analysis     from "./components/views/Analysis";
import Reports      from "./components/views/Reports";
import Settings     from "./components/views/Settings";
import Incidents    from "./components/views/Incidents";
import AIPerformance from "./components/views/AIPerformance";
import History      from "./pages/History";
import Analytics    from "./pages/Analytics";
import Login        from "./pages/Login";
import API          from "./services/api";

function ToastCard({ toast, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      onClick={() => onDismiss(toast.id)}
      style={{
        background: "rgba(17, 28, 48, 0.97)",
        backdropFilter: "blur(16px)",
        border: "1px solid rgba(239, 68, 68, 0.5)",
        borderLeft: "4px solid var(--accent-red)",
        borderRadius: 10,
        padding: "12px 16px",
        color: "#fff",
        boxShadow: "0 12px 40px rgba(0, 0, 0, 0.6), 0 0 15px rgba(239, 68, 68, 0.25)",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        cursor: "pointer",
        width: 260,
        pointerEvents: "auto",
        animation: "slideIn 0.3s ease-out",
        transition: "opacity 0.25s ease"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 800, fontSize: 11, color: "var(--accent-red)", letterSpacing: "0.06em" }}>
          🚨 {toast.severity} Attack
        </span>
        <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 700 }}>✕</span>
      </div>
      <p style={{ fontSize: 13, fontWeight: 700, margin: "2px 0", fontFamily: "monospace", color: "#fff" }}>
        {toast.source_ip}
      </p>
      <p style={{ fontSize: 11, color: "var(--text-secondary)", margin: 0, fontWeight: 500 }}>
        Type: <span style={{ color: "var(--accent-cyan)", fontWeight: 600 }}>{toast.attack_type}</span>
      </p>
    </div>
  );
}

function UserManagement({ user }) {
  const [usersList, setUsersList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("Viewer");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const loadData = () => {
    Promise.all([
      API.get("/users"),
      API.get("/audit-logs")
    ])
      .then(([usersRes, auditRes]) => {
        setUsersList(usersRes.data);
        setAuditLogs(auditRes.data);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading user management data:", err);
        setError("Failed to load user management details.");
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateUser = (e) => {
    e.preventDefault();
    if (!newUsername.trim() || !newPassword.trim()) {
      alert("Username and password are required.");
      return;
    }
    setSubmitting(true);
    API.post("/users", {
      username: newUsername.trim(),
      password: newPassword,
      role: newRole
    })
      .then(() => {
        setNewUsername("");
        setNewPassword("");
        setNewRole("Viewer");
        setSubmitting(false);
        loadData();
      })
      .catch((err) => {
        setSubmitting(false);
        alert(`Failed to create user: ${err?.response?.data?.detail || err.message}`);
      });
  };

  const handleDeleteUser = (usernameToDelete) => {
    if (!window.confirm(`Are you sure you want to delete user [${usernameToDelete}]?`)) {
      return;
    }
    API.delete(`/users/${usernameToDelete}`)
      .then(() => {
        loadData();
      })
      .catch((err) => {
        alert(`Failed to delete user: ${err?.response?.data?.detail || err.message}`);
      });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Dynamic UAC Grid */}
      <div className="two-col" style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 20 }}>
        
        {/* User list */}
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: "#fff" }}>👤 User Access Control (RBAC)</h2>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
              Manage registered operators and access roles.
            </p>
          </div>
          {loading ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>Loading user accounts...</p>
          ) : error ? (
            <p style={{ fontSize: 13, color: "var(--accent-red)" }}>{error}</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {usersList.map((u) => (
                <div key={u.username} className="card" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(255,255,255,0.01)" }}>
                  <div>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: "#fff" }}>{u.username}</span>
                    <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Registered: {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</p>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className={`badge ${u.role === "Admin" ? "badge-critical" : u.role === "SOC Analyst" ? "badge-high" : "badge-low"}`} style={{ minWidth: 80, justifyContent: "center" }}>
                      {u.role.toUpperCase()}
                    </span>
                    {u.username !== user?.username && (
                      <button
                        onClick={() => handleDeleteUser(u.username)}
                        style={{
                          background: "none", border: "none", color: "var(--accent-red)",
                          cursor: "pointer", fontSize: 14, padding: 4
                        }}
                        title="Delete User"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create user form */}
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: "#fff" }}>➕ Create New Operator</h2>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
              Register a new SOC analyst or viewer account.
            </p>
          </div>
          <form onSubmit={handleCreateUser} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600 }}>USERNAME</label>
              <input
                type="text"
                placeholder="e.g. abhilash"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                style={{
                  background: "#0d1526", border: "1px solid var(--border)",
                  color: "#fff", padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none"
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600 }}>PASSWORD</label>
              <input
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                style={{
                  background: "#0d1526", border: "1px solid var(--border)",
                  color: "#fff", padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none"
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600 }}>ROLE</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                style={{
                  background: "#0d1526", border: "1px solid var(--border)",
                  color: "#fff", padding: "8px 12px", borderRadius: 6, fontSize: 13, outline: "none"
                }}
              >
                <option value="Viewer">Viewer (Read-only)</option>
                <option value="SOC Analyst">SOC Analyst (Can act/quarantine)</option>
                <option value="Admin">Admin (Full access)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={submitting}
              style={{
                background: "linear-gradient(90deg, var(--accent-blue), var(--accent-cyan))",
                border: "none", color: "#fff", padding: "10px 14px", borderRadius: 6,
                fontWeight: 700, fontSize: 13, cursor: "pointer", marginTop: 10,
                opacity: submitting ? 0.7 : 1
              }}
            >
              {submitting ? "Registering Account..." : "Create Operator Account"}
            </button>
          </form>
        </div>

      </div>

      {/* SOC Audit logs */}
      <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <h2 style={{ fontSize: 17, fontWeight: 700, color: "#fff" }}>📋 SOC Audit Logs</h2>
          <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            Historical record of operator actions and network state modifications.
          </p>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: "150px" }}>Timestamp</th>
                <th>Operator</th>
                <th>Action</th>
                <th>Target Element</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan="4" style={{ textAlign: "center", color: "var(--text-muted)", padding: 20 }}>
                    No audit records logged.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td style={{ color: "var(--text-secondary)" }}>
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td style={{ fontWeight: 600, color: "#fff" }}>{log.user}</td>
                    <td>
                      <span className="badge badge-normal" style={{ background: "rgba(59, 126, 246, 0.1)", color: "var(--accent-blue)", border: "1px solid rgba(59, 126, 246, 0.2)" }}>
                        {log.action}
                      </span>
                    </td>
                    <td style={{ fontFamily: "monospace", color: "var(--text-primary)" }}>{log.target}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(localStorage.getItem("netriq_token") || null);
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("netriq_user")) || null;
    } catch {
      return null;
    }
  });

  const [activeView, setActiveView] = useState("Dashboard");
  const [hasNewReport, setHasNewReport] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);

  const handleLoginSuccess = (newToken, newUser) => {
    localStorage.setItem("netriq_token", newToken);
    localStorage.setItem("netriq_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setActiveView("Dashboard");
  };

  const handleLogout = () => {
    localStorage.removeItem("netriq_token");
    localStorage.removeItem("netriq_user");
    setToken(null);
    setUser(null);
    setActiveView("Dashboard");
  };

  // Fetch current user from /me when token changes
  useEffect(() => {
    if (token) {
      API.get("/me")
        .then((res) => {
          localStorage.setItem("netriq_user", JSON.stringify(res.data));
          setUser(res.data);
        })
        .catch(() => {
          handleLogout();
        });
    }
  }, [token]);

  // Real-time WebSocket connection (only if user is authenticated)
  useEffect(() => {
    if (!token) return;

    let ws;
    let reconnectTimer;

    const connect = () => {
      const hostname = window.location.hostname;
      ws = new WebSocket(`ws://${hostname}:8000/ws`);

      ws.onopen = () => {
        console.log("WebSocket connection established.");
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          // Only trigger a dashboard refresh for actual saved threats.
          // live_stats messages fire every second and must NOT trigger refreshes
          // or they will continuously destroy/recreate useEffect intervals in every
          // child component, causing the "no details" blank-screen issue.
          if (msg.type !== "live_stats" && msg.type !== "action_update") {
            setRefreshTrigger((prev) => prev + 1);
          }

          if (msg.prediction?.toLowerCase() === "attack") {
            const newToast = {
              id: Date.now() + Math.random(),
              source_ip: msg.source_ip,
              attack_type: msg.attack_type || "Network Anomaly",
              severity: msg.severity || "Critical",
              action: msg.action || "Blocked",
              timestamp: msg.timestamp
            };
            setToasts((prev) => [newToast, ...prev].slice(0, 3));
          }
        } catch (err) {
          console.error("Error parsing WebSocket message:", err);
        }
      };

      ws.onclose = () => {
        console.log("WebSocket connection closed. Retrying in 3s...");
        setWsConnected(false);
        reconnectTimer = setTimeout(connect, 3000);
      };

      ws.onerror = (err) => {
        console.error("WebSocket encountered error:", err);
        setWsConnected(false);
        ws.close();
      };
    };

    connect();

    return () => {
      if (ws) ws.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [token]);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const userRole = user?.role || "Viewer";

  const hasAccess = (view) => {
    if (userRole === "Admin") return true;
    if (userRole === "SOC Analyst") {
      return ["Dashboard", "History", "Analytics", "Reports", "Incidents", "AI Performance", "Monitoring"].includes(view);
    }
    if (userRole === "Viewer") {
      return ["Dashboard", "History", "Analytics", "Incidents", "AI Performance"].includes(view);
    }
    return false;
  };

  // Determine current active view based on permissions
  const currentView = hasAccess(activeView) ? activeView : "Dashboard";

  // Renders the view based on selection in Sidebar
  const renderView = () => {
    switch (currentView) {
      case "Dashboard":
        return <Dashboard refreshTrigger={refreshTrigger} setActiveView={setActiveView} />;
      case "History":
        return <History refreshTrigger={refreshTrigger} user={user} />;
      case "Analytics":
        return <Analytics refreshTrigger={refreshTrigger} />;
      case "Reports":
        return <Reports setHasNewReport={setHasNewReport} />;
      case "Incidents":
        return <Incidents user={user} refreshTrigger={refreshTrigger} />;
      case "Settings":
        return <Settings />;
      case "Users":
        return <UserManagement user={user} />;
      case "Monitoring":
        return <Monitoring />;
      case "Threats":
        return <Threats />;
      case "Network":
        return <Network />;
      case "Analysis":
        return <Analysis />;
      case "AI Performance":
        return <AIPerformance refreshTrigger={refreshTrigger} />;
      default:
        return <Dashboard refreshTrigger={refreshTrigger} />;
    }
  };

  // Redirect to Login if unauthenticated
  if (!token) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        active={currentView}
        setActive={setActiveView}
        hasNewReport={hasNewReport}
        setHasNewReport={setHasNewReport}
        user={user}
        onLogout={handleLogout}
      />

      <div className="main-content">
        <Header active={currentView} wsConnected={wsConnected} user={user} />
        <main className="page-content">
          {renderView()}
        </main>
      </div>

      {/* Floating real-time alert toast container — bottom-right, never blocks controls */}
      <div
        style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          display: "flex",
          flexDirection: "column-reverse",
          gap: 10,
          zIndex: 1000,
          pointerEvents: "none"
        }}
      >
        {toasts.length > 1 && (
          <button
            onClick={() => setToasts([])}
            style={{
              pointerEvents: "auto",
              background: "rgba(17, 28, 48, 0.95)",
              border: "1px solid rgba(239, 68, 68, 0.4)",
              color: "var(--accent-red)",
              fontSize: 11,
              fontWeight: 700,
              borderRadius: 6,
              padding: "5px 12px",
              cursor: "pointer",
              width: 260,
              textAlign: "center"
            }}
          >
            ✕ Dismiss All ({toasts.length})
          </button>
        )}
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={removeToast} />
        ))}
      </div>
    </div>
  );
}

export default App;