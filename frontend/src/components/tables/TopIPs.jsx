import { useEffect, useState } from "react";
import API from "../../services/api";
import { getDeviceName } from "../../utils/trafficLabel";

export default function TopIPs({ refreshTrigger }) {
  const [ips, setIPS] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const load = () => {
      API.get("/analytics/top-ips?limit=8")
        .then((r) => {
          setIPS(r.data || []);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    };
    load();
    const iv = setInterval(load, 5000);
    return () => clearInterval(iv);
  }, [refreshTrigger]);

  const max = ips[0]?.count || 1;

  return (
    <div className="card table-card">
      <div className="section-header">
        <div>
          <p className="section-title">Top Connected Devices</p>
          <p className="section-sub">By connection volume · identified devices</p>
        </div>
      </div>

      {loading && <p className="state-msg">Loading devices—</p>}

      {!loading && ips.length === 0 && (
        <p className="state-msg">No connected devices found in logs.</p>
      )}

      {ips.map((item, i) => {
        const deviceName = getDeviceName(item.ip);
        return (
          <div key={item.ip} className="ip-row">
            <span className="ip-rank">#{i + 1}</span>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontWeight: 700, color: "#fff", fontSize: 12.5 }}>
                {deviceName}
              </span>
              <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--text-muted)" }}>
                {item.ip}
              </span>
            </div>
            <span className="ip-count">{item.count} conns</span>
            <div className="ip-bar-mini">
              <div className="ip-bar-fill" style={{ width: `'{(item.count / max) * 100}%`}} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
