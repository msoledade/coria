from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

class Project(Base):
    __tablename__ = "projects"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    transcriptions = relationship("Transcription", back_populates="project", cascade="all, delete-orphan")
    companies = relationship("Company", back_populates="project", cascade="all, delete-orphan")
    indicators = relationship("Indicator", back_populates="project", cascade="all, delete-orphan")
    entrepreneurs = relationship("Entrepreneur", back_populates="project", cascade="all, delete-orphan")

class Entrepreneur(Base):
    __tablename__ = "entrepreneurs"
    
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    name = Column(String, nullable=False, index=True)
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", back_populates="entrepreneurs")
    companies = relationship("Company", back_populates="entrepreneur")

class Company(Base):
    __tablename__ = "companies"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    entrepreneur_id = Column(Integer, ForeignKey("entrepreneurs.id"), nullable=True)
    is_formal_company = Column(Boolean, default=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", back_populates="companies")
    entrepreneur = relationship("Entrepreneur", back_populates="companies")
    transcriptions = relationship("Transcription", back_populates="company")
    indicator_values = relationship("IndicatorValue", back_populates="company")

class Transcription(Base):
    __tablename__ = "transcriptions"
    
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    content = Column(Text, nullable=True)
    executive_summary = Column(Text, nullable=True)
    meeting_date = Column(DateTime(timezone=True), nullable=True)  # When the meeting happened
    participants = Column(Text, nullable=True)
    meeting_type = Column(String, nullable=True)
    tags = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", back_populates="transcriptions")
    company = relationship("Company", back_populates="transcriptions")
    indicator_values = relationship("IndicatorValue", back_populates="transcription")

# Indicator Definitions/Templates - what indicators exist for a project
class Indicator(Base):
    __tablename__ = "indicators"
    
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    name = Column(String, nullable=False, index=True)
    indicator_type = Column(String, nullable=False)  # 'company_growth', 'entrepreneur_development', 'project'
    category = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    extraction_query = Column(Text, nullable=True)  # Query/prompt for AI extraction
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", back_populates="indicators")
    values = relationship("IndicatorValue", back_populates="indicator")

# Indicator Values - actual measurements over time
class IndicatorValue(Base):
    __tablename__ = "indicator_values"
    
    id = Column(Integer, primary_key=True, index=True)
    indicator_id = Column(Integer, ForeignKey("indicators.id"), nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True, index=True)
    transcription_id = Column(Integer, ForeignKey("transcriptions.id"), nullable=True, index=True)
    value = Column(Float, nullable=True)  # Numeric value if applicable
    text_value = Column(Text, nullable=True)  # Text value if applicable
    measured_at = Column(DateTime(timezone=True), nullable=True, index=True)  # When the measurement was taken (from transcription.meeting_date)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    indicator = relationship("Indicator", back_populates="values")
    company = relationship("Company", back_populates="indicator_values")
    transcription = relationship("Transcription", back_populates="indicator_values")

