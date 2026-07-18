import { useState } from "react";
import API from "../../services/api";

export default function Reports({ setHasNewReport }) {
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingCsv, setLoadingCsv] = useState(false);
  const [loadingExcel, setLoadingExcel] = useState(false);

  // Trigger real downloadable compiled endpoints from FastAPI using authenticated API
  const handlePdfDownload = () => {
    setLoadingPdf(true);
    API.get("/reports/download/pdf", { responseType: "blob" })
      .then((res) => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", "netriq_threat_report.pdf");
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (setHasNewReport) {
          setHasNewReport(true); // show the NEW badge on Sidebar reports tab
        }
        setLoadingPdf(false);
      })
      .catch((err) => {
        console.error("PDF download failed:", err);
        setLoadingPdf(false);
      });
  };

  const handleExcelDownload = () => {
    setLoadingExcel(true);
    API.get("/reports/download/xlsx", { responseType: "blob" })
      .then((res) => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", "netriq_threat_report.xlsx");
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (setHasNewReport) {
          setHasNewReport(true);
        }
        setLoadingExcel(false);
      })
      .catch((err) => {
        console.error("Excel download failed:", err);
        setLoadingExcel(false);
      });
  };

  const handleCsvDownload = () => {
    setLoadingCsv(true);
    API.get("/reports/download/csv", { responseType: "blob" })
      .then((res) => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", "netriq_threat_report.csv");
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (setHasNewReport) {
          setHasNewReport(true);
        }
        setLoadingCsv(false);
      })
      .catch((err) => {
        console.error("CSV download failed:", err);
        setLoadingCsv(false);
      });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#fff" }}>📊 Compliance & Reports</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Export CSV summaries, generate Excel sheets, and compile executive PDF audit documents directly from MongoDB logs.
          </p>
        </div>
      </div>

      {/* Report Types Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
        {/* Generate Report - PDF */}
        <div className="card" style={{ padding: 25, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff", marginBottom: 12 }}>Executive PDF Audit</h3>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Generates a comprehensive PDF document formatting all threats, severity levels, active quarantines, and system timestamps.
            </p>
          </div>
          <button
            onClick={handlePdfDownload}
            disabled={loadingPdf}
            style={{
              background: "var(--accent-blue)",
              border: "none",
              color: "#fff",
              padding: "10px 18px",
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              marginTop: 20,
              transition: "opacity 0.2s"
            }}
          >
            {loadingPdf ? "COMPILING PDF..." : "GENERATE PDF REPORT"}
          </button>
        </div>

        {/* Export Data - Excel */}
        <div className="card" style={{ padding: 25, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff", marginBottom: 12 }}>Excel Data sheet</h3>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Download threat logs parsed into standard rows and columns for spreadsheet audits, pivot charts, and filter analysis.
            </p>
          </div>
          <button
            onClick={handleExcelDownload}
            disabled={loadingExcel}
            style={{
              background: "none",
              border: "1px solid var(--accent-orange)",
              color: "var(--accent-orange)",
              padding: "10px 18px",
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              marginTop: 20,
              transition: "background 0.2s"
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "rgba(249, 115, 22, 0.1)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "none";
            }}
          >
            {loadingExcel ? "GENERATING XLSX..." : "DOWNLOAD EXCEL SHEET"}
          </button>
        </div>

        {/* Export Data - CSV */}
        <div className="card" style={{ padding: 25, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff", marginBottom: 12 }}>Raw Log CSV</h3>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              Export prediction records including source/destination IP addresses, protocol types, actions, and raw model confidence rankings.
            </p>
          </div>
          <button
            onClick={handleCsvDownload}
            disabled={loadingCsv}
            style={{
              background: "none",
              border: "1px solid var(--border)",
              color: "#fff",
              padding: "10px 18px",
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              marginTop: 20,
              transition: "background 0.2s"
            }}
            onMouseEnter={e => e.currentTarget.style.background = "var(--border)"}
            onMouseLeave={e => e.currentTarget.style.background = "none"}
          >
            {loadingCsv ? "EXPORTING CSV..." : "DOWNLOAD CSV SHEET"}
          </button>
        </div>
      </div>

      {/* Compliance Overview */}
      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, color: "#fff", marginBottom: 15 }}>ISO 27001 Security Audit Status</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {[
            { control: "A.12.6.1 Management of technical vulnerabilities", status: "COMPLIANT", color: "var(--accent-green)" },
            { control: "A.13.1.1 Network controls and firewalls", status: "COMPLIANT", color: "var(--accent-green)" },
            { control: "A.12.4.1 Logging and event monitoring", status: "VERIFYING", color: "var(--accent-orange)" },
          ].map(c => (
            <div key={c.control} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
              <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{c.control}</span>
              <span style={{
                fontSize: 10,
                fontWeight: 700,
                color: c.color,
                background: `${c.color}20`,
                border: `1px solid ${c.color}35`,
                padding: "2px 8px",
                borderRadius: 4
              }}>{c.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
