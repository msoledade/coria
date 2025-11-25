from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from database import Base, engine
from routers import projects, transcriptions, companies, entrepreneurs, indicators, indicator_values, reports, ai_processing, meetings_history

# Initialize database
# create_all() is idempotent - it only creates tables that don't exist
# This is safe to call on every startup
db_path = os.getenv("DATABASE_URL", "sqlite:///./app.db").replace("sqlite:///", "").replace("sqlite:///./", "./")
db_exists = os.path.exists(db_path) if db_path and not db_path.startswith(":memory:") else False

if db_exists:
    print(f"✓ Database found at {db_path} ({os.path.getsize(db_path)} bytes)")
else:
    print(f"⚠ Database not found at {db_path}, will create new database on first use")

# Create all tables (idempotent - won't recreate existing tables)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Coria Knowledge Management System", version="0.1.0")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create uploads directory if it doesn't exist
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Create data directory if it doesn't exist (for database)
os.makedirs("data", exist_ok=True)

# Include routers
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(transcriptions.router, prefix="/api/transcriptions", tags=["transcriptions"])
app.include_router(companies.router, prefix="/api/companies", tags=["companies"])
app.include_router(entrepreneurs.router, prefix="/api/entrepreneurs", tags=["entrepreneurs"])
app.include_router(indicators.router, prefix="/api/indicators", tags=["indicators"])
app.include_router(indicator_values.router, prefix="/api/indicator-values", tags=["indicator-values"])
app.include_router(reports.router, prefix="/api/reports", tags=["reports"])
app.include_router(ai_processing.router, prefix="/api/ai", tags=["ai"])
app.include_router(meetings_history.router, prefix="/api/meetings", tags=["meetings"])

@app.get("/")
async def root():
    return {"message": "Coria Knowledge Management System API"}

@app.get("/api/health")
async def health():
    return {"status": "healthy"}

