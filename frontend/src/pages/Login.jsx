import { useState } from "react";
import API from "../services/api";

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Please fill in both username and password fields.");
      return;
    }

    setLoading(true);
    setError(null);

    // Call /login backend endpoint
    API.post("/login", {
      username: username.trim(),
      password: password
    })
      .then((res) => {
        setLoading(false);
        const { access_token, user } = res.data;
        onLoginSuccess(access_token, user);
      })
      .catch((err) => {
        setLoading(false);
        console.error("Login failed:", err);
        if (err.response && err.response.data && err.response.data.detail) {
          setError(err.response.data.detail);
        } else {
          setError("Connection failed. Is the NETRIQ backend server active?");
        }
      });
  };

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      background: "radial-gradient(circle at center, #0d1526 0%, #050911 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Inter', sans-serif",
      color: "var(--text-primary)"
    }}>
      {/* Background glowing vectors */}
      <div style={{
        position: "absolute",
        width: 400,
        height: 400,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(59, 126, 246, 0.08) 0%, transparent 70%)",
        top: "20%",
        left: "30%",
        pointerEvents: "none"
      }} />
      <div style={{
        position: "absolute",
        width: 350,
        height: 350,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(0, 200, 224, 0.06) 0%, transparent 70%)",
        bottom: "15%",
        right: "25%",
        pointerEvents: "none"
      }} />

      {/* Login Card */}
      <div className="card" style={{
        width: 380,
        padding: "36px 32px",
        background: "rgba(17, 28, 48, 0.65)",
        backdropFilter: "blur(16px)",
        border: "1px solid var(--border)",
        borderRadius: 20,
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5), 0 0 20px rgba(59, 126, 246, 0.05)",
        display: "flex",
        flexDirection: "column",
        gap: 24,
        zIndex: 5
      }}>
        {/* Brand */}
        <div style={{ textAlign: "center" }}>
          <div style={{
            width: 46,
            height: 46,
            background: "linear-gradient(135deg, var(--accent-blue), var(--accent-cyan))",
            borderRadius: 12,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 22,
            boxShadow: "0 0 24px rgba(59, 126, 246, 0.4)",
            marginBottom: 14
          }}>
            🛡️
          </div>
          <h2 style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: "0.08em",
            background: "linear-gradient(90deg, #fff, var(--accent-cyan))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            margin: 0
          }}>
            NETRIQ SECURE
          </h2>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 6 }}>
            Enterprise Threat Detection Portal
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          
          {error && (
            <div style={{
              background: "rgba(239, 68, 68, 0.08)",
              border: "1px solid rgba(239, 68, 68, 0.25)",
              borderRadius: 8,
              padding: "10px 12px",
              color: "var(--accent-red)",
              fontSize: 12,
              lineHeight: 1.4,
              textAlign: "center"
            }}>
              {error}
            </div>
          )}

          {/* Username */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 11.5, color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              disabled={loading}
              style={{
                background: "#0d1526",
                border: "1px solid var(--border)",
                color: "#fff",
                padding: "10px 14px",
                borderRadius: 8,
                fontSize: 13.5,
                outline: "none",
                transition: "border-color 0.2s",
                width: "100%"
              }}
              onFocus={(e) => e.target.style.borderColor = "var(--accent-blue)"}
              onBlur={(e) => e.target.style.borderColor = "var(--border)"}
            />
          </div>

          {/* Password */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 11.5, color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={loading}
              style={{
                background: "#0d1526",
                border: "1px solid var(--border)",
                color: "#fff",
                padding: "10px 14px",
                borderRadius: 8,
                fontSize: 13.5,
                outline: "none",
                transition: "border-color 0.2s",
                width: "100%"
              }}
              onFocus={(e) => e.target.style.borderColor = "var(--accent-blue)"}
              onBlur={(e) => e.target.style.borderColor = "var(--border)"}
            />
          </div>

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              background: "linear-gradient(90deg, var(--accent-blue), var(--accent-cyan))",
              border: "none",
              color: "#fff",
              padding: "12px 16px",
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              transition: "transform 0.2s, box-shadow 0.2s, opacity 0.2s",
              boxShadow: "0 4px 16px rgba(59, 126, 246, 0.2)",
              marginTop: 10,
              opacity: loading ? 0.7 : 1
            }}
            onMouseEnter={(e) => e.target.style.boxShadow = "0 6px 20px rgba(59, 126, 246, 0.3)"}
            onMouseLeave={(e) => e.target.style.boxShadow = "0 4px 16px rgba(59, 126, 246, 0.2)"}
          >
            {loading ? "Authenticating Session..." : "Secure Login"}
          </button>
        </form>

        {/* Demo Accounts Notice */}
        <div style={{
          borderTop: "1px dashed var(--border)",
          paddingTop: 16,
          fontSize: 11,
          color: "var(--text-muted)",
          textAlign: "center",
          lineHeight: 1.5
        }}>
          Authorized access only. Default roles:<br />
          <span style={{ color: "var(--text-secondary)" }}>admin</span> / <span style={{ color: "var(--text-secondary)" }}>analyst</span> / <span style={{ color: "var(--text-secondary)" }}>viewer</span>
        </div>
      </div>
    </div>
  );
}
