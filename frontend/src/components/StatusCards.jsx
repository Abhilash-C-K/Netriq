import { useEffect, useState } from "react";
import API from "../services/api";

function StatusCards() {
  const [stats, setStats] = useState({
    total_logs: 0,
    attacks: 0,
    normal: 0,
    critical: 0,
  });

  useEffect(() => {

  const loadDashboard = () => {
    API.get("/dashboard")
      .then((response) => {
        setStats(response.data);
      })
      .catch((error) => {
        console.error(error);
      });
  };

  loadDashboard();

  const interval = setInterval(loadDashboard, 5000);

  return () => clearInterval(interval);

}, []);

  const cards = [
    { title: "Total Logs", value: stats.total_logs },
    { title: "Attacks", value: stats.attacks },
    { title: "Normal", value: stats.normal },
    { title: "Critical", value: stats.critical },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(4,1fr)",
        gap: "20px",
      }}
    >
      {cards.map((card) => (
        <div
          key={card.title}
          style={{
            background: "#1e293b",
            padding: "20px",
            borderRadius: "10px",
          }}
        >
          <h3>{card.title}</h3>
          <h1>{card.value}</h1>
        </div>
      ))}
    </div>
  );
}

export default StatusCards;