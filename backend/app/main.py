from typing import Optional
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.services.ocr_service import extract_medical_document
from app.services.db_service import (
    save_medical_record,
    get_all_records,
    get_pending_tests,
    get_registered_features,
    get_ml_observations,
)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="AI-driven personal health record management backend with dynamic ML feature registry",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def health_check():
    """Health check endpoint to verify server status."""
    return {"status": "healthy", "service": settings.PROJECT_NAME}


@app.post("/api/v1/records/upload")
async def upload_and_save_record(
    file: UploadFile = File(...), user_id: str = "default_user"
):
    """
    Extracts structured clinical data and dynamic observations from a medical image,
    registers new features globally, generates vector embeddings, and saves to Supabase.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image.")

    try:
        image_bytes = await file.read()
        extracted_data = await extract_medical_document(image_bytes)
        saved_record = await save_medical_record(extracted_data, user_id=user_id)
        return {
            "message": "Medical record extracted and saved successfully.",
            "record_id": saved_record["id"],
            "observations_saved": saved_record["observations_saved"],
            "data": extracted_data,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")


@app.get("/api/v1/records")
async def list_medical_records(user_id: str = "default_user"):
    """Retrieves all stored medical records for a given user."""
    try:
        records = await get_all_records(user_id=user_id)
        return {"count": len(records), "records": records}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch records: {str(e)}")


@app.get("/api/v1/tests/pending")
async def list_pending_tests(user_id: str = "default_user"):
    """Retrieves all pending/incomplete diagnostic tests for a user."""
    try:
        tests = await get_pending_tests(user_id=user_id)
        return {"count": len(tests), "pending_tests": tests}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch pending tests: {str(e)}")


@app.get("/api/v1/features")
async def list_dynamic_features():
    """Lists all clinical features dynamically discovered and registered across reports."""
    try:
        features = await get_registered_features()
        return {"count": len(features), "features": features}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch features: {str(e)}")


@app.get("/api/v1/export/observations")
async def export_ml_observations(user_id: Optional[str] = None):
    """Exports flattened patient observations ready to pivot into an ML dataset."""
    try:
        data = await get_ml_observations(user_id=user_id)
        return {"count": len(data), "observations": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")
