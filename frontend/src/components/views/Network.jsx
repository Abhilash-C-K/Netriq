import { useEffect, useState } from "react";
import API from "../../services/api";

export default function Network() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      API.get("/network-stats")
        .then((r) => {
          if (mounted) {
            setStats(r.data);
            setLoading(false);
            setError(false);
          }
        })
        .catch(() => {
          if (mounted) {
            setLoading(false);
            setError(true);
          }
        });
    };
    load();
    const iv = setInterval(load, 3000);
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>🌐 Network Hub</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>Socket interfaces, port configurations, and bandwidth breakdown.</p>
        </div>
      </div>

      {loading && <p className="state-msg">Loading network statistics...</p>}
      {error && <p className="state-msg" style={{ color: "var(--accent-red)" }}>⚠ Failed to load network statistics from backend.</p>}

      {!loading && !error && stats && (
        <>
          {/* Summary Metrics */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-blue)" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>Avg Bandwidth Rate</p>
              <h2 style={{ fontSize: 28, fontWeight: 800, color: "#fff", marginTop: 6, textShadow: "0 0 12px rgba(59, 126, 246, 0.4)" }}>
                {(stats.bandwidth / 1000).toFixed(1)} KB/s
              </h2>
            </div>
            <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-cyan)" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>Avg Packet Rate</p>
              <h2 style={{ fontSize: 28, fontWeight: 800, color: "#fff", marginTop: 6, textShadow: "0 0 12px rgba(0, 200, 224, 0.4)" }}>
                {stats.packet_rate.toLocaleString()} pkt/s
              </h2>
            </div>
            <div className="card" style={{ padding: 18, borderTop: "3px solid var(--accent-purple)" }}>
              <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>Connection Rate</p>
              <h2 style={{ fontSize: 28, fontWeight: 800, color: "#fff", marginTop: 6, textShadow: "0 0 12px rgba(124, 58, 237, 0.4)" }}>
                {stats.conn_rate} flows/s
              </h2>
            </div>
          </div>

          {/* Grid: Bandwidth by interface & Protocols */}
          <div className="two-col">
            {/* Bandwidth distribution */}
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>Bandwidth by Interface</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {[
                  { iface: "WAN Interface (eth0)", bytes: `${(stats.bandwidth / 1000 * 0.7).toFixed(1)} KB/s`, pct: 70, color: "var(--accent-blue)" },
                  { iface: "Local LAN (eth1)", bytes: `${(stats.bandwidth / 1000 * 0.25).toFixed(1)} KB/s`, pct: 25, color: "var(--accent-cyan)" },
                  { iface: "DMZ VLAN (vlan10)", bytes: `${(stats.bandwidth / 1000 * 0.05).toFixed(1)} KB/s`, pct: 5, color: "var(--accent-purple)" },
                ].map(iface => (
                  <div key={iface.iface}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{iface.iface}</span>
                      <span style={{ fontSize: 12, color: "#fff", fontWeight: 600 }}>{iface.bytes}</span>
                    </div>
                    <div className="bar-track" style={{ height: 6 }}>
                      <div className="bar-fill" style={{ width: `${iface.pct}%`, background: iface.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Protocol metrics */}
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>Protocol Distribution</h3>
              <div style={{ display: "flex", gap: 20, alignItems: "center", justifyContent: "space-around", minHeight: 100 }}>
                <div style={{ textAlign: "center" }}>
                  <h1 style={{ color: "var(--accent-blue)", fontSize: 36, fontWeight: 800, textShadow: "0 0 16px rgba(59,126,246,0.3)" }}>
                    {stats.protocols.tcp}%
                  </h1>
                  <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>TCP Protocol</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <h1 style={{ color: "var(--accent-cyan)", fontSize: 36, fontWeight: 800, textShadow: "0 0 16px rgba(0,200,224,0.3)" }}>
                    {stats.protocols.udp}%
                  </h1>
                  <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>UDP Protocol</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <h1 style={{ color: "var(--accent-purple)", fontSize: 36, fontWeight: 800, textShadow: "0 0 16px rgba(124,58,237,0.3)" }}>
                    {stats.protocols.icmp}%
                  </h1>
                  <p style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>ICMP / Other</p>
                </div>
              </div>
            </div>
          </div>

          {/* Grid: Top Source Ports & Top Destination Ports */}
          <div className="two-col">
            {/* Top Source Ports */}
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 12 }}>Top Source Ports</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {stats.top_src_ports.map((p, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.03)", paddingBottom: 6 }}>
                    <span style={{ fontSize: 12.5, fontFamily: "monospace", color: "var(--text-secondary)" }}>Port {p.port}</span>
                    <span style={{ fontSize: 12, color: "#fff", fontWeight: 600 }}>{p.count} connections</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Destination Ports */}
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 12 }}>Top Destination Ports</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {stats.top_dst_ports.map((p, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.03)", paddingBottom: 6 }}>
                    <span style={{ fontSize: 12.5, fontFamily: "monospace", color: "var(--text-secondary)" }}>Port {p.port}</span>
                    <span style={{ fontSize: 12, color: "#fff", fontWeight: 600 }}>{p.count} connections</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Ports Table */}
          <div className="card table-card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: "#fff", marginBottom: 15 }}>Active Services & Port Bindings</h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Port Name</th>
                  <th>Inbound Data</th>
                  <th>Outbound Data</th>
                  <th>Active Sockets</th>
                  <th>Risk Rating</th>
                </tr>
              </thead>
              <tbody>
                {stats.port_traffic.map((p, i) => (
                  <tr key={i}>
                    <td style={{ color: "#fff", fontWeight: 600 }}>{p.port}</td>
                    <td>{p.inbound}</td>
                    <td>{p.outbound}</td>
                    <td style={{ color: "var(--text-primary)" }}>{p.active} connections</td>
                    <td>
                      <span className={`badge ${
                        p.risk === "High" ? "badge-critical" : "badge-normal"
                      }`}>
                        {p.risk}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
