from typing import Optional
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.services.storage_service import upload_original_file, attach_file_metadata, attach_signed_urls
from app.models.record_schema import ChatRequest, ChatResponse
from app.services.ocr_service import extract_medical_document
from app.services.db_service import (
    save_medical_record,
    get_all_records,
    get_pending_tests,
    get_registered_features,
    get_ml_observations,
)
from app.services.ai_service import answer_health_query, generate_doctor_summary

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="AI-driven personal health record management backend with RAG assistant and dynamic ML feature registry",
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
    Extracts structured clinical data, metadata, and dynamic observations from a medical image,
    auto-links any fulfilled pending tests, registers new ML features, and saves to Supabase.
    """
    content_type = file.content_type or ""
    if (file.filename or "").lower().endswith(".pdf"):
        content_type = "application/pdf"

    if not (content_type.startswith("image/") or content_type == "application/pdf"):
        raise HTTPException(
            status_code=400,
            detail="Uploaded file must be an image (PNG, JPG, WEBP) or a PDF.",
        )

    try:
        file_bytes = await file.read()
        extracted_data = await extract_medical_document(file_bytes, mime_type=content_type)
        stored_file_path = upload_original_file(user_id, file_bytes, file.filename or "document", content_type)
        saved_record = await save_medical_record(extracted_data, user_id=user_id)
        # Link uploaded file path and MIME type to the saved database record
        attach_file_metadata(saved_record["id"], stored_file_path, content_type)
        return {
            "message": "Medical record extracted and saved successfully.",
            "record_id": saved_record["id"],
            "observations_saved": saved_record["observations_saved"],
            "completed_tests_linked": saved_record["completed_tests_linked"],
            "data": extracted_data,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")


@app.get("/api/v1/records")
async def list_medical_records(user_id: str = "default_user"):
    """Retrieves all stored medical records for a given user."""
    try:
        records = await get_all_records(user_id=user_id)
        attach_signed_urls(records)
        return {"count": len(records), "records": records}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch records: {str(e)}")


@app.get("/api/v1/records/summary")
async def doctor_pre_visit_summary(user_id: str = "default_user", language: str = "en"):
    """Generates a concise pre-visit clinical summary for a consulting doctor ('en' or 'bn')."""
    try:
        return await generate_doctor_summary(user_id=user_id, language=language)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Summary generation failed: {str(e)}")


@app.post("/api/v1/chat", response_model=ChatResponse)
async def chat_with_health_records(request: ChatRequest):
    """RAG-powered AI assistant for querying personal medical history in English or Bengali."""
    try:
        return await answer_health_query(
            question=request.question,
            user_id=request.user_id,
            language=request.language,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat query failed: {str(e)}")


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

from app.api.doctor import router as doctor_router
app.include_router(doctor_router)
