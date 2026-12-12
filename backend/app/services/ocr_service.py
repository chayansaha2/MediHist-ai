from google import genai
from google.genai import types
from app.core.config import settings
from app.models.record_schema import ExtractedMedicalRecord

# Initialize the Gemini client using the free-tier API key
client = genai.Client(api_key=settings.GEMINI_API_KEY)


async def extract_medical_document(
    file_bytes: bytes, mime_type: str = "image/png"
) -> ExtractedMedicalRecord:
    """
    Processes a medical document (image or multi-page PDF) containing mixed English
    and Bengali text, and extracts structured clinical metadata along with dynamic,
    normalized ML-ready observations.
    """
    document_part = types.Part.from_bytes(data=file_bytes, mime_type=mime_type)

    prompt = """
    You are an expert medical data digitization assistant specialized in South Asian healthcare records.
    Analyze the attached medical document (prescription, lab report, imaging report, or clinical note — image or multi-page PDF).
    The text may contain a mix of English medical terminology and Bengali handwritten or printed notes.

    Extract all relevant clinical details accurately across ALL pages into the requested structured schema:
    1. Identify clinic/hospital, visit/report date (YYYY-MM-DD), and exact time (24-hour HH:MM) if printed or written.
    2. Separate doctor roles when applicable:
       - 'doctor_name': Primary consulting doctor (for prescriptions) or referring doctor (for reports).
       - 'referring_doctor': Doctor listed under 'Referred By' / 'Ref. By'.
       - 'reporting_doctor': Pathologist, radiologist, or consultant who signed the report.
    3. Decode medicine names, dosages (e.g., 1+0+1), durations, and meal instructions.
    4. Extract any advised diagnostic tests and mark them as 'Pending' unless test results are shown in this document.
    5. DYNAMIC OBSERVATIONS (Critical for ML): Extract EVERY vital sign (e.g., split BP into 'blood_pressure_systolic' and 'blood_pressure_diastolic', weight, pulse, temperature), lab test result (e.g., 'hemoglobin', 'hba1c', 'serum_creatinine'), and key imaging/pathology finding (e.g., 'mri_brain_impression', 'ct_scan_lesion_size_mm').
       - Always use clean, canonical lowercase English snake_case for 'feature_key' so future reports map consistently.
       - Put numbers in 'value_numeric' and descriptive text/impressions in 'value_text'.
    6. Provide a clear summary in both English and natural, easy-to-understand Bengali.
    If any field is illegible or absent, leave it null or empty rather than guessing.
    """

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=[document_part, prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ExtractedMedicalRecord,
            temperature=0.1,
        ),
    )

    return ExtractedMedicalRecord.model_validate_json(response.text)
