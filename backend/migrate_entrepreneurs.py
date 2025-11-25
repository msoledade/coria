"""
Migration script to add entrepreneurs table and update companies table.
This will drop and recreate tables with the new structure.
"""
from sqlalchemy import inspect
from database import Base, engine
from models import Project, Company, Transcription, Indicator, IndicatorValue, Entrepreneur

def drop_all_tables():
    """Drop all existing tables"""
    print("Dropping all existing tables...")
    Base.metadata.drop_all(bind=engine)
    print("✓ All tables dropped")

def create_all_tables():
    """Create all tables with new structure"""
    print("Creating tables with new structure...")
    Base.metadata.create_all(bind=engine)
    print("✓ All tables created successfully!")

if __name__ == "__main__":
    print("=" * 60)
    print("DATABASE MIGRATION - ADDING ENTREPRENEURS TABLE")
    print("=" * 60)
    print("WARNING: This will delete all existing data!")
    print("=" * 60)
    
    drop_all_tables()
    create_all_tables()
    
    print("=" * 60)
    print("Migration completed!")
    print("=" * 60)

