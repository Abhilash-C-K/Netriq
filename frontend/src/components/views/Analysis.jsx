import { useEffect, useState } from "react";
import API from "../../services/api";

export default function Analysis() {
  const [threshold, setThreshold] = useState(0.85);
  const [modelInfo, setModelInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updating, setUpdating] = useState(false);

  // Fetch initial model metadata and threshold settings
  const loadData = () => {
    API.get("/model-info")
      .then((r) => {
        setModelInfo(r.data);
        setError(false);
      })
      .catch(() => setError(true));

    API.get("/settings")
      .then((r) => {
        // Convert integer/float threshold (e.g. 85.0) to decimal ratio (e.g. 0.85)
        const t = r.data.threshold || 85.0;
        setThreshold(t / 100.0);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update backend threshold configurations on slider adjustment release
  const handleThresholdChange = (newVal) => {
    setThreshold(newVal);
    setUpdating(true);
    
    // Scale threshold from 0.0-1.0 ratio to 0-100 percentage for risk calculations
    const pct = Math.round(newVal * 100);

    API.put("/settings", {
      threshold: pct,
      active_model: modelInfo?.parameters?.algorithm || "Random Forest (Production)",
      refresh_rate: "3s"
    })
      .then(() => {
        setUpdating(false);
      })
      .catch(() => {
        setUpdating(false);
      });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>🔍 Security & ML Analysis</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>Feature importances, detection thresholds, and Random Forest classifier details.</p>
        </div>
      </div>

      {loading && <p className="state-msg">Loading ML model insights...</p>}
      {error && <p className="state-msg" style={{ color: "var(--accent-red)" }}>⚠ Failed to connect to backend model services.</p>}

      {!loading && !error && modelInfo && (
        <>
          <div className="two-col">
            {/* Model explainability (Feature Importance) */}
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>Feature Importance weights</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 14, maxHeight: 320, overflowY: "auto", paddingRight: 6 }}>
                {modelInfo.features.map((f) => {
                  const pct = Math.round(f.importance * 100);
                  return (
                    <div key={f.name}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{f.name}</span>
                        <span style={{ fontSize: 11.5, color: "var(--accent-blue)", fontWeight: 600 }}>{pct}% weight</span>
                      </div>
                      <div className="bar-track" style={{ height: 6 }}>
                        <div className="bar-fill" style={{ width: `${pct}%`, background: "var(--accent-blue)" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Model Thresholds & tuning */}
            <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>Classifier Threshold tuning</h3>
                <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 15, lineHeight: 1.5 }}>
                  Tune the probability cutoff threshold. Higher threshold reduces false positives but might miss subtle attacks.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, margin: "20px 0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span style={{ color: "var(--text-muted)" }}>Current Threshold:</span>
                    <span style={{ color: "#fff", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                      {Math.round(threshold * 100)}%
                      {updating && <span style={{ fontSize: 9, color: "var(--text-muted)", fontWeight: 400 }}>updating...</span>}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.50"
                    max="0.99"
                    step="0.01"
                    value={threshold}
                    onChange={(e) => setThreshold(parseFloat(e.target.value))}
                    onMouseUp={(e) => handleThresholdChange(parseFloat(e.target.value))}
                    onTouchEnd={(e) => handleThresholdChange(parseFloat(e.target.value))}
                    style={{
                      width: "100%",
                      accentColor: "var(--accent-blue)",
                      cursor: "pointer",
                      height: 6,
                      borderRadius: 3,
                      background: "var(--border)"
                    }}
                  />
                </div>
              </div>
              <div style={{ background: "rgba(59, 126, 246, 0.05)", border: "1px dashed rgba(59,126,246,0.3)", borderRadius: 10, padding: 15 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--accent-blue)" }}>AI Recommendation:</span>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4, lineHeight: 1.4 }}>
                  Threshold is linked directly to the FastAPI risk processor. Raising this decreases blocked rows. Recommended threshold is **85%**.
                </p>
              </div>
            </div>
          </div>

          {/* Model architecture details */}
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>ML Model Parameters</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              {[
                { param: "Classifier Algorithm", val: modelInfo.parameters.algorithm },
                { param: "Estimators count", val: `${modelInfo.parameters.estimators} decision trees` },
                { param: "Max depth", val: modelInfo.parameters.max_depth },
                { param: "Feature count", val: `${modelInfo.parameters.feature_count} parameters` },
                { param: "Accuracy Score", val: `${modelInfo.accuracy}%` },
                { param: "Integration Type", val: "Uvicorn Pipeline" },
              ].map(p => (
                <div key={p.param} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
                  <p style={{ fontSize: 11, color: "var(--text-muted)" }}>{p.param}</p>
                  <p style={{ fontSize: 14, color: "#fff", fontWeight: 600, marginTop: 2 }}>{p.val}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
