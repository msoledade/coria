from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from sqlalchemy import desc

from database import get_db
from models import Transcription, Company, Project, IndicatorValue, Entrepreneur
from schemas import Transcription as TranscriptionSchema
from services.summary_generation import generate_executive_summary

router = APIRouter()

@router.get("/project/{project_id}")
async def get_meetings_history(
    project_id: int,
    company_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """Obter histórico de reuniões de um projeto"""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Projeto não encontrado")
    
    query = db.query(Transcription).filter(Transcription.project_id == project_id)
    if company_id:
        query = query.filter(Transcription.company_id == company_id)
    
    transcriptions = query.order_by(desc(Transcription.meeting_date), desc(Transcription.created_at)).offset(skip).limit(limit).all()
    
    # Enriquecer com informações da empresa
    result = []
    for transcription in transcriptions:
        company = None
        if transcription.company_id:
            company = db.query(Company).filter(Company.id == transcription.company_id).first()
        
        result.append({
            "id": transcription.id,
            "filename": transcription.filename,
            "meeting_date": transcription.meeting_date,
            "participants": transcription.participants,
            "meeting_type": transcription.meeting_type,
            "executive_summary": transcription.executive_summary,
            "company": {
                "id": company.id,
                "name": company.name,
                "entrepreneur": {
                    "id": company.entrepreneur.id,
                    "name": company.entrepreneur.name
                } if company.entrepreneur else None
            } if company else None,
            "created_at": transcription.created_at,
            "indicators_count": len(transcription.indicator_values) if transcription.indicator_values else 0
        })
    
    return {
        "project_id": project_id,
        "project_name": project.name,
        "meetings": result,
        "total": len(result)
    }

@router.post("/generate-summary/{transcription_id}")
async def generate_summary(
    transcription_id: int,
    db: Session = Depends(get_db)
):
    """Gerar ou regenerar resumo executivo de uma transcrição"""
    transcription = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not transcription:
        raise HTTPException(status_code=404, detail="Transcrição não encontrada")
    
    if not transcription.content:
        raise HTTPException(status_code=400, detail="Transcrição não possui conteúdo para gerar resumo")
    
    company_info = None
    if transcription.company_id:
        company_info = db.query(Company).filter(Company.id == transcription.company_id).first()
    
    company_name = company_info.name if company_info else None
    entrepreneur_name = company_info.entrepreneur.name if company_info and company_info.entrepreneur else None
    
    summary = generate_executive_summary(
        transcription.content,
        company_name=company_name,
        entrepreneur_name=entrepreneur_name,
        meeting_date=transcription.meeting_date.isoformat() if transcription.meeting_date else None
    )
    
    if summary:
        transcription.executive_summary = summary
        db.commit()
        db.refresh(transcription)
        return {
            "message": "Resumo executivo gerado com sucesso",
            "executive_summary": summary
        }
    else:
        raise HTTPException(status_code=500, detail="Falha ao gerar resumo executivo")

