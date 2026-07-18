import { useEffect, useState } from "react";
import API from "../../services/api";



export default function TopIPs({ refreshTrigger }) {
  const [ips, setIPs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      API.get("/analytics/top-ips?limit=8")
        .then((r) => {
          setIPs(r.data || []);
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
          <p className="section-title">Top Source IPs</p>
          <p className="section-sub">By connection count · from logs</p>
        </div>
      </div>

      {loading && <p className="state-msg">Loading…</p>}

      {!loading && ips.length === 0 && (
        <p className="state-msg">No source IPs found in log data.</p>
      )}

      {ips.map((item, i) => (
        <div key={item.ip} className="ip-row">
          <span className="ip-rank">#{i + 1}</span>
          <span className="ip-addr">{item.ip}</span>
          <span className="ip-count">{item.count} conn</span>
          <div className="ip-bar-mini">
            <div className="ip-bar-fill" style={{ width: `${(item.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
