from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from sqlalchemy import func

from database import get_db
from models import Project, Company, Indicator, IndicatorValue, Transcription, Entrepreneur
from schemas import ReportData

router = APIRouter()

@router.get("/project/{project_id}")
async def get_project_report(project_id: int, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    companies_count = db.query(Company).filter(Company.project_id == project_id).count()
    transcriptions_count = db.query(Transcription).filter(Transcription.project_id == project_id).count()
    indicators_count = db.query(Indicator).filter(Indicator.project_id == project_id).count()
    
    return {
        "project": {
            "id": project.id,
            "name": project.name,
            "description": project.description
        },
        "statistics": {
            "companies_count": companies_count,
            "transcriptions_count": transcriptions_count,
            "indicators_count": indicators_count
        }
    }

@router.get("/company/{company_id}")
async def get_company_report(company_id: int, db: Session = Depends(get_db)):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    transcriptions_count = db.query(Transcription).filter(Transcription.company_id == company_id).count()
    indicator_values = db.query(IndicatorValue).filter(IndicatorValue.company_id == company_id).all()
    
    return {
        "company": {
            "id": company.id,
            "name": company.name,
            "entrepreneur": {
                "id": company.entrepreneur.id,
                "name": company.entrepreneur.name
            } if company.entrepreneur else None,
            "is_formal_company": company.is_formal_company
        },
        "statistics": {
            "transcriptions_count": transcriptions_count,
            "indicator_values_count": len(indicator_values)
        },
        "indicator_values": indicator_values
    }

@router.get("/company-growth-kpis/{company_id}")
async def get_company_growth_kpis(company_id: int, db: Session = Depends(get_db)):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Get indicator values for company_growth indicators
    indicator_values = db.query(IndicatorValue).join(Indicator).filter(
        IndicatorValue.company_id == company_id,
        Indicator.indicator_type == "company_growth"
    ).all()
    
    return {
        "company_id": company_id,
        "company_name": company.name,
        "kpis": indicator_values
    }

@router.get("/entrepreneur-development-kpis/{company_id}")
async def get_entrepreneur_development_kpis(company_id: int, db: Session = Depends(get_db)):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Get indicator values for entrepreneur_development indicators
    indicator_values = db.query(IndicatorValue).join(Indicator).filter(
        IndicatorValue.company_id == company_id,
        Indicator.indicator_type == "entrepreneur_development"
    ).all()
    
    return {
        "company_id": company_id,
        "entrepreneur_name": company.entrepreneur.name if company.entrepreneur else None,
        "kpis": indicator_values
    }

