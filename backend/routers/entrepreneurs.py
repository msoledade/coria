from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from database import get_db
from models import Entrepreneur
from schemas import Entrepreneur as EntrepreneurSchema, EntrepreneurCreate, EntrepreneurUpdate

router = APIRouter()

@router.get("/", response_model=List[EntrepreneurSchema])
async def get_entrepreneurs(
    project_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get entrepreneurs (optionally filtered by project)"""
    query = db.query(Entrepreneur)
    if project_id:
        query = query.filter(Entrepreneur.project_id == project_id)
    
    entrepreneurs = query.offset(skip).limit(limit).all()
    return entrepreneurs

@router.get("/{entrepreneur_id}", response_model=EntrepreneurSchema)
async def get_entrepreneur(entrepreneur_id: int, db: Session = Depends(get_db)):
    """Get a specific entrepreneur"""
    entrepreneur = db.query(Entrepreneur).filter(Entrepreneur.id == entrepreneur_id).first()
    if not entrepreneur:
        raise HTTPException(status_code=404, detail="Entrepreneur not found")
    return entrepreneur

@router.post("/", response_model=EntrepreneurSchema)
async def create_entrepreneur(entrepreneur: EntrepreneurCreate, db: Session = Depends(get_db)):
    """Create a new entrepreneur"""
    db_entrepreneur = Entrepreneur(**entrepreneur.model_dump())
    db.add(db_entrepreneur)
    db.commit()
    db.refresh(db_entrepreneur)
    return db_entrepreneur

@router.put("/{entrepreneur_id}", response_model=EntrepreneurSchema)
async def update_entrepreneur(
    entrepreneur_id: int,
    entrepreneur: EntrepreneurUpdate,
    db: Session = Depends(get_db)
):
    """Update an entrepreneur"""
    db_entrepreneur = db.query(Entrepreneur).filter(Entrepreneur.id == entrepreneur_id).first()
    if not db_entrepreneur:
        raise HTTPException(status_code=404, detail="Entrepreneur not found")
    
    update_data = entrepreneur.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_entrepreneur, field, value)
    
    db.commit()
    db.refresh(db_entrepreneur)
    return db_entrepreneur

@router.delete("/{entrepreneur_id}")
async def delete_entrepreneur(entrepreneur_id: int, db: Session = Depends(get_db)):
    """Delete an entrepreneur"""
    db_entrepreneur = db.query(Entrepreneur).filter(Entrepreneur.id == entrepreneur_id).first()
    if not db_entrepreneur:
        raise HTTPException(status_code=404, detail="Entrepreneur not found")
    
    db.delete(db_entrepreneur)
    db.commit()
    return {"message": "Entrepreneur deleted successfully"}

