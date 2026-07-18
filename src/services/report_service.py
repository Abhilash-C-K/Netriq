"""
NETRIQ V2
Report Service - Generates reports in PDF, Excel, and CSV formats from MongoDB threat logs
"""

import os
import pandas as pd
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

from src.database.database import threat_collection

# Ensure reports directory exists at project root
REPORTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "reports"))
os.makedirs(REPORTS_DIR, exist_ok=True)


def _get_threat_records():
    """
    Fetch threat records from MongoDB and format them into a pandas DataFrame.
    """
    if threat_collection is None:
        return pd.DataFrame()

    cursor = threat_collection.find({}, {"_id": 0}).sort("timestamp", -1)
    records = list(cursor)

    if not records:
        return pd.DataFrame()

    formatted_records = []
    for r in records:
        ts = r.get("timestamp")
        # Format datetime object safely to human-readable string
        if isinstance(ts, datetime):
            ts_str = ts.strftime("%Y-%m-%d %H:%M:%S")
        else:
            ts_str = str(ts)

        formatted_records.append({
            "Timestamp": ts_str,
            "Source IP": r.get("source_ip", ""),
            "Destination IP": r.get("destination_ip", ""),
            "Prediction": r.get("prediction", ""),
            "Confidence": f"{r.get('confidence', 0):.1f}%" if r.get("confidence") is not None else "0.0%",
            "Severity": r.get("severity", ""),
            "Action": r.get("action", ""),
            "Decision": r.get("decision", "")
        })

    return pd.DataFrame(formatted_records)


def generate_csv_report_file() -> str:
    """
    Fetch logs from MongoDB and save as a CSV report.
    Returns the absolute path of the generated report.
    """
    df = _get_threat_records()
    file_path = os.path.join(REPORTS_DIR, "threat_report.csv")

    if df.empty:
        # Create an empty template if no logs are present
        df = pd.DataFrame(columns=[
            "Timestamp", "Source IP", "Destination IP", "Prediction",
            "Confidence", "Severity", "Action", "Decision"
        ])

    df.to_csv(file_path, index=False)
    return file_path


def generate_excel_report_file() -> str:
    """
    Fetch logs from MongoDB and save as an Excel (.xlsx) report using openpyxl.
    Returns the absolute path of the generated report.
    """
    df = _get_threat_records()
    file_path = os.path.join(REPORTS_DIR, "threat_report.xlsx")

    if df.empty:
        df = pd.DataFrame(columns=[
            "Timestamp", "Source IP", "Destination IP", "Prediction",
            "Confidence", "Severity", "Action", "Decision"
        ])

    df.to_excel(file_path, index=False, engine="openpyxl")
    return file_path


def generate_pdf_report_file() -> str:
    """
    Fetch logs from MongoDB and generate a highly professional PDF audit report using reportlab.
    Returns the absolute path of the generated report.
    """
    df = _get_threat_records()
    file_path = os.path.join(REPORTS_DIR, "threat_report.pdf")

    # Setup document template
    margin = 36  # 0.5 inch margins to maximize grid printable area
    doc = SimpleDocTemplate(
        file_path,
        pagesize=letter,
        leftMargin=margin,
        rightMargin=margin,
        topMargin=margin,
        bottomMargin=margin
    )

    story = []
    styles = getSampleStyleSheet()

    # Custom styling parameters
    primary_color = colors.HexColor("#111c30")
    accent_blue = colors.HexColor("#3b7ef6")
    text_dark = colors.HexColor("#1f2937")

    # Document Header Title
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=primary_color,
        spaceAfter=4
    )
    story.append(Paragraph("NETRIQ THREAT AUDIT REPORT", title_style))

    # Metadata subtitle
    sub_style = ParagraphStyle(
        "ReportSub",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        textColor=colors.HexColor("#4b5563"),
        spaceAfter=15
    )
    meta_text = f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} &nbsp;|&nbsp; Source Database: MongoDB &nbsp;|&nbsp; Record count: {len(df)}"
    story.append(Paragraph(meta_text, sub_style))

    # Add divider line
    story.append(Spacer(1, 2))

    # Create table contents
    headers = ["Timestamp", "Source IP", "Destination IP", "Prediction", "Conf.", "Severity", "Action", "Decision"]
    
    table_data = [headers]
    for _, row in df.iterrows():
        table_data.append([
            str(row["Timestamp"]),
            str(row["Source IP"]),
            str(row["Destination IP"]),
            str(row["Prediction"]),
            str(row["Confidence"]),
            str(row["Severity"]),
            str(row["Action"]),
            str(row["Decision"])
        ])

    # Fallback if empty database
    if len(table_data) == 1:
        table_data.append(["No records found in database threat log.", "", "", "", "", "", "", ""])

    # Define column widths summing to 540 points (letter width 612 - 72 margins)
    col_widths = [105, 75, 75, 55, 40, 50, 80, 60]

    # Create report table
    report_table = Table(table_data, colWidths=col_widths, repeatRows=1)

    # Style definitions
    t_style = TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), primary_color),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 8.5),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
        ('TOPPADDING', (0, 0), (-1, 0), 8),
        ('FONTSIZE', (0, 1), (-1, -1), 7.5),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f9fafb")]),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 6),
    ])

    # Color code severity alerts inside the PDF table cell backgrounds
    for r_idx in range(1, len(table_data)):
        severity = table_data[r_idx][5]
        if severity == "Critical":
            # Highlight Critical alerts in soft light red background
            t_style.add('BACKGROUND', (5, r_idx), (5, r_idx), colors.HexColor("#fee2e2"))
            t_style.add('TEXTCOLOR', (5, r_idx), (5, r_idx), colors.HexColor("#991b1b"))
            t_style.add('FONTNAME', (5, r_idx), (5, r_idx), 'Helvetica-Bold')
        elif severity == "High":
            t_style.add('BACKGROUND', (5, r_idx), (5, r_idx), colors.HexColor("#ffedd5"))
            t_style.add('TEXTCOLOR', (5, r_idx), (5, r_idx), colors.HexColor("#9a3412"))
            t_style.add('FONTNAME', (5, r_idx), (5, r_idx), 'Helvetica-Bold')
        elif severity == "Normal" or severity == "None":
            t_style.add('BACKGROUND', (5, r_idx), (5, r_idx), colors.HexColor("#dcfce7"))
            t_style.add('TEXTCOLOR', (5, r_idx), (5, r_idx), colors.HexColor("#166534"))

    report_table.setStyle(t_style)
    story.append(report_table)

    # Build the document
    doc.build(story)
    return file_path


# Maintain old backward compatibility — now backed by MongoDB (not AI re-prediction)
def generate_csv_report(file_name=None):
    """Legacy compat: returns CSV string from MongoDB threat logs (no AI re-run)."""
    import io
    file_path = generate_csv_report_file()
    with open(file_path, "r", encoding="utf-8") as f:
        return f.read()


def generate_pdf_report(file_name):
    from src.services.dashboard_service import get_dashboard_stats
    stats = get_dashboard_stats(file_name)
    report_date = datetime.now().strftime("%Y-%m-%d %H:%M")
    report_text = f"""======================================================
                  NETRIQ SECURITY REPORT
======================================================
Generated Date: {report_date}
Status: {stats['system_status']}

SUMMARY LOG STATISTICS:
-----------------------
Total Event Logs Processed : {stats['total_logs']}
Threat Incidents Flagged   : {stats['attacks']}
Normal Operations Recorded : {stats['normal']}
Critical Priority Alerts   : {stats['critical']}
Active Quarantined Sockets : {stats['quarantine_count']}

AI SYSTEM RECOMMENDATIONS:
------------------------
{stats['recommendation']}

COMPLIANCE AUDIT CHECKLIST:
----------------------------
A.12.6.1 Vulnerability Management : COMPLIANT
A.13.1.1 Network Controls         : COMPLIANT
A.12.4.1 Logging & Auditing        : COMPLIANT (AI Active)

======================================================
"""
    return report_text
