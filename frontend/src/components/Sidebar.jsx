function Sidebar() {
  return (
    <div
      style={{
        width: "220px",
        background: "#1e293b",
        padding: "20px",
        borderRadius: "10px",
        minHeight: "80vh",
      }}
    >
      <h2>NETRIQ</h2>

      <hr />

      <p>🏠 Dashboard</p>

      <p>📡 Monitoring</p>

      <p>⚠ Threats</p>

      <p>📊 Reports</p>

      <p>⚙ Settings</p>
    </div>
  );
}

export default Sidebar;