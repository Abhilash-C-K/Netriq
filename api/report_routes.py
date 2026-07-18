"""
NETRIQ V2
FastAPI report generation endpoints
"""

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import FileResponse
from src.auth.dependencies import RoleChecker
from src.services.report_service import (
    generate_pdf_report_file,
    generate_excel_report_file,
    generate_csv_report_file
)

router = APIRouter(prefix="/reports")

# Secure report generation to Admin and SOC Analyst roles
analyst_or_admin_required = Depends(RoleChecker(["Admin", "SOC Analyst"]))


@router.get("/download/pdf")
def download_pdf_report(user: dict = analyst_or_admin_required):
    """
    Generate and retrieve a beautiful PDF security audit report compiling all threat logs from MongoDB.
    """
    try:
        file_path = generate_pdf_report_file()
        return FileResponse(
            path=file_path,
            filename="threat_report.pdf",
            media_type="application/pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF compilation failed: {str(e)}")


@router.get("/download/xlsx")
def download_excel_report(user: dict = analyst_or_admin_required):
    """
    Generate and retrieve a tabular Excel spreadsheet compiling all threat logs from MongoDB.
    """
    try:
        file_path = generate_excel_report_file()
        return FileResponse(
            path=file_path,
            filename="threat_report.xlsx",
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Excel generation failed: {str(e)}")


@router.get("/download/csv")
def download_csv_report(user: dict = analyst_or_admin_required):
    """
    Generate and retrieve a comma-separated threat log report from MongoDB.
    """
    try:
        file_path = generate_csv_report_file()
        return FileResponse(
            path=file_path,
            filename="threat_report.csv",
            media_type="text/csv"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CSV export failed: {str(e)}")
