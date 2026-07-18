import { useState, useEffect, useRef } from "react";

export default function Header({ active, wsConnected, user }) {
  const [time, setTime] = useState(new Date());
  const [lastScanSec, setLastScanSec] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: 1, text: "🚨 Critical Alert: DDoS attack blocked from 165.135.22.187", time: "Just now", unread: true },
    { id: 2, text: "🚨 Critical Alert: Port Scan detected from 51.1.209.116 (Quarantined)", time: "2 min ago", unread: true },
    { id: 3, text: "⚠️ Warning: Suspicious brute-force attempts from 78.101.217.30", time: "10 min ago", unread: false },
  ]);

  const notifRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Timer counter for "Last Scan: X sec ago"
  useEffect(() => {
    const t = setInterval(() => {
      setLastScanSec((prev) => (prev >= 4 ? 0 : prev + 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // Click outside listener to close notification popover
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotif(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fmt = (n) => String(n).padStart(2, "0");
  const timeStr = `${fmt(time.getHours())}:${fmt(time.getMinutes())}:${fmt(time.getSeconds())}`;
  const dateStr = time.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  const unreadCount = notifications.filter(n => n.unread).length;

  const clearAll = () => {
    setNotifications([]);
  };

  return (
    <header className="header" style={{ position: "relative" }}>
      {/* Breadcrumb */}
      <div className="header-breadcrumb">
        <span className="breadcrumb-icon">🛡️</span>
        <span className="breadcrumb-item" style={{ letterSpacing: "0.05em", textTransform: "uppercase", fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>NETRIQ</span>
        <span className="breadcrumb-sep">/</span>
        <span className="breadcrumb-current">{active}</span>
      </div>

      {/* Connection & Scan stats */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginLeft: "auto" }}>
        {wsConnected ? (
          <div style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "4px 10px", background: "rgba(16, 185, 129, 0.08)",
            border: "1px solid rgba(16, 185, 129, 0.25)", borderRadius: 20,
            fontSize: 11.5, fontWeight: 600, color: "var(--accent-green)"
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent-green)", animation: "pulse-green 2s infinite" }} />
            🟢 Connected
          </div>
        ) : (
          <div style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "4px 10px", background: "rgba(239, 68, 68, 0.08)",
            border: "1px solid rgba(239, 68, 68, 0.25)", borderRadius: 20,
            fontSize: 11.5, fontWeight: 600, color: "var(--accent-red)"
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent-red)", animation: "pulse-red 2s infinite" }} />
            🔴 Disconnected
          </div>
        )}

        <div style={{ fontSize: 11.5, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
          Last Scan: <span style={{ color: "#fff", fontWeight: 600 }}>{lastScanSec}s ago</span>
        </div>
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 20, background: "var(--border)", margin: "0 10px" }} />

      {/* Time */}
      <span className="time-display" style={{ marginRight: 16 }}>{dateStr} &nbsp; {timeStr}</span>

      {/* Actions */}
      <div className="header-actions" ref={notifRef}>
        <button className="header-btn" title="Search">🔍</button>
        
        {/* Notification Bell toggle */}
        <button
          className="header-btn"
          title="Notifications"
          onClick={() => setShowNotif(!showNotif)}
          style={{ position: "relative" }}
        >
          🔔
          {unreadCount > 0 && (
            <span style={{
              position: "absolute", top: 4, right: 4,
              width: 14, height: 14, borderRadius: "50%",
              background: "var(--accent-red)", color: "#fff",
              fontSize: 9, fontWeight: 800, display: "flex",
              alignItems: "center", justifyContent: "center",
              border: "2px solid var(--bg-card)"
            }}>{unreadCount}</span>
          )}
        </button>

        {/* Dynamic Notification Drawer */}
        {showNotif && (
          <div style={{
            position: "absolute", top: 52, right: 24,
            width: 320, background: "var(--bg-card)",
            border: "1px solid var(--border)", borderRadius: 12,
            boxShadow: "0 10px 30px rgba(0,0,0,0.5)", zIndex: 100,
            overflow: "hidden"
          }}>
            <div style={{
              padding: "12px 16px", background: "rgba(59, 126, 246, 0.05)",
              borderBottom: "1px solid var(--border)", display: "flex",
              justifyContent: "space-between", alignItems: "center"
            }}>
              <span style={{ fontWeight: 600, color: "#fff", fontSize: 13.5 }}>Security Alerts</span>
              {notifications.length > 0 && (
                <button
                  onClick={clearAll}
                  style={{
                    background: "none", border: "none", color: "var(--accent-blue)",
                    fontSize: 11, fontWeight: 500, cursor: "pointer"
                  }}
                >
                  Clear all
                </button>
              )}
            </div>

            <div style={{ maxHeight: 250, overflowY: "auto" }}>
              {notifications.length === 0 ? (
                <div style={{ padding: "24px 16px", textAlign: "center", color: "var(--text-muted)" }}>
                  No unread security alerts.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, unread: false } : item));
                    }}
                    style={{
                      padding: "12px 16px", borderBottom: "1px solid rgba(30,45,69,0.5)",
                      cursor: "pointer", background: n.unread ? "rgba(59, 126, 246, 0.03)" : "none",
                      transition: "background 0.2s"
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.02)"}
                    onMouseLeave={e => e.currentTarget.style.background = n.unread ? "rgba(59, 126, 246, 0.03)" : "none"}
                  >
                    <p style={{ fontSize: 12, color: n.unread ? "#fff" : "var(--text-secondary)", lineHeight: 1.4 }}>
                      {n.text}
                    </p>
                    <span style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginTop: 4 }}>
                      {n.time}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <button className="header-btn" title="Layout">⊞</button>

        {user && (
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "4px 10px",
            background: "rgba(255, 255, 255, 0.02)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            marginLeft: 8
          }}>
            <div style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 10,
              fontWeight: 800
            }}>
              {(user.username || "US").substring(0, 2).toUpperCase()}
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#fff", lineHeight: 1.1 }}>
                {user.username.charAt(0).toUpperCase() + user.username.slice(1)}
              </span>
              <span style={{ fontSize: 9.5, color: "var(--text-muted)", lineHeight: 1 }}>
                {user.role}
              </span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
