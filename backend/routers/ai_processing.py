from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional

from database import get_db
from models import Transcription, Indicator, Company
from services.ai_extraction import process_transcription_for_indicators

router = APIRouter()

@router.post("/process-transcription/{transcription_id}")
async def process_transcription(
    transcription_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """Process a transcription with AI to extract indicator values"""
    transcription = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not transcription:
        raise HTTPException(status_code=404, detail="Transcription not found")
    
    if not transcription.content:
        raise HTTPException(status_code=400, detail="Transcription has no content to process")
    
    # Get all indicator templates for this project
    indicator_templates = db.query(Indicator).filter(
        Indicator.project_id == transcription.project_id
    ).all()
    
    if not indicator_templates:
        return {"message": "No indicator templates found for this project", "extracted_count": 0}
    
    # Convert templates to dict format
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
    
    # Delete existing extracted indicator values for this transcription (to avoid duplicates)
    from models import IndicatorValue
    existing_values = db.query(IndicatorValue).filter(
        IndicatorValue.transcription_id == transcription_id
    ).all()
    for existing in existing_values:
        db.delete(existing)
    
    # Process transcription
    extracted_indicators = process_transcription_for_indicators(
        transcription.content,
        templates_dict,
        transcription.company_id
    )
    
    # Save extracted indicator values
    created_count = 0
    for extracted in extracted_indicators:
        indicator_definition_id = extracted.get('indicator_definition_id')
        if indicator_definition_id:
            indicator_value = IndicatorValue(
                indicator_id=indicator_definition_id,
                company_id=extracted.get('company_id') or transcription.company_id,
                transcription_id=transcription_id,
                value=extracted.get('value'),
                text_value=extracted.get('text_value'),
                measured_at=transcription.meeting_date
            )
            db.add(indicator_value)
            created_count += 1
    
    db.commit()
    
    return {
        "message": f"Processed transcription and extracted {created_count} indicators",
        "extracted_count": created_count,
        "indicators": extracted_indicators
    }

@router.post("/process-all-transcriptions/{project_id}")
async def process_all_transcriptions(
    project_id: int,
    db: Session = Depends(get_db)
):
    """Process all transcriptions in a project"""
    transcriptions = db.query(Transcription).filter(
        Transcription.project_id == project_id,
        Transcription.content.isnot(None)
    ).all()
    
    if not transcriptions:
        return {"message": "No transcriptions found to process", "processed_count": 0}
    
    total_extracted = 0
    from models import IndicatorValue
    
    for transcription in transcriptions:
        # Get indicator templates
        indicator_templates = db.query(Indicator).filter(
            Indicator.project_id == project_id
        ).all()
        
        if not indicator_templates:
            continue
        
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
        
        # Process
        extracted_indicators = process_transcription_for_indicators(
            transcription.content,
            templates_dict,
            transcription.company_id
        )
        
        # Save indicator values
        for extracted in extracted_indicators:
            indicator_definition_id = extracted.get('indicator_definition_id')
            if indicator_definition_id:
                indicator_value = IndicatorValue(
                    indicator_id=indicator_definition_id,
                    company_id=extracted.get('company_id') or transcription.company_id,
                    transcription_id=transcription.id,
                    value=extracted.get('value'),
                    text_value=extracted.get('text_value'),
                    measured_at=transcription.meeting_date
                )
                db.add(indicator_value)
                total_extracted += 1
    
    db.commit()
    
    return {
        "message": f"Processed {len(transcriptions)} transcriptions and extracted {total_extracted} indicators",
        "processed_count": len(transcriptions),
        "extracted_count": total_extracted
    }

