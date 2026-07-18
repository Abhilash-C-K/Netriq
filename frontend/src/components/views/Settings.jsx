import { useEffect, useState } from "react";
import API from "../../services/api";

export default function Settings() {
  const [backendUrl, setBackendUrl] = useState("http://127.0.0.1:8000");
  const [refreshRate, setRefreshRate] = useState("3s");
  const [activeModel, setActiveModel] = useState("Random Forest (Production)");
  const [threshold, setThreshold] = useState(85);
  const [autoResponse, setAutoResponse] = useState(false);
  const [responseMode, setResponseMode] = useState("Simulation");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load configuration from backend settings on mount
  useEffect(() => {
    API.get("/settings")
      .then((r) => {
        setRefreshRate(r.data.refresh_rate || "3s");
        setActiveModel(r.data.active_model || "Random Forest (Production)");
        setThreshold(r.data.threshold || 85);
        setAutoResponse(r.data.auto_response || false);
        setResponseMode(r.data.response_mode || "Simulation");
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const handleSave = () => {
    setSaving(true);
    // PUT updated parameters to the server settings store
    API.put("/settings", {
      threshold: parseFloat(threshold),
      active_model: activeModel,
      refresh_rate: refreshRate,
      auto_response: autoResponse,
      response_mode: responseMode
    })
      .then(() => {
        setSaving(false);
        alert("Configuration saved successfully and synced to NETRIQ response engine!");
      })
      .catch((err) => {
        setSaving(false);
        console.error("Save settings failed:", err);
        alert("Failed to save settings. Is the backend running?");
      });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>⚙️ System Settings</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>API endpoints, socket polling frequency, and active neural/classifier bundles.</p>
        </div>
      </div>

      {loading ? (
        <p className="state-msg">Fetching configuration profiles...</p>
      ) : (
        <>
          <div className="two-col">
            {/* Connection Settings */}
            <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>Server Connections</h3>
              
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>FastAPI Endpoint Address</label>
                <input
                  type="text"
                  value={backendUrl}
                  onChange={(e) => setBackendUrl(e.target.value)}
                  style={{
                    background: "#0d1526",
                    border: "1px solid var(--border)",
                    color: "#fff",
                    padding: "8px 12px",
                    borderRadius: 6,
                    fontSize: 13,
                    outline: "none"
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Socket Refresh Rate</label>
                <select
                  value={refreshRate}
                  onChange={(e) => setRefreshRate(e.target.value)}
                  style={{
                    background: "#0d1526",
                    border: "1px solid var(--border)",
                    color: "#fff",
                    padding: "8px 12px",
                    borderRadius: 6,
                    fontSize: 13,
                    outline: "none"
                  }}
                >
                  <option value="1s">1 second (High CPU)</option>
                  <option value="3s">3 seconds (Recommended)</option>
                  <option value="5s">5 seconds (Eco Mode)</option>
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Risk Assessment Threshold (%)</label>
                <input
                  type="number"
                  min="50"
                  max="99"
                  value={threshold}
                  onChange={(e) => setThreshold(parseInt(e.target.value) || 85)}
                  style={{
                    background: "#0d1526",
                    border: "1px solid var(--border)",
                    color: "#fff",
                    padding: "8px 12px",
                    borderRadius: 6,
                    fontSize: 13,
                    outline: "none"
                  }}
                />
              </div>

              <button
                onClick={handleSave}
                disabled={saving}
                style={{
                  background: "var(--accent-blue)",
                  border: "none",
                  color: "#fff",
                  padding: "10px",
                  borderRadius: 6,
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 600,
                  marginTop: 10
                }}
              >
                {saving ? "SAVING CONFIGURATION..." : "SAVE CONNECTION SETTINGS"}
              </button>
            </div>

            {/* AI Classifier Models & SOAR Orchestration */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              
              {/* Active AI Classifier */}
              <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>Active AI Classifier</h3>
                
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {[
                    "Random Forest (Production)",
                    "Decision Tree (Testing)",
                    "Neural Network Multiclass (Sandbox)",
                  ].map(model => (
                    <label
                      key={model}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: 12,
                        borderRadius: 8,
                        background: activeModel === model ? "rgba(59, 126, 246, 0.08)" : "#0d1526",
                        border: `1px solid ${activeModel === model ? "var(--accent-blue)" : "var(--border)"}`,
                        cursor: "pointer"
                      }}
                    >
                      <input
                        type="radio"
                        name="model_selection"
                        checked={activeModel === model}
                        onChange={() => setActiveModel(model)}
                        style={{ accentColor: "var(--accent-blue)" }}
                      />
                      <span style={{ fontSize: 13, color: "#fff", fontWeight: 500 }}>{model}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Automated Response Engine Settings (SOAR) */}
              <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff" }}>🤖 Threat Response & Firewall (SOAR)</h3>
                
                {/* Auto Response mode */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "#0d1526", borderRadius: 6, border: "1px solid var(--border)" }}>
                  <div>
                    <strong style={{ fontSize: 13, color: "#fff", display: "block" }}>Auto Response Mode</strong>
                    <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>AI automatically blocks critical attacks on detection.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoResponse}
                    onChange={(e) => setAutoResponse(e.target.checked)}
                    style={{ width: 18, height: 18, cursor: "pointer", accentColor: "var(--accent-blue)" }}
                  />
                </div>

                {/* Response Mode selection */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Response Execution Mode</label>
                  <select
                    value={responseMode}
                    onChange={(e) => setResponseMode(e.target.value)}
                    style={{
                      background: "#0d1526",
                      border: "1px solid var(--border)",
                      color: "#fff",
                      padding: "8px 12px",
                      borderRadius: 6,
                      fontSize: 13,
                      outline: "none"
                    }}
                  >
                    <option value="Simulation">Simulation Mode (Default - No Firewall changes)</option>
                    <option value="Live">Live Mode (Applies Windows Firewall rules)</option>
                  </select>
                </div>
              </div>

            </div>
          </div>

          {/* Diagnostics */}
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>System Diagnostics</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              {[
                { tag: "Uvicorn Engine", val: "Online", col: "var(--accent-green)" },
                { tag: "FastAPI version", val: "v0.139.0", col: "#fff" },
                { tag: "Python Shell", val: "v3.13.0", col: "#fff" },
                { tag: "Vite Client", val: "v8.1.3", col: "#fff" },
                { tag: "CORS Config", val: "Allow-Origins [*]", col: "var(--accent-green)" },
                { tag: "Dataset Size", val: "100k entries", col: "#fff" },
              ].map(diag => (
                <div key={diag.tag} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
                  <p style={{ fontSize: 11, color: "var(--text-muted)" }}>{diag.tag}</p>
                  <p style={{ fontSize: 14, color: diag.col, fontWeight: 600, marginTop: 2 }}>{diag.val}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
