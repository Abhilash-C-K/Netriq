import { useState, useEffect, useRef } from "react";
import API from "../../services/api";

function Sidebar({ active, setActive, hasNewReport, setHasNewReport, user, onLogout }) {
  const [attacksCount, setAttacksCount] = useState(0);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const profileRef = useRef(null);

  // Close profile menu if clicked outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Poll actual attack numbers from the database to show in the sidebar badge (only if authenticated)
  useEffect(() => {
    if (!user) return;
    let mounted = true;

    const load = () => {
      API.get("/dashboard")
        .then((r) => {
          if (mounted) {
            setAttacksCount(r.data.attacks || 0);
          }
        })
        .catch(() => {});
    };

    load();
    const iv = setInterval(load, 5000);
    return () => { mounted = false; clearInterval(iv); };
  }, [user]);

  // Determine navigation items based on user role
  const role = user?.role || "Viewer";

  const navItems = [
    { icon: "⊞", label: "Dashboard",     badge: null },
    { icon: "📅", label: "History",       badge: null },
    { icon: "📈", label: "Analytics",     badge: null },
    { icon: "🛡️", label: "Incidents",     badge: null },
    { icon: "🧠", label: "AI Performance", badge: null },
  ];

  if (role === "Admin" || role === "SOC Analyst") {
    navItems.push({ icon: "📡", label: "Monitoring", badge: null });
    navItems.push({ icon: "📊", label: "Reports", badge: "report" });
  }

  if (role === "Admin") {
    navItems.push({ icon: "⚙", label: "Settings", badge: null });
    navItems.push({ icon: "👤", label: "Users", badge: null });
  }

  const userInitials = (user?.username || "US").substring(0, 2).toUpperCase();
  const userName = user?.username ? user.username.charAt(0).toUpperCase() + user.username.slice(1) : "Guest";

  return (
    <nav className="sidebar" style={{ position: "relative" }}>
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-icon">🛡️</div>
        <span className="brand-name">NETRIQ</span>
      </div>

      {/* Nav */}
      <div className="sidebar-section-label">Navigation</div>
      <div className="sidebar-nav">
        {navItems.map((item) => {
          let badge = null;
          let isReportBadge = false;

          if (item.label === "Threats") {
            badge = attacksCount > 0 ? String(attacksCount) : null;
          } else if (item.label === "Reports" && hasNewReport) {
            badge = "NEW";
            isReportBadge = true;
          }

          return (
            <button
              key={item.label}
              className={`nav-item${active === item.label ? " active" : ""}`}
              onClick={() => {
                setActive(item.label);
                if (item.label === "Reports") {
                  setHasNewReport(false);
                }
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {badge && (
                <span
                  className="nav-badge"
                  style={{
                    background: isReportBadge ? "var(--accent-blue)" : "var(--accent-red)",
                    color: "#fff",
                    fontSize: isReportBadge ? "9px" : "10px",
                    fontWeight: 700,
                    padding: isReportBadge ? "2px 6px" : "1px 6px",
                    borderRadius: 10
                  }}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Analyst Row with interactive Profile Dropdown */}
      <div className="sidebar-footer" ref={profileRef}>
        {showProfileMenu && (
          <div style={{
            position: "absolute", bottom: 62, left: 16,
            width: 200, background: "var(--bg-card)",
            border: "1px solid var(--border)", borderRadius: 10,
            boxShadow: "0 8px 24px rgba(0,0,0,0.5)", zIndex: 110,
            overflow: "hidden", padding: 6
          }}>
            <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border)" }}>
              <p style={{ fontSize: 13, color: "#fff", fontWeight: 600 }}>{userName}</p>
              <p style={{ fontSize: 11, color: "var(--text-muted)" }}>{role}</p>
            </div>
            
            {role === "Admin" && (
              <button
                onClick={() => { setActive("Settings"); setShowProfileMenu(false); }}
                style={{
                  width: "100%", background: "none", border: "none",
                  textAlign: "left", padding: "8px 12px", fontSize: 12.5,
                  color: "var(--text-secondary)", cursor: "pointer",
                  borderRadius: 6, display: "block"
                }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}
                onMouseLeave={e => e.currentTarget.style.background = "none"}
              >
                ⚙️ Account Settings
              </button>
            )}

            <button
              onClick={() => { onLogout(); setShowProfileMenu(false); }}
              style={{
                width: "100%", background: "none", border: "none",
                textAlign: "left", padding: "8px 12px", fontSize: 12.5,
                color: "var(--accent-red)", cursor: "pointer",
                borderRadius: 6, display: "block"
              }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(239, 68, 68, 0.05)"}
              onMouseLeave={e => e.currentTarget.style.background = "none"}
            >
              🚪 Sign Out
            </button>
          </div>
        )}

        <div className="user-row" onClick={() => setShowProfileMenu(!showProfileMenu)}>
          <div className="user-avatar" style={{
            background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))",
            boxShadow: "0 0 10px rgba(59, 126, 246, 0.3)"
          }}>
            {userInitials}
          </div>
          <div className="user-info">
            <div className="user-name">{userName}</div>
            <div className="user-role">{role}</div>
          </div>
        </div>
      </div>
    </nav>
  );
}

export default Sidebar;
