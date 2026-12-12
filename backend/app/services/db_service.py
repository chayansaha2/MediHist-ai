import json
import re
from datetime import datetime
from typing import List, Dict, Any, Optional
from supabase import create_client, Client
from google import genai
from google.genai import types
from app.core.config import settings
from app.models.record_schema import (
    ExtractedMedicalRecord,
    ClinicalObservation,
    CompletedTestMatch,
)

# Initialize Supabase and Gemini clients
supabase: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
genai_client = genai.Client(api_key=settings.GEMINI_API_KEY)


def normalize_feature_key(raw_key: str) -> str:
    """Enforces clean lowercase snake_case keys to prevent duplicate schema entries."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", raw_key.strip().lower())
    return cleaned.strip("_")


def parse_valid_time(raw_time: Optional[str]) -> Optional[str]:
    """Validates and normalizes a time string into HH:MM:SS format for PostgreSQL."""
    if not raw_time:
        return None
    for fmt in ("%H:%M:%S", "%H:%M", "%I:%M %p"):
        try:
            return datetime.strptime(raw_time.strip(), fmt).strftime("%H:%M:%S")
        except ValueError:
            continue
    return None


def generate_embedding(text: str) -> List[float]:
    """Generates a normalized 768-dimensional vector embedding using gemini-embedding-2."""
    result = genai_client.models.embed_content(
        model="gemini-embedding-2",
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=768),
    )
    return result.embeddings[0].values


def register_and_save_observations(
    record_id: str,
    user_id: str,
    observed_at: Optional[str],
    observations: List[ClinicalObservation],
) -> int:
    """
    Dynamically registers any newly seen clinical features in feature_definitions
    and inserts the patient's observation values into patient_observations.
    """
    saved_count = 0
    for obs in observations:
        key = normalize_feature_key(obs.feature_key)
        if not key:
            continue

        data_type = "numeric" if obs.value_numeric is not None else "text"

        feature_payload = {
            "feature_key": key,
            "display_name": obs.display_name,
            "category": obs.category,
            "data_type": data_type,
            "default_unit": obs.unit,
        }
        feature_res = (
            supabase.table("feature_definitions")
            .upsert(feature_payload, on_conflict="feature_key")
            .execute()
        )
        feature_id = feature_res.data[0]["id"]

        obs_payload = {
            "user_id": user_id,
            "record_id": record_id,
            "feature_id": feature_id,
            "value_numeric": obs.value_numeric,
            "value_text": obs.value_text,
            "unit": obs.unit,
            "reference_range": obs.reference_range,
            "is_abnormal": obs.is_abnormal,
            "observed_at": observed_at,
        }
        supabase.table("patient_observations").insert(obs_payload).execute()
        saved_count += 1

    return saved_count


def reconcile_pending_tests(
    record_id: str, user_id: str, record: ExtractedMedicalRecord
) -> List[Dict[str, str]]:
    """
    Checks if a newly uploaded lab/imaging report fulfills any existing pending tests
    for the user, marking matched tests as 'Completed' and linking completed_record_id.
    """
    if not record.observations and "report" not in record.document_type.lower():
        return []

    pending_res = (
        supabase.table("pending_tests")
        .select("id, test_name, advised_date")
        .eq("user_id", user_id)
        .eq("status", "Pending")
        .execute()
    )
    pending_tests = pending_res.data
    if not pending_tests:
        return []

    observed_names = [f"{o.display_name} ({o.feature_key})" for o in record.observations]
    prompt = f"""
    Match existing pending diagnostic tests against a newly uploaded medical report.
    Only return IDs of pending tests whose actual results are clearly present in this report.
    Do NOT match tests that are merely advised for follow-up.

    Pending tests:
    {json.dumps(pending_tests)}

    New report type: {record.document_type}
    New report observations/results: {json.dumps(observed_names)}
    New report summary: {record.summary_en}
    """

    try:
        response = genai_client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=CompletedTestMatch,
                temperature=0.0,
            ),
        )
        match_result = CompletedTestMatch.model_validate_json(response.text)
    except Exception:
        return []

    valid_ids = {t["id"]: t["test_name"] for t in pending_tests}
    completed = []
    for test_id in match_result.matched_test_ids:
        if test_id in valid_ids:
            (
                supabase.table("pending_tests")
                .update({"status": "Completed", "completed_record_id": record_id})
                .eq("id", test_id)
                .execute()
            )
            completed.append({"id": test_id, "test_name": valid_ids[test_id]})

    return completed


async def save_medical_record(
    record: ExtractedMedicalRecord, user_id: str = "default_user"
) -> Dict[str, Any]:
    """
    Generates a semantic embedding, stores the structured medical record with full metadata,
    auto-links completed pending tests, logs new pending tests, and saves ML observations.
    """
    meds_text = ", ".join([f"{m.name} ({m.dosage or ''})" for m in record.medications])
    symptoms_text = ", ".join(record.diagnosis_or_symptoms)
    obs_text = ", ".join(
        [
            f"{o.display_name}: {o.value_numeric if o.value_numeric is not None else o.value_text} {o.unit or ''}".strip()
            for o in record.observations
        ]
    )
    searchable_text = (
        f"Type: {record.document_type}. Hospital: {record.hospital_or_clinic or 'Unknown'}. "
        f"Doctor: {record.doctor_name or record.referring_doctor or 'Unknown'}. "
        f"Reporting Doctor: {record.reporting_doctor or 'Unknown'}. "
        f"Date: {record.visit_date or 'Unknown'} {record.visit_time or ''}. "
        f"Symptoms/Diagnosis: {symptoms_text}. Medications: {meds_text}. "
        f"Findings: {obs_text}. Summary: {record.summary_en}"
    )

    embedding_vector = generate_embedding(searchable_text)

    valid_date = None
    if record.visit_date:
        try:
            datetime.strptime(record.visit_date, "%Y-%m-%d")
            valid_date = record.visit_date
        except ValueError:
            valid_date = None

    valid_time = parse_valid_time(record.visit_time)

    payload = {
        "user_id": user_id,
        "document_type": record.document_type,
        "doctor_name": record.doctor_name or record.referring_doctor,
        "referring_doctor": record.referring_doctor,
        "reporting_doctor": record.reporting_doctor,
        "hospital_or_clinic": record.hospital_or_clinic,
        "visit_date": valid_date,
        "visit_time": valid_time,
        "diagnosis_or_symptoms": record.diagnosis_or_symptoms,
        "medications": [m.model_dump() for m in record.medications],
        "recommended_tests": [t.model_dump() for t in record.recommended_tests],
        "summary_en": record.summary_en,
        "summary_bn": record.summary_bn,
        "embedding": embedding_vector,
    }

    response = supabase.table("medical_records").insert(payload).execute()
    saved_record = response.data[0]

    # Auto-link and complete previously pending tests fulfilled by this report
    completed_links = reconcile_pending_tests(
        record_id=saved_record["id"], user_id=user_id, record=record
    )

    # Log newly advised pending diagnostic tests
    pending_items = [
        {
            "user_id": user_id,
            "record_id": saved_record["id"],
            "test_name": test.test_name,
            "status": test.status,
            "advised_date": valid_date,
        }
        for test in record.recommended_tests
        if test.status.lower() == "pending"
    ]
    if pending_items:
        supabase.table("pending_tests").insert(pending_items).execute()

    # Save dynamic observations for future ML modeling
    obs_count = register_and_save_observations(
        record_id=saved_record["id"],
        user_id=user_id,
        observed_at=valid_date,
        observations=record.observations,
    )
    saved_record["observations_saved"] = obs_count
    saved_record["completed_tests_linked"] = completed_links

    return saved_record


async def search_similar_records(
    query: str,
    user_id: str = "default_user",
    match_threshold: float = 0.30,
    match_count: int = 5,
) -> List[Dict[str, Any]]:
    """Performs pgvector semantic search over a user's stored medical records."""
    query_vector = generate_embedding(query)
    response = supabase.rpc(
        "match_medical_records",
        {
            "query_embedding": query_vector,
            "match_threshold": match_threshold,
            "match_count": match_count,
            "p_user_id": user_id,
        },
    ).execute()
    return response.data


async def get_abnormal_observations(
    user_id: str = "default_user", limit: int = 20
) -> List[Dict[str, Any]]:
    """Fetches the user's most recent abnormal clinical observations."""
    response = (
        supabase.table("patient_observations")
        .select("observed_at, value_numeric, value_text, unit, reference_range, feature_definitions(display_name, category)")
        .eq("user_id", user_id)
        .eq("is_abnormal", True)
        .order("observed_at", desc=True)
        .limit(limit)
        .execute()
    )
    results = []
    for row in response.data:
        feat = row.pop("feature_definitions", {}) or {}
        results.append({**row, **feat})
    return results


async def get_all_records(user_id: str = "default_user") -> List[Dict[str, Any]]:
    """Fetches all saved medical records for a user ordered by newest first."""
    response = (
        supabase.table("medical_records")
        .select(
            "id, document_type, doctor_name, referring_doctor, reporting_doctor, "
            "hospital_or_clinic, visit_date, visit_time, diagnosis_or_symptoms, "
            "medications, recommended_tests, summary_en, summary_bn, file_path, file_mime_type, created_at"
        )
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return response.data


async def get_pending_tests(user_id: str = "default_user") -> List[Dict[str, Any]]:
    """Fetches all incomplete/pending diagnostic tests for a user."""
    response = (
        supabase.table("pending_tests")
        .select("*")
        .eq("user_id", user_id)
        .eq("status", "Pending")
        .order("created_at", desc=True)
        .execute()
    )
    return response.data


async def get_registered_features() -> List[Dict[str, Any]]:
    """Returns all dynamically discovered clinical features across all uploaded reports."""
    response = (
        supabase.table("feature_definitions")
        .select("id, feature_key, display_name, category, data_type, default_unit, created_at")
        .order("category")
        .execute()
    )
    return response.data


async def get_ml_observations(user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Exports flattened observation records joined with feature metadata,
    ready to be pivoted into a wide ML feature matrix.
    """
    query = supabase.table("patient_observations").select(
        "user_id, record_id, observed_at, value_numeric, value_text, unit, is_abnormal, feature_definitions(feature_key, display_name, category, data_type)"
    )
    if user_id:
        query = query.eq("user_id", user_id)

    response = query.order("observed_at", desc=True).execute()
    flattened = []
    for row in response.data:
        feat = row.pop("feature_definitions", {}) or {}
        flattened.append({**row, **feat})
    return flattened
