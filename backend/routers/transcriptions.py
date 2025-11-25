from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional
import os
import shutil
from pathlib import Path

from database import get_db
from models import Transcription
from schemas import Transcription as TranscriptionSchema, TranscriptionCreate, TranscriptionUpdate

router = APIRouter()

UPLOAD_DIR = Path("uploads")

@router.get("/", response_model=List[TranscriptionSchema])
async def get_transcriptions(
    project_id: Optional[int] = None,
    company_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(Transcription)
    if project_id:
        query = query.filter(Transcription.project_id == project_id)
    if company_id:
        query = query.filter(Transcription.company_id == company_id)
    
    transcriptions = query.offset(skip).limit(limit).all()
    return transcriptions

@router.get("/{transcription_id}", response_model=TranscriptionSchema)
async def get_transcription(transcription_id: int, db: Session = Depends(get_db)):
    transcription = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not transcription:
        raise HTTPException(status_code=404, detail="Transcription not found")
    return transcription

@router.post("/", response_model=TranscriptionSchema)
async def create_transcription(
    transcription: TranscriptionCreate,
    db: Session = Depends(get_db)
):
    db_transcription = Transcription(**transcription.model_dump())
    db.add(db_transcription)
    db.commit()
    db.refresh(db_transcription)
    return db_transcription

@router.post("/upload")
async def upload_transcription(
    project_id: int = Form(...),
    file: UploadFile = File(...),
    company_id: Optional[int] = Form(None),
    meeting_date: Optional[str] = Form(None),
    participants: Optional[str] = Form(None),
    meeting_type: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    UPLOAD_DIR.mkdir(exist_ok=True)
    
    file_path = UPLOAD_DIR / file.filename
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    # Read file content if it's a text file
    content = None
    if file.filename.endswith(('.txt', '.md')):
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
    
    # Parse meeting_date if provided
    from datetime import datetime
    parsed_meeting_date = None
    if meeting_date:
        try:
            # Try parsing as ISO format first (handles timezone info)
            if 'T' in meeting_date or '+' in meeting_date or meeting_date.endswith('Z'):
                # ISO format with time
                parsed_meeting_date = datetime.fromisoformat(meeting_date.replace('Z', '+00:00'))
            else:
                # Date only format (YYYY-MM-DD)
                parsed_meeting_date = datetime.strptime(meeting_date, '%Y-%m-%d')
        except (ValueError, AttributeError):
            pass
    
    db_transcription = Transcription(
        project_id=project_id,
        company_id=company_id,
        filename=file.filename,
        file_path=str(file_path),
        content=content,
        meeting_date=parsed_meeting_date,
        participants=participants,
        meeting_type=meeting_type
    )
    db.add(db_transcription)
    db.commit()
    db.refresh(db_transcription)
    
    # Generate executive summary if content is available
    if content:
        from services.summary_generation import generate_executive_summary
        from models import Company
        
        company_info = None
        if company_id:
            company_info = db.query(Company).filter(Company.id == company_id).first()
        
        company_name = company_info.name if company_info else None
        entrepreneur_name = company_info.entrepreneur.name if company_info and company_info.entrepreneur else None
        
        summary = generate_executive_summary(
            content,
            company_name=company_name,
            entrepreneur_name=entrepreneur_name,
            meeting_date=db_transcription.meeting_date.isoformat() if db_transcription.meeting_date else None
        )
        
        if summary:
            db_transcription.executive_summary = summary
            db.commit()
            db.refresh(db_transcription)
    
    # Trigger AI processing if content is available
    if content:
        from services.ai_extraction import process_transcription_for_indicators
        from models import Indicator, IndicatorValue
        
        # Get indicator templates for this project
        indicator_templates = db.query(Indicator).filter(
            Indicator.project_id == project_id
        ).all()
        
        if indicator_templates:
            templates_dict = [
                {
                    'id': t.id,
                    'name': t.name,
                    'description': t.description,
                    'indicator_type': t.indicator_type,
                    'category': t.category,
                    'extraction_query': t.extraction_query or t.name
                }
                for t in indicator_templates
            ]
            
            # Process and extract indicators
            extracted_indicators = process_transcription_for_indicators(
                content,
                templates_dict,
                company_id
            )
            
            # Save extracted indicator values
            for extracted in extracted_indicators:
                # Ensure company_id comes from transcription if not in extracted data
                extracted_company_id = extracted.get('company_id') or company_id
                indicator_definition_id = extracted.get('indicator_definition_id')
                
                if indicator_definition_id:
                    indicator_value = IndicatorValue(
                        indicator_id=indicator_definition_id,
                        company_id=extracted_company_id,
                        transcription_id=db_transcription.id,
                        value=extracted.get('value'),
                        text_value=extracted.get('text_value'),
                        measured_at=db_transcription.meeting_date
                    )
                    db.add(indicator_value)
            
            db.commit()
    
    return db_transcription

@router.put("/{transcription_id}", response_model=TranscriptionSchema)
async def update_transcription(
    transcription_id: int,
    transcription: TranscriptionUpdate,
    db: Session = Depends(get_db)
):
    db_transcription = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not db_transcription:
        raise HTTPException(status_code=404, detail="Transcription not found")
    
    update_data = transcription.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_transcription, field, value)
    
    db.commit()
    db.refresh(db_transcription)
    return db_transcription

@router.delete("/{transcription_id}")
async def delete_transcription(transcription_id: int, db: Session = Depends(get_db)):
    db_transcription = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not db_transcription:
        raise HTTPException(status_code=404, detail="Transcription not found")
    
    # Delete file if it exists
    if os.path.exists(db_transcription.file_path):
        os.remove(db_transcription.file_path)
    
    db.delete(db_transcription)
    db.commit()
    return {"message": "Transcription deleted successfully"}

