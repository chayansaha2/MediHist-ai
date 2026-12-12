import os
import re
import uuid
from typing import Optional

from dotenv import load_dotenv
from supabase import create_client

from app.core.config import settings

load_dotenv()

BUCKET_NAME = "medical-documents"

SUPABASE_URL = os.getenv("SUPABASE_URL") or getattr(settings, "SUPABASE_URL", "")
SUPABASE_KEY = (
    os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    or os.getenv("SUPABASE_KEY")
    or getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "")
    or getattr(settings, "SUPABASE_KEY", "")
)
sb = create_client(SUPABASE_URL, SUPABASE_KEY)


def upload_original_file(
    user_id: str, file_bytes: bytes, filename: str, content_type: str
) -> Optional[str]:
    """Upload raw image/PDF bytes to Supabase private storage and return the object path."""
    try:
        safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename or "document")
        path = f"{user_id}/{uuid.uuid4().hex}_{safe_name}"
        sb.storage.from_(BUCKET_NAME).upload(
            path=path,
            file=file_bytes,
            file_options={"content-type": content_type, "upsert": "false"},
        )
        return path
    except Exception as exc:
        print(f"[STORAGE UPLOAD WARN] {exc}")
        return None


def attach_file_metadata(record_id: str, file_path: Optional[str], mime_type: str) -> None:
    """Persist storage path and MIME type on the medical_records row."""
    if not record_id or not file_path:
        return
    try:
        sb.table("medical_records").update(
            {"file_path": file_path, "file_mime_type": mime_type}
        ).eq("id", record_id).execute()
    except Exception as exc:
        print(f"[STORAGE DB UPDATE WARN] {exc}")


def create_signed_file_url(file_path: Optional[str], expires_in: int = 1800) -> Optional[str]:
    """Generate a temporary signed URL (default 30 minutes) for a private file."""
    if not file_path:
        return None
    try:
        res = sb.storage.from_(BUCKET_NAME).create_signed_url(file_path, expires_in)
        if isinstance(res, dict):
            return res.get("signedURL") or res.get("signedUrl")
        return None
    except Exception as exc:
        print(f"[STORAGE SIGNED URL WARN] {exc}")
        return None


def attach_signed_urls(records: list) -> list:
    """Attach temporary signed URLs to each record dictionary in-place."""
    for record in records or []:
        if isinstance(record, dict):
            record["file_url"] = (
                create_signed_file_url(record["file_path"])
                if record.get("file_path")
                else None
            )
    return records
