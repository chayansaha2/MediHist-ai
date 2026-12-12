import hashlib
import inspect
import os
import secrets
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Header, HTTPException, Query
from google import genai
from google.genai import types
from pydantic import BaseModel
from supabase import create_client

from app.core.config import settings
from app.services.storage_service import attach_signed_urls

load_dotenv()

router = APIRouter(prefix="/api/v1/doctor", tags=["Doctor OTP Portal"])

SUPABASE_URL = os.getenv("SUPABASE_URL") or getattr(settings, "SUPABASE_URL", "")
SUPABASE_KEY = (
    os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    or os.getenv("SUPABASE_KEY")
    or getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "")
    or getattr(settings, "SUPABASE_KEY", "")
)
sb = create_client(SUPABASE_URL, SUPABASE_KEY)
gemini_client = genai.Client(api_key=settings.GEMINI_API_KEY)

DISCLAIMER = {
    "en": "Disclaimer: MediHist-ai is an AI assistant. Automated reports are strictly based on uploaded patient records and are NOT a medical diagnosis. Please verify against original clinical documents.",
    "bn": "সতর্কীকরণ: MediHist-ai একটি এআই (AI) অ্যাসিস্ট্যান্ট। এই রিপোর্টটি রোগীর আপলোড করা রেকর্ডের ওপর ভিত্তি করে তৈরি, কোনো রোগ নির্ণয় নয়। চূড়ান্ত সিদ্ধান্তের আগে মূল রিপোর্ট যাচাই করুন।",
}


class OTPRequestBody(BaseModel):
    username: str


class OTPVerifyBody(BaseModel):
    username: str
    otp: str


class DoctorSummaryBody(BaseModel):
    range: str = "all"
    doctor: Optional[str] = None
    language: str = "en"


class AbnormalBrief(BaseModel):
    test_name: str
    previous_value: Optional[str] = None
    latest_value: str
    reference_range: str
    trend: str  # Increased | Decreased | New | Unchanged


class MedicationBrief(BaseModel):
    name: str
    dosage: str
    schedule: str
    duration: str


class VisitBrief(BaseModel):
    date: str
    doctor: str
    clinic: str
    doc_type: str
    key_note: str


class PendingBrief(BaseModel):
    test_name: str
    advised_date: str


class ClinicalReportSchema(BaseModel):
    report_title: str
    overall_status: str  # Stable | Needs Attention | Urgent Follow-Up
    executive_summary: str
    key_alerts: List[str]
    problems_and_diagnoses: List[str]
    abnormal_highlights: List[AbnormalBrief]
    medications: List[MedicationBrief]
    visits: List[VisitBrief]
    pending_tests: List[PendingBrief]


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _mask_email(email: str) -> str:
    if not email or "@" not in email:
        return "registered email"
    local, domain = email.split("@", 1)
    visible = local[:2] if len(local) > 2 else local[:1]
    return f"{visible}***@{domain}"


def _send_otp_email(to_email: str, username: str, otp: str) -> bool:
    smtp_email = os.getenv("SMTP_EMAIL")
    smtp_pass = os.getenv("SMTP_APP_PASSWORD")
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "465"))

    if not smtp_email or not smtp_pass or not to_email:
        print(f"\n[DOCTOR OTP - DEV MODE] Patient: @{username} | OTP: {otp} (valid 10 mins)\n")
        return False

    msg = EmailMessage()
    msg["Subject"] = f"MediHist-ai Doctor Access OTP: {otp}"
    msg["From"] = smtp_email
    msg["To"] = to_email
    msg.set_content(
        f"Hello,\n\n"
        f"A doctor requested read-only access to your MediHist-ai medical history (@{username}).\n\n"
        f"Your 6-digit verification code is: {otp}\n\n"
        f"This code expires in 10 minutes. Read-only access lasts 30 minutes "
        f"and hides personal details like full name and email.\n\n— MediHist-ai"
    )

    try:
        context = ssl.create_default_context()
        with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=10, context=context) as server:
            server.login(smtp_email, smtp_pass)
            server.send_message(msg)
        return True
    except Exception as exc:
        print(f"[DOCTOR OTP EMAIL ERROR] {exc} | Fallback OTP for @{username}: {otp}")
        return False


def _extract_token(x_doctor_token: Optional[str], token: Optional[str]) -> str:
    raw = x_doctor_token or token
    if not raw:
        raise HTTPException(status_code=401, detail="Missing doctor session token.")
    return raw.strip()


def _get_active_session(raw_token: str) -> dict:
    token_hash = _hash(raw_token)
    res = (
        sb.table("doctor_access_sessions")
        .select("id, patient_id, patient_username, session_expires_at, revoked")
        .eq("session_token_hash", token_hash)
        .eq("revoked", False)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=401, detail="Invalid or expired doctor session.")

    session = res.data[0]
    expires_at = datetime.fromisoformat(session["session_expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) >= expires_at:
        raise HTTPException(status_code=401, detail="Doctor session has expired (30-minute limit).")
    return session


def _cutoff_date(range_key: str) -> Optional[datetime]:
    days = {"3m": 90, "6m": 180, "1y": 365}.get(range_key.lower())
    return datetime.now(timezone.utc) - timedelta(days=days) if days else None


def _parse_record_date(rec: dict) -> Optional[datetime]:
    raw = rec.get("visit_date") or rec.get("created_at")
    if not raw:
        return None
    try:
        return datetime.strptime(str(raw)[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _pretty_label(key: str) -> str:
    return key.replace("_", " ").replace("-", " ").strip().title()


def _build_feature_map() -> dict:
    fmap = {}
    # Try reusing db_service helper first
    try:
        from app.services.db_service import get_registered_features
        if not inspect.iscoroutinefunction(get_registered_features):
            feats = get_registered_features()
            if isinstance(feats, dict):
                feats = feats.get("features") or feats.get("data") or []
            for f in feats or []:
                if isinstance(f, dict):
                    if f.get("id") is not None:
                        fmap[str(f["id"])] = f
                    if f.get("feature_key"):
                        fmap[str(f["feature_key"])] = f
    except Exception:
        pass

    if fmap:
        return fmap

    # Fallback: probe common feature registry table names
    for table_name in ("feature_registry", "clinical_features", "medical_features", "features", "feature_definitions"):
        try:
            res = sb.table(table_name).select("*").execute()
            for f in res.data or []:
                if f.get("id") is not None:
                    fmap[str(f["id"])] = f
                if f.get("feature_key"):
                    fmap[str(f["feature_key"])] = f
            if fmap:
                break
        except Exception:
            continue
    return fmap


def _load_filtered_data(patient_id: str, range_key: str, doctor_filter: Optional[str]):
    cutoff = _cutoff_date(range_key)

    rec_res = (
        sb.table("medical_records")
        .select(
            "id, document_type, doctor_name, referring_doctor, reporting_doctor, "
            "hospital_or_clinic, visit_date, visit_time, diagnosis_or_symptoms, "
            "medications, recommended_tests, summary_en, summary_bn, file_path, file_mime_type, created_at"
        )
        .eq("user_id", patient_id)
        .order("created_at", desc=True)
        .execute()
    )
    all_records = rec_res.data or []
    record_date_map = {
        r["id"]: str(r.get("visit_date") or r.get("created_at") or "")[:10]
        for r in all_records
    }

    doctors_set = set()
    for r in all_records:
        if r.get("doctor_name"):
            doctors_set.add(r["doctor_name"])
        if r.get("referring_doctor"):
            doctors_set.add(r["referring_doctor"])

    filtered_records = []
    for r in all_records:
        if cutoff:
            r_date = _parse_record_date(r)
            if r_date and r_date < cutoff:
                continue
        if doctor_filter and doctor_filter != "ALL":
            if r.get("doctor_name") != doctor_filter and r.get("referring_doctor") != doctor_filter:
                continue
        filtered_records.append(r)

    filtered_records.sort(
        key=lambda r: str(r.get("visit_date") or r.get("created_at") or ""),
        reverse=True,
    )

    pend_res = (
        sb.table("pending_tests")
        .select("id, record_id, test_name, status, advised_date, created_at")
        .eq("user_id", patient_id)
        .eq("status", "Pending")
        .order("created_at", desc=True)
        .execute()
    )
    pending_tests = pend_res.data or []

    # Load observations and resolve feature metadata cleanly
    observations = []
    try:
        feature_map = _build_feature_map()
        obs_rows = None
        try:
            from app.services.db_service import get_ml_observations
            if not inspect.iscoroutinefunction(get_ml_observations):
                raw_obs = get_ml_observations(patient_id)
                if isinstance(raw_obs, dict):
                    obs_rows = raw_obs.get("observations") or raw_obs.get("data")
                elif isinstance(raw_obs, list):
                    obs_rows = raw_obs
        except Exception:
            obs_rows = None

        if obs_rows is None:
            obs_rows = (
                sb.table("patient_observations")
                .select("*")
                .eq("user_id", patient_id)
                .execute()
                .data
                or []
            )

        allowed_record_ids = {r["id"] for r in filtered_records}
        is_filtered = bool(cutoff or (doctor_filter and doctor_filter != "ALL"))

        for idx, obs in enumerate(obs_rows):
            obs_rec_id = obs.get("record_id")
            if is_filtered and obs_rec_id and obs_rec_id not in allowed_record_ids:
                continue

            # Resolve nested joined object or feature_map entry
            meta = {}
            for nested_key in ("feature_registry", "clinical_features", "medical_features", "features", "feature"):
                if isinstance(obs.get(nested_key), dict):
                    meta = obs[nested_key]
                    break
            if not meta and obs.get("feature_id") is not None:
                meta = feature_map.get(str(obs["feature_id"]), {})
            if not meta and obs.get("feature_key"):
                meta = feature_map.get(str(obs["feature_key"]), {})

            raw_key = (
                obs.get("feature_key")
                or meta.get("feature_key")
                or meta.get("key")
                or obs.get("test_name")
                or obs.get("metric_name")
                or (f"feature_{obs['feature_id']}" if obs.get("feature_id") is not None else None)
            )
            raw_name = (
                obs.get("display_name")
                or meta.get("display_name")
                or meta.get("name")
                or obs.get("test_name")
                or obs.get("metric_name")
                or (_pretty_label(str(raw_key)) if raw_key else f"Observation #{idx + 1}")
            )
            final_key = str(raw_key or f"obs_{idx}").strip().lower()

            val_num = obs.get("value_numeric")
            if val_num is not None:
                try:
                    val_num = float(val_num)
                    if val_num.is_integer():
                        val_num = int(val_num)
                except (TypeError, ValueError):
                    pass

            obs_date = str(
                obs.get("observed_at")
                or obs.get("recorded_at")
                or obs.get("visit_date")
                or record_date_map.get(obs_rec_id)
                or obs.get("created_at")
                or ""
            )[:10]

            observations.append(
                {
                    "id": obs.get("id") or f"obs-{idx}",
                    "record_id": obs_rec_id,
                    "feature_key": final_key,
                    "display_name": str(raw_name),
                    "category": obs.get("category") or meta.get("category") or "lab",
                    "value_numeric": val_num,
                    "value_text": obs.get("value_text"),
                    "unit": obs.get("unit") or meta.get("unit") or meta.get("standard_unit"),
                    "reference_range": obs.get("reference_range") or meta.get("reference_range"),
                    "is_abnormal": obs.get("is_abnormal"),
                    "observed_date": obs_date,
                }
            )
        observations.sort(key=lambda o: o["observed_date"])
    except Exception as exc:
        print(f"[DOCTOR OBSERVATIONS WARN] {exc}")

    attach_signed_urls(filtered_records)
    return filtered_records, pending_tests, observations, sorted(doctors_set)


@router.post("/request-otp")
async def request_doctor_otp(body: OTPRequestBody):
    clean_username = body.username.strip().lower().lstrip("@")
    if not clean_username:
        raise HTTPException(status_code=400, detail="Username is required.")

    prof_res = (
        sb.table("profiles")
        .select("id, username, email")
        .eq("username", clean_username)
        .limit(1)
        .execute()
    )
    if not prof_res.data:
        raise HTTPException(status_code=404, detail="No patient found with this username.")

    patient = prof_res.data[0]
    otp = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    sb.table("doctor_access_sessions").insert(
        {
            "patient_id": patient["id"],
            "patient_username": patient["username"],
            "otp_hash": _hash(otp),
            "otp_expires_at": expires_at.isoformat(),
        }
    ).execute()

    email_sent = _send_otp_email(patient.get("email") or "", patient["username"], otp)

    response = {
        "message": "Verification code sent to the patient's registered email.",
        "masked_email": _mask_email(patient.get("email") or ""),
        "expires_in_minutes": 10,
        "email_sent": email_sent,
    }
    if not email_sent:
        response["dev_otp"] = otp
        response["message"] = "SMTP not configured yet — showing development OTP for testing."
    return response


@router.post("/verify-otp")
async def verify_doctor_otp(body: OTPVerifyBody):
    clean_username = body.username.strip().lower().lstrip("@")
    clean_otp = body.otp.strip()

    res = (
        sb.table("doctor_access_sessions")
        .select("*")
        .eq("patient_username", clean_username)
        .eq("otp_used", False)
        .eq("revoked", False)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=400, detail="No active OTP found. Please request a new code.")

    row = res.data[0]
    otp_expires = datetime.fromisoformat(row["otp_expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) >= otp_expires:
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new code.")

    if not secrets.compare_digest(row["otp_hash"], _hash(clean_otp)):
        raise HTTPException(status_code=400, detail="Invalid 6-digit verification code.")

    session_token = secrets.token_urlsafe(32)
    session_expires = datetime.now(timezone.utc) + timedelta(minutes=30)

    sb.table("doctor_access_sessions").update(
        {
            "otp_used": True,
            "session_token_hash": _hash(session_token),
            "session_expires_at": session_expires.isoformat(),
        }
    ).eq("id", row["id"]).execute()

    return {
        "session_token": session_token,
        "username": row["patient_username"],
        "expires_at": session_expires.isoformat(),
        "expires_in_minutes": 30,
    }


@router.get("/history")
async def get_doctor_patient_history(
    range: str = Query("all", pattern="^(3m|6m|1y|all)$"),
    doctor: Optional[str] = Query(None),
    token: Optional[str] = Query(None),
    x_doctor_token: Optional[str] = Header(default=None, alias="X-Doctor-Token"),
):
    raw_token = _extract_token(x_doctor_token, token)
    session = _get_active_session(raw_token)
    records, pending_tests, observations, doctors = _load_filtered_data(
        session["patient_id"], range, doctor
    )

    return {
        "username": session["patient_username"],
        "expires_at": session["session_expires_at"],
        "range": range,
        "doctors": doctors,
        "records_count": len(records),
        "records": records,
        "pending_tests": pending_tests,
        "observations": observations,
        "disclaimer": DISCLAIMER,
    }


@router.post("/summary")
async def generate_doctor_portal_summary(
    body: DoctorSummaryBody,
    token: Optional[str] = Query(None),
    x_doctor_token: Optional[str] = Header(default=None, alias="X-Doctor-Token"),
):
    raw_token = _extract_token(x_doctor_token, token)
    session = _get_active_session(raw_token)
    records, pending_tests, observations, _ = _load_filtered_data(
        session["patient_id"], body.range, body.doctor
    )
    abnormal_obs = [o for o in observations if o.get("is_abnormal") is True]
    generated_at = datetime.now(timezone.utc).isoformat()

    if not records:
        empty_report = ClinicalReportSchema(
            report_title="ক্লিনিক্যাল হ্যান্ডওভার রিপোর্ট" if body.language == "bn" else "Clinical Handover Report",
            overall_status="Stable",
            executive_summary=(
                "এই সময়কালের মধ্যে কোনো মেডিকেল রেকর্ড পাওয়া যায়নি।"
                if body.language == "bn"
                else "No medical records found for the selected time period."
            ),
            key_alerts=[],
            problems_and_diagnoses=[],
            abnormal_highlights=[],
            medications=[],
            visits=[],
            pending_tests=[],
        )
        return {
            "username": session["patient_username"],
            "generated_at": generated_at,
            "records_analyzed": 0,
            "abnormal_findings_count": 0,
            "pending_tests_count": len(pending_tests),
            "report": empty_report.model_dump(),
            "disclaimer": DISCLAIMER,
        }

    lang_instruction = (
        "Write all narrative text, titles, key_alerts, and key_notes in clear, professional Bengali "
        "(keep medical test names, units, and drug names in English). Keep overall_status strictly one of: "
        "'Stable', 'Needs Attention', or 'Urgent Follow-Up'. Keep trend strictly one of: 'Increased', 'Decreased', 'New', or 'Unchanged'."
        if body.language == "bn"
        else "Write all text in concise, professional clinical English. Keep overall_status strictly one of: "
        "'Stable', 'Needs Attention', or 'Urgent Follow-Up'. Keep trend strictly one of: 'Increased', 'Decreased', 'New', or 'Unchanged'."
    )

    period_label = {
        "3m": "Last 3 Months",
        "6m": "Last 6 Months",
        "1y": "Last 1 Year",
        "all": "All Available History",
    }.get(body.range, "All Available History")

    lines = [f"Period: {period_label}"]
    if body.doctor and body.doctor != "ALL":
        lines.append(f"Doctor Filter: {body.doctor}")

    lines.append("\n--- RECORDS ---")
    for r in records[:25]:
        meds = ", ".join(
            f"{m.get('name')} | {m.get('dosage') or '-'} | {m.get('frequency') or '-'} | {m.get('duration') or '-'}"
            for m in (r.get("medications") or [])
        )
        lines.append(
            f"- [{r.get('visit_date') or 'N/A'}] {r.get('document_type')} | "
            f"Doctor: {r.get('doctor_name') or r.get('referring_doctor') or 'N/A'} | "
            f"Clinic: {r.get('hospital_or_clinic') or 'N/A'} | "
            f"Diagnosis: {', '.join(r.get('diagnosis_or_symptoms') or []) or 'N/A'} | "
            f"Meds: {meds or 'N/A'} | Summary: {r.get('summary_en') or ''}"
        )

    lines.append("\n--- ALL LAB / VITAL OBSERVATIONS (CHRONOLOGICAL) ---")
    for o in observations[:60]:
        val = o["value_numeric"] if o["value_numeric"] is not None else o["value_text"]
        flag = "ABNORMAL" if o.get("is_abnormal") is True else "NORMAL"
        lines.append(
            f"- [{o['observed_date']}] {o['display_name']}: {val} {o.get('unit') or ''} "
            f"(Ref: {o.get('reference_range') or 'N/A'}) [{flag}]"
        )

    lines.append("\n--- PENDING TESTS ---")
    for t in pending_tests:
        lines.append(f"- {t.get('test_name')} (Advised: {t.get('advised_date') or 'N/A'})")

    prompt = (
        "Generate a structured, hospital-grade read-only Clinical Handover Report for a consulting doctor. "
        "Rely STRICTLY on the provided data—never invent or guess any value or diagnosis. "
        "Highlight major drops or spikes between dates (e.g., Platelets or WBC changes) inside key_alerts and abnormal_highlights.\n"
        f"{lang_instruction}\n\n" + "\n".join(lines)
    )

    ai_res = gemini_client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ClinicalReportSchema,
            temperature=0.1,
        ),
    )
    report = ClinicalReportSchema.model_validate_json(ai_res.text)

    return {
        "username": session["patient_username"],
        "generated_at": generated_at,
        "records_analyzed": len(records),
        "abnormal_findings_count": len(abnormal_obs),
        "pending_tests_count": len(pending_tests),
        "report": report.model_dump(),
        "disclaimer": DISCLAIMER,
    }


@router.post("/revoke")
async def revoke_doctor_session(
    token: Optional[str] = Query(None),
    x_doctor_token: Optional[str] = Header(default=None, alias="X-Doctor-Token"),
):
    raw_token = _extract_token(x_doctor_token, token)
    sb.table("doctor_access_sessions").update({"revoked": True}).eq(
        "session_token_hash", _hash(raw_token)
    ).execute()
    return {"message": "Doctor session ended successfully."}
