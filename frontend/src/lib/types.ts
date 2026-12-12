export interface Medication {
  name: string;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
}

export interface RecommendedTest {
  test_name: string;
  status: string;
}

export interface ClinicalObservation {
  feature_key: string;
  display_name: string;
  category: string;
  value_numeric?: number | null;
  value_text?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  is_abnormal?: boolean | null;
}

export interface ExtractedMedicalRecord {
  document_type: string;
  doctor_name?: string | null;
  referring_doctor?: string | null;
  reporting_doctor?: string | null;
  hospital_or_clinic?: string | null;
  visit_date?: string | null;
  visit_time?: string | null;
  diagnosis_or_symptoms: string[];
  medications: Medication[];
  recommended_tests: RecommendedTest[];
  observations: ClinicalObservation[];
  summary_en: string;
  summary_bn: string;
}

export interface CompletedTestLink {
  id: string;
  test_name: string;
}

export interface UploadResponse {
  message: string;
  record_id: string;
  observations_saved: number;
  completed_tests_linked: CompletedTestLink[];
  data: ExtractedMedicalRecord;
}

export interface MedicalRecord {
  id: string;
  document_type: string;
  doctor_name?: string | null;
  referring_doctor?: string | null;
  reporting_doctor?: string | null;
  hospital_or_clinic?: string | null;
  visit_date?: string | null;
  visit_time?: string | null;
  diagnosis_or_symptoms: string[];
  medications: Medication[];
  recommended_tests: RecommendedTest[];
  summary_en: string;
  summary_bn: string;
  file_path?: string | null;
  file_mime_type?: string | null;
  file_url?: string | null;
  created_at: string;
}

export interface PendingTest {
  id: string;
  record_id: string;
  test_name: string;
  status: string;
  advised_date?: string | null;
  completed_record_id?: string | null;
  created_at: string;
}

export interface ChatSource {
  id: string;
  document_type: string;
  doctor_name?: string | null;
  visit_date?: string | null;
  similarity: number;
}

export interface Disclaimer {
  en: string;
  bn: string;
}

export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
  pending_tests_count: number;
  disclaimer: Disclaimer;
}

export interface DoctorSummaryResponse {
  user_id: string;
  records_analyzed: number;
  pending_tests_count?: number;
  abnormal_findings_count?: number;
  summary: string;
  disclaimer: Disclaimer;
}
