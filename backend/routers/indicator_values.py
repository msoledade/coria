from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from sqlalchemy import desc

from database import get_db
from models import IndicatorValue, Indicator, Transcription
from schemas import IndicatorValue as IndicatorValueSchema, IndicatorValueCreate, IndicatorValueUpdate

router = APIRouter()

@router.get("/", response_model=List[IndicatorValueSchema])
async def get_indicator_values(
    indicator_id: Optional[int] = None,
    company_id: Optional[int] = None,
    transcription_id: Optional[int] = None,
    project_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get indicator values (measurements)"""
    query = db.query(IndicatorValue)
    
    if indicator_id:
        query = query.filter(IndicatorValue.indicator_id == indicator_id)
    if company_id:
        query = query.filter(IndicatorValue.company_id == company_id)
    if transcription_id:
        query = query.filter(IndicatorValue.transcription_id == transcription_id)
    if project_id:
        # Filter by project through indicator
        query = query.join(Indicator).filter(Indicator.project_id == project_id)
    
    # Order by measured_at descending (most recent first)
    indicator_values = query.order_by(desc(IndicatorValue.measured_at), desc(IndicatorValue.created_at)).offset(skip).limit(limit).all()
    return indicator_values

@router.get("/{value_id}", response_model=IndicatorValueSchema)
async def get_indicator_value(value_id: int, db: Session = Depends(get_db)):
    """Get a specific indicator value"""
    indicator_value = db.query(IndicatorValue).filter(IndicatorValue.id == value_id).first()
    if not indicator_value:
        raise HTTPException(status_code=404, detail="Indicator value not found")
    return indicator_value

@router.post("/", response_model=IndicatorValueSchema)
async def create_indicator_value(
    indicator_value: IndicatorValueCreate,
    db: Session = Depends(get_db)
):
    """Create an indicator value (measurement)"""
    # If transcription_id is provided, get the meeting_date from transcription
    measured_at = indicator_value.measured_at
    if indicator_value.transcription_id and not measured_at:
        transcription = db.query(Transcription).filter(Transcription.id == indicator_value.transcription_id).first()
        if transcription and transcription.meeting_date:
            measured_at = transcription.meeting_date
    
    value_data = indicator_value.model_dump()
    if measured_at:
        value_data['measured_at'] = measured_at
    
    db_value = IndicatorValue(**value_data)
    db.add(db_value)
    db.commit()
    db.refresh(db_value)
    return db_value

@router.put("/{value_id}", response_model=IndicatorValueSchema)
async def update_indicator_value(
    value_id: int,
    indicator_value: IndicatorValueUpdate,
    db: Session = Depends(get_db)
):
    """Update an indicator value"""
    db_value = db.query(IndicatorValue).filter(IndicatorValue.id == value_id).first()
    if not db_value:
        raise HTTPException(status_code=404, detail="Indicator value not found")
    
    update_data = indicator_value.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_value, field, value)
    
    db.commit()
    db.refresh(db_value)
    return db_value

@router.delete("/{value_id}")
async def delete_indicator_value(value_id: int, db: Session = Depends(get_db)):
    """Delete an indicator value"""
    db_value = db.query(IndicatorValue).filter(IndicatorValue.id == value_id).first()
    if not db_value:
        raise HTTPException(status_code=404, detail="Indicator value not found")
    
    db.delete(db_value)
    db.commit()
    return {"message": "Indicator value deleted successfully"}

@router.get("/time-series/{indicator_id}/{company_id}", response_model=List[IndicatorValueSchema])
async def get_indicator_time_series(
    indicator_id: int,
    company_id: int,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get time series data for a specific indicator and company"""
    values = db.query(IndicatorValue).filter(
        IndicatorValue.indicator_id == indicator_id,
        IndicatorValue.company_id == company_id
    ).order_by(
        IndicatorValue.measured_at.asc() if IndicatorValue.measured_at else IndicatorValue.created_at.asc()
    ).offset(skip).limit(limit).all()
    
    return values

