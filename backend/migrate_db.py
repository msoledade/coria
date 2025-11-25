"""
Migration script to drop all tables and recreate with new structure.
This will delete all existing data.
"""
from sqlalchemy import inspect
from database import Base, engine
from models import Project, Company, Transcription, Indicator, IndicatorValue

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
    print("DATABASE MIGRATION - DROPPING AND RECREATING ALL TABLES")
    print("=" * 60)
    print("WARNING: This will delete all existing data!")
    print("=" * 60)
    
    drop_all_tables()
    create_all_tables()
    
    print("=" * 60)
    print("Migration completed!")
    print("=" * 60)

