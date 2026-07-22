export function getDataBadge(item) {
  if (!item) {
    return { type: "DEMO", label: "🔵 DEMO SEEDED ENTRY", color: "#3b7ef6", bg: "rgba(59, 126, 246, 0.15)", border: "rgba(59, 126, 246, 0.3)" };
  }

  const isLive = item.is_live === true || item.source === "live_capture" || item.capture_source === "scapy" || item.capture_source === "npcap";
  const isSimulated = item.is_simulated === true || item.source === "dataset_simulation" || item.domain || item.dataset_name;

  if (isLive) {
    return { type: "LIVE", label: "🟢 LIVE CAPTURE", color: "#10b981", bg: "rgba(16, 185, 129, 0.15)", border: "rgba(16, 185, 129, 0.3)" };
  } else if (isSimulated) {
    return { type: "SIMULATED", label: "🟡 SIMULATED DATASET", color: "#eab308", bg: "rgba(234, 179, 8, 0.15)", border: "rgba(234, 179, 8, 0.3)" };
  } else {
    return { type: "DEMO", label: "🔵 HARDCODED DEMO ENTRY", color: "#3b7ef6", bg: "rgba(59, 126, 246, 0.15)", border: "rgba(59, 126, 246, 0.3)" };
  }
}