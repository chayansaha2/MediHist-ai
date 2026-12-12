from typing import List, Optional
from pydantic import BaseModel, Field


class Medication(BaseModel):
    name: str = Field(description="Name of the prescribed medicine")
    dosage: Optional[str] = Field(None, description="Dosage strength, e.g., 500mg, 5ml")
    frequency: Optional[str] = Field(None, description="Schedule, e.g., 1+0+1 or twice daily")
    duration: Optional[str] = Field(None, description="Duration, e.g., 7 days, 1 month")
    instructions: Optional[str] = Field(None, description="Special instructions like before/after meal")


class RecommendedTest(BaseModel):
    test_name: str = Field(description="Name of the diagnostic or lab test")
    status: str = Field(default="Pending", description="Test status: Pending or Completed")


class ClinicalObservation(BaseModel):
    feature_key: str = Field(
        description="Standardized lowercase snake_case identifier for ML features, e.g., 'hemoglobin', 'blood_pressure_systolic', 'mri_brain_impression'"
    )
    display_name: str = Field(description="Clean human-readable name of the test, vital, or imaging finding")
    category: str = Field(
        description="Category such as 'Vitals', 'Blood Test', 'Imaging', 'Pathology', 'Oncology', or 'General'"
    )
    value_numeric: Optional[float] = Field(
        None, description="Numeric value if quantitative (e.g., 13.5). Leave null for purely descriptive findings."
    )
    value_text: Optional[str] = Field(
        None, description="Qualitative result or imaging finding (e.g., 'Positive', 'No acute infarct')."
    )
    unit: Optional[str] = Field(None, description="Measurement unit if applicable, e.g., 'g/dL', 'mg/dL', 'mmHg', 'mm'")
    reference_range: Optional[str] = Field(None, description="Normal reference range printed on the report, if present")
    is_abnormal: Optional[bool] = Field(None, description="True if flagged high/low/abnormal, False if normal, null if unclear")


class ExtractedMedicalRecord(BaseModel):
    document_type: str = Field(description="Type of document: Prescription, Lab Report, Imaging Report, or Discharge Summary")
    doctor_name: Optional[str] = Field(None, description="Primary consulting doctor name")
    referring_doctor: Optional[str] = Field(None, description="Doctor who referred or advised the lab/imaging test, if listed")
    reporting_doctor: Optional[str] = Field(None, description="Pathologist, radiologist, or doctor who signed off the report, if listed")
    hospital_or_clinic: Optional[str] = Field(None, description="Hospital or diagnostic center name")
    visit_date: Optional[str] = Field(None, description="Date of visit or report in YYYY-MM-DD format if available")
    visit_time: Optional[str] = Field(None, description="Time of visit or sample/report in 24-hour HH:MM format if available")
    diagnosis_or_symptoms: List[str] = Field(default_factory=list, description="Identified symptoms or diagnosis")
    medications: List[Medication] = Field(default_factory=list, description="List of prescribed medicines")
    recommended_tests: List[RecommendedTest] = Field(default_factory=list, description="List of advised medical tests")
    observations: List[ClinicalObservation] = Field(
        default_factory=list,
        description="Dynamic list of all measurable lab results, vital signs, or specific CT/MRI/X-ray findings extracted for ML storage"
    )
    summary_en: str = Field(description="Concise clinical summary in English")
    summary_bn: str = Field(description="Patient-friendly summary translated into simple Bengali")


class CompletedTestMatch(BaseModel):
    matched_test_ids: List[str] = Field(
        default_factory=list,
        description="List of pending test UUIDs that are clearly fulfilled by the newly uploaded report"
    )


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, description="User question about their medical history (English or Bengali)")
    user_id: str = Field(default="default_user", description="Patient user identifier")
    language: str = Field(default="auto", description="Response language: 'auto', 'en', or 'bn'")


class ChatResponse(BaseModel):
    answer: str
    sources: List[dict]
    pending_tests_count: int
    disclaimer: dict
