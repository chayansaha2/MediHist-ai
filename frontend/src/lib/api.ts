import {
  ChatResponse,
  DoctorSummaryResponse,
  MedicalRecord,
  PendingTest,
  UploadResponse,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.detail) detail = errData.detail;
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function uploadMedicalRecord(
  file: File,
  userId: string
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(
    `${API_BASE}/api/v1/records/upload?user_id=${encodeURIComponent(userId)}`,
    {
      method: "POST",
      body: formData,
    }
  );
  return handleResponse<UploadResponse>(res);
}

export async function fetchMedicalRecords(
  userId: string
): Promise<{ count: number; records: MedicalRecord[] }> {
  const res = await fetch(
    `${API_BASE}/api/v1/records?user_id=${encodeURIComponent(userId)}`
  );
  return handleResponse<{ count: number; records: MedicalRecord[] }>(res);
}

export async function fetchPendingTests(
  userId: string
): Promise<{ count: number; pending_tests: PendingTest[] }> {
  const res = await fetch(
    `${API_BASE}/api/v1/tests/pending?user_id=${encodeURIComponent(userId)}`
  );
  return handleResponse<{ count: number; pending_tests: PendingTest[] }>(res);
}

export async function sendChatQuery(
  question: string,
  userId: string,
  language: "auto" | "en" | "bn" = "auto"
): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/api/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, user_id: userId, language }),
  });
  return handleResponse<ChatResponse>(res);
}

export async function fetchDoctorSummary(
  userId: string,
  language: "en" | "bn" = "en"
): Promise<DoctorSummaryResponse> {
  const res = await fetch(
    `${API_BASE}/api/v1/records/summary?user_id=${encodeURIComponent(
      userId
    )}&language=${language}`
  );
  return handleResponse<DoctorSummaryResponse>(res);
}
