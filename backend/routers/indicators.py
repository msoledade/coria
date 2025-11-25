from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from database import get_db
from models import Indicator
from schemas import Indicator as IndicatorSchema, IndicatorCreate, IndicatorUpdate

router = APIRouter()

@router.get("/", response_model=List[IndicatorSchema])
async def get_indicators(
    project_id: Optional[int] = None,
    indicator_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get indicator definitions/templates only"""
    query = db.query(Indicator)
    if project_id:
        query = query.filter(Indicator.project_id == project_id)
    if indicator_type:
        query = query.filter(Indicator.indicator_type == indicator_type)
    
    indicators = query.offset(skip).limit(limit).all()
    return indicators

@router.get("/{indicator_id}", response_model=IndicatorSchema)
async def get_indicator(indicator_id: int, db: Session = Depends(get_db)):
    indicator = db.query(Indicator).filter(Indicator.id == indicator_id).first()
    if not indicator:
        raise HTTPException(status_code=404, detail="Indicator not found")
    return indicator

@router.post("/", response_model=IndicatorSchema)
async def create_indicator(indicator: IndicatorCreate, db: Session = Depends(get_db)):
    """Create an indicator definition/template"""
    db_indicator = Indicator(**indicator.model_dump())
    db.add(db_indicator)
    db.commit()
    db.refresh(db_indicator)
    return db_indicator

@router.put("/{indicator_id}", response_model=IndicatorSchema)
async def update_indicator(
    indicator_id: int,
    indicator: IndicatorUpdate,
    db: Session = Depends(get_db)
):
    """Update an indicator definition/template"""
    db_indicator = db.query(Indicator).filter(Indicator.id == indicator_id).first()
    if not db_indicator:
        raise HTTPException(status_code=404, detail="Indicator not found")
    
    update_data = indicator.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_indicator, field, value)
    
    db.commit()
    db.refresh(db_indicator)
    return db_indicator

@router.delete("/{indicator_id}")
async def delete_indicator(indicator_id: int, db: Session = Depends(get_db)):
    db_indicator = db.query(Indicator).filter(Indicator.id == indicator_id).first()
    if not db_indicator:
        raise HTTPException(status_code=404, detail="Indicator not found")
    
    db.delete(db_indicator)
    db.commit()
    return {"message": "Indicator deleted successfully"}

