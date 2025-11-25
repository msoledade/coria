from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

# Project schemas
class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None

class ProjectCreate(ProjectBase):
    pass

class ProjectUpdate(ProjectBase):
    name: Optional[str] = None

class Project(ProjectBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Entrepreneur schemas
class EntrepreneurBase(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None

class EntrepreneurCreate(EntrepreneurBase):
    project_id: int

class EntrepreneurUpdate(EntrepreneurBase):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None

class Entrepreneur(EntrepreneurBase):
    id: int
    project_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Company schemas
class CompanyBase(BaseModel):
    name: str
    entrepreneur_id: Optional[int] = None
    is_formal_company: bool = False
    description: Optional[str] = None

class CompanyCreate(CompanyBase):
    project_id: int

class CompanyUpdate(CompanyBase):
    name: Optional[str] = None
    entrepreneur_id: Optional[int] = None
    is_formal_company: Optional[bool] = None
    description: Optional[str] = None

class Company(CompanyBase):
    id: int
    project_id: int
    entrepreneur: Optional[Entrepreneur] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Transcription schemas
class TranscriptionBase(BaseModel):
    meeting_date: Optional[datetime] = None
    participants: Optional[str] = None
    meeting_type: Optional[str] = None
    tags: Optional[str] = None
    executive_summary: Optional[str] = None

class TranscriptionCreate(TranscriptionBase):
    project_id: int
    company_id: Optional[int] = None
    filename: str

class TranscriptionUpdate(TranscriptionBase):
    company_id: Optional[int] = None
    content: Optional[str] = None
    meeting_date: Optional[datetime] = None
    participants: Optional[str] = None
    meeting_type: Optional[str] = None
    tags: Optional[str] = None
    executive_summary: Optional[str] = None

class Transcription(TranscriptionBase):
    id: int
    project_id: int
    company_id: Optional[int] = None
    filename: str
    file_path: str
    content: Optional[str] = None
    executive_summary: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Indicator schemas (definitions/templates only)
class IndicatorBase(BaseModel):
    name: str
    indicator_type: str
    category: Optional[str] = None
    description: Optional[str] = None
    extraction_query: Optional[str] = None

class IndicatorCreate(IndicatorBase):
    project_id: int

class IndicatorUpdate(IndicatorBase):
    name: Optional[str] = None
    indicator_type: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    extraction_query: Optional[str] = None

class Indicator(IndicatorBase):
    id: int
    project_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Indicator Value schemas (actual measurements)
class IndicatorValueBase(BaseModel):
    value: Optional[float] = None
    text_value: Optional[str] = None
    measured_at: Optional[datetime] = None

class IndicatorValueCreate(IndicatorValueBase):
    indicator_id: int
    company_id: Optional[int] = None
    transcription_id: Optional[int] = None

class IndicatorValueUpdate(IndicatorValueBase):
    value: Optional[float] = None
    text_value: Optional[str] = None
    measured_at: Optional[datetime] = None

class IndicatorValue(IndicatorValueBase):
    id: int
    indicator_id: int
    company_id: Optional[int] = None
    transcription_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

# Report schemas
class ReportData(BaseModel):
    project_id: int
    company_id: Optional[int] = None
    report_type: str  # 'project', 'company', 'company_growth_kpi', 'entrepreneur_development_kpi'
    data: dict

