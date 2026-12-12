import { Disclaimer, MedicalRecord, PendingTest } from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");

export type DateRangeKey = "3m" | "6m" | "1y" | "all";

export interface DoctorObservation {
  id: string;
  record_id?: string | null;
  feature_key: string;
  display_name: string;
  category: string;
  value_numeric?: number | null;
  value_text?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  is_abnormal?: boolean | null;
  observed_date: string;
}

export interface OTPRequestResponse {
  message: string;
  masked_email: string;
  expires_in_minutes: number;
  email_sent: boolean;
  dev_otp?: string;
}

export interface OTPVerifyResponse {
  session_token: string;
  username: string;
  expires_at: string;
  expires_in_minutes: number;
}

export interface DoctorHistoryResponse {
  username: string;
  expires_at: string;
  range: DateRangeKey;
  doctors: string[];
  records_count: number;
  records: MedicalRecord[];
  pending_tests: PendingTest[];
  observations: DoctorObservation[];
  disclaimer: Disclaimer;
}

export interface ClinicalReport {
  report_title: string;
  overall_status: "Stable" | "Needs Attention" | "Urgent Follow-Up" | string;
  executive_summary: string;
  key_alerts: string[];
  problems_and_diagnoses: string[];
  abnormal_highlights: {
    test_name: string;
    previous_value?: string | null;
    latest_value: string;
    reference_range: string;
    trend: string;
  }[];
  medications: {
    name: string;
    dosage: string;
    schedule: string;
    duration: string;
  }[];
  visits: {
    date: string;
    doctor: string;
    clinic: string;
    doc_type: string;
    key_note: string;
  }[];
  pending_tests: {
    test_name: string;
    advised_date: string;
  }[];
}

export interface DoctorPortalSummaryResponse {
  username: string;
  generated_at: string;
  records_analyzed: number;
  abnormal_findings_count: number;
  pending_tests_count: number;
  report: ClinicalReport;
  disclaimer: Disclaimer;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = data.detail;
    } catch {
      // keep default
    }
    const err = new Error(detail) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export async function requestDoctorOtp(username: string): Promise<OTPRequestResponse> {
  const res = await fetch(`${API_BASE}/api/v1/doctor/request-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  return handleResponse<OTPRequestResponse>(res);
}

export async function verifyDoctorOtp(username: string, otp: string): Promise<OTPVerifyResponse> {
  const res = await fetch(`${API_BASE}/api/v1/doctor/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, otp }),
  });
  return handleResponse<OTPVerifyResponse>(res);
}

export async function fetchDoctorHistory(
  token: string,
  range: DateRangeKey = "all",
  doctor: string = "ALL"
): Promise<DoctorHistoryResponse> {
  const params = new URLSearchParams({ range });
  if (doctor && doctor !== "ALL") params.set("doctor", doctor);

  const res = await fetch(`${API_BASE}/api/v1/doctor/history?${params.toString()}`, {
    headers: { "X-Doctor-Token": token },
  });
  return handleResponse<DoctorHistoryResponse>(res);
}

export async function generateDoctorPortalSummary(
  token: string,
  range: DateRangeKey,
  doctor: string,
  language: "en" | "bn"
): Promise<DoctorPortalSummaryResponse> {
  const res = await fetch(`${API_BASE}/api/v1/doctor/summary`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Doctor-Token": token,
    },
    body: JSON.stringify({
      range,
      doctor: doctor === "ALL" ? null : doctor,
      language,
    }),
  });
  return handleResponse<DoctorPortalSummaryResponse>(res);
}

export async function revokeDoctorSession(token: string): Promise<void> {
  await fetch(`${API_BASE}/api/v1/doctor/revoke`, {
    method: "POST",
    headers: { "X-Doctor-Token": token },
  });
}
