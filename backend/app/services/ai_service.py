import json
from typing import Dict, Any
from google import genai
from google.genai import types
from app.core.config import settings
from app.services.db_service import (
    search_similar_records,
    get_all_records,
    get_pending_tests,
    get_abnormal_observations,
)

genai_client = genai.Client(api_key=settings.GEMINI_API_KEY)

# Guaranteed system-level disclaimer (never relies solely on LLM generation)
AI_DISCLAIMER: Dict[str, str] = {
    "en": (
        "Disclaimer: I am an AI assistant. This output is an automated analysis "
        "based strictly on your uploaded records and is NOT a medical diagnosis. "
        "Please consult a qualified doctor before making any medical decisions."
    ),
    "bn": (
        "সতর্কীকরণ: আমি একটি এআই (AI) অ্যাসিস্ট্যান্ট। এই তথ্যটি আপনার আপলোড করা "
        "রিপোর্টের ওপর ভিত্তি করে তৈরি একটি বিশ্লেষণ/ধারণা মাত্র, কোনো ডাক্তারি পরামর্শ "
        "বা রোগ নির্ণয় নয়। যেকোনো চিকিৎসা সংক্রান্ত সিদ্ধান্তের আগে অনুগ্রহ করে একজন "
        "যোগ্য ও বিশেষজ্ঞ ডাক্তারের পরামর্শ নিন।"
    ),
}


async def answer_health_query(
    question: str, user_id: str = "default_user", language: str = "auto"
) -> Dict[str, Any]:
    """
    Answers a patient's question about their health history using pgvector RAG,
    enriched with recent abnormal observations and pending diagnostic tests.
    """
    matched_records = await search_similar_records(query=question, user_id=user_id)
    pending_tests = await get_pending_tests(user_id=user_id)
    abnormal_obs = await get_abnormal_observations(user_id=user_id)

    lang_instruction = {
        "en": "Respond in clear, simple English.",
        "bn": "Respond in clear, natural Bengali.",
    }.get(language, "Respond in the same language as the user's question (English or Bengali).")

    prompt = f"""
    You are MediHist-ai, a helpful personal health record assistant.
    Answer the user's question strictly based on the retrieved medical records, abnormal findings, and pending tests below.
    Cite relevant dates and doctor names when referring to specific records.
    If the records do not contain enough information to answer, clearly state that instead of guessing.
    Do NOT add a disclaimer at the end, as the system automatically attaches a verified disclaimer.
    {lang_instruction}

    Retrieved Relevant Records:
    {json.dumps(matched_records, default=str)}

    Recent Abnormal Observations:
    {json.dumps(abnormal_obs, default=str)}

    Pending Diagnostic Tests:
    {json.dumps(pending_tests, default=str)}

    User Question: {question}
    """

    response = genai_client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.2),
    )

    sources = [
        {
            "id": r["id"],
            "document_type": r["document_type"],
            "doctor_name": r["doctor_name"],
            "visit_date": r["visit_date"],
            "similarity": round(r["similarity"], 3),
        }
        for r in matched_records
    ]

    return {
        "answer": response.text,
        "sources": sources,
        "pending_tests_count": len(pending_tests),
        "disclaimer": AI_DISCLAIMER,
    }


async def generate_doctor_summary(
    user_id: str = "default_user", language: str = "en"
) -> Dict[str, Any]:
    """
    Synthesizes the patient's medical timeline, abnormal observations, medications,
    and pending tests into a concise pre-visit briefing for a consulting doctor.
    """
    records = await get_all_records(user_id=user_id)
    if not records:
        return {
            "user_id": user_id,
            "records_analyzed": 0,
            "summary": "No medical records found for this user.",
            "disclaimer": AI_DISCLAIMER,
        }

    pending_tests = await get_pending_tests(user_id=user_id)
    abnormal_obs = await get_abnormal_observations(user_id=user_id)

    lang_instruction = (
        "Write the summary in natural, clear Bengali."
        if language == "bn"
        else "Write the summary in concise, professional clinical English."
    )

    prompt = f"""
    Prepare a structured, concise Pre-Visit Clinical Summary for a doctor reviewing this patient's history.
    Use ONLY facts, values, and dates present in the data below. Never invent or assume missing information.
    Do NOT add a disclaimer at the end, as the system automatically attaches a verified disclaimer.
    Include:
    1. Key Diagnoses & Recurring Symptoms (with dates)
    2. Notable / Abnormal Lab & Imaging Findings (with exact values, units, and dates)
    3. Recent / Active Medications
    4. Pending / Incomplete Follow-up Tests
    5. Timeline Snapshot (most recent visits first, including doctor/hospital names)
    {lang_instruction}

    Medical Records (newest first):
    {json.dumps(records[:10], default=str)}

    Abnormal Observations:
    {json.dumps(abnormal_obs, default=str)}

    Pending Tests:
    {json.dumps(pending_tests, default=str)}
    """

    response = genai_client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.2),
    )

    return {
        "user_id": user_id,
        "records_analyzed": len(records),
        "pending_tests_count": len(pending_tests),
        "abnormal_findings_count": len(abnormal_obs),
        "summary": response.text,
        "disclaimer": AI_DISCLAIMER,
    }
