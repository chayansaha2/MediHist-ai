"use client";

import { useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  Clock,
  FileText,
  Loader2,
  Pill,
  Printer,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { fetchDoctorSummary } from "@/lib/api";
import { DoctorSummaryResponse } from "@/lib/types";

interface AbnormalItem {
  test_name: string;
  previous_value?: string | null;
  latest_value: string;
  reference_range?: string | null;
  trend?: string | null;
}

interface MedItem {
  name: string;
  dosage?: string | null;
  schedule?: string | null;
  duration?: string | null;
}

interface VisitItem {
  date?: string | null;
  doctor?: string | null;
  clinic?: string | null;
  doc_type?: string | null;
  key_note?: string | null;
}

interface PendingItem {
  test_name: string;
  advised_date?: string | null;
}

interface StructuredVisitReport {
  report_title: string;
  overall_status: string;
  executive_summary: string;
  key_alerts: string[];
  problems_and_diagnoses: string[];
  abnormal_highlights: AbnormalItem[];
  medications: MedItem[];
  visits: VisitItem[];
  pending_tests: PendingItem[];
}

function parseReportFromResponse(
  res: DoctorSummaryResponse & { report?: Partial<StructuredVisitReport> },
  lang: "en" | "bn"
): StructuredVisitReport {
  const bn = lang === "bn";
  const r = res.report;

  if (r && (r.executive_summary || r.report_title)) {
    return {
      report_title:
        r.report_title ||
        (bn ? "ডাক্তার ভিজিট ক্লিনিক্যাল রিপোর্ট" : "Doctor Visit Clinical Report"),
      overall_status: r.overall_status || (bn ? "পর্যালোচনা প্রয়োজন" : "Needs Attention"),
      executive_summary: r.executive_summary || "",
      key_alerts: Array.isArray(r.key_alerts) ? r.key_alerts : [],
      problems_and_diagnoses: Array.isArray(r.problems_and_diagnoses)
        ? r.problems_and_diagnoses
        : [],
      abnormal_highlights: Array.isArray(r.abnormal_highlights)
        ? r.abnormal_highlights
        : [],
      medications: Array.isArray(r.medications) ? r.medications : [],
      visits: Array.isArray(r.visits) ? r.visits : [],
      pending_tests: Array.isArray(r.pending_tests) ? r.pending_tests : [],
    };
  }

  // Fallback parser if backend returns markdown/text summary
  const text = (res.summary || "").replace(/\*\*/g, "").trim();
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const keyAlerts: string[] = [];
  const diagnoses: string[] = [];
  const abnormalHighlights: AbnormalItem[] = [];
  const medications: MedItem[] = [];
  const pendingTests: PendingItem[] = [];
  const summaryLines: string[] = [];

  for (const line of lines) {
    const clean = line.replace(/^(?:[-*•]+|\d+\.)\s*/, "").trim();
    const lower = clean.toLowerCase();

    if (
      lower.includes("abnormal") ||
      lower.includes("positive") ||
      lower.includes("low") ||
      lower.includes("high") ||
      lower.includes("অস্বাভাবিক")
    ) {
      const colonIdx = clean.indexOf(":");
      if (colonIdx > 0 && colonIdx < 45) {
        const testName = clean.slice(0, colonIdx).trim();
        const rest = clean.slice(colonIdx + 1).trim();
        const refMatch = rest.match(/\(?\s*(?:Reference|Ref|স্বাভাবিক)[^)]*\)?/i);
        abnormalHighlights.push({
          test_name: testName,
          latest_value: refMatch ? rest.replace(refMatch[0], "").trim() : rest,
          reference_range: refMatch ? refMatch[0].replace(/[()]/g, "").trim() : "—",
          trend: bn ? "পর্যবেক্ষণাধীন" : "Observed",
        });
      }
      if (keyAlerts.length < 5) {
        keyAlerts.push(clean);
      }
    } else if (
      lower.includes("anemia") ||
      lower.includes("dengue") ||
      lower.includes("sugar") ||
      lower.includes("diagnosis") ||
      lower.includes("রোগ")
    ) {
      diagnoses.push(clean);
    } else if (lower.includes("med") || lower.includes("tab") || lower.includes("cap") || lower.includes("ওষুধ")) {
      medications.push({ name: clean });
    } else if (lower.includes("pending") || lower.includes("test") || lower.includes("টেস্ট")) {
      pendingTests.push({ test_name: clean });
    } else if (!/^\d+\.\s+[A-Za-z\u0980-\u09FF\s&/]+$/.test(clean)) {
      summaryLines.push(clean);
    }
  }

  return {
    report_title: bn
      ? "ডাক্তার ভিজিট প্রি-ভিজিট রিপোর্ট"
      : "Doctor Visit Pre-Consultation Report",
    overall_status:
      (res.abnormal_findings_count || 0) > 0
        ? bn
          ? "পর্যালোচনা প্রয়োজন"
          : "Needs Attention"
        : bn
        ? "স্থিতিশীল"
        : "Stable",
    executive_summary:
      summaryLines.slice(0, 3).join(" ") ||
      (bn
        ? "আপলোডকৃত মেডিকেল রেকর্ড ও ল্যাব রিপোর্টের ভিত্তিতে সংক্ষিপ্ত ক্লিনিক্যাল সারসংক্ষেপ নিচে দেওয়া হলো।"
        : "Structured clinical overview synthesized from your uploaded medical records and lab reports."),
    key_alerts: keyAlerts,
    problems_and_diagnoses: diagnoses,
    abnormal_highlights: abnormalHighlights,
    medications,
    visits: [],
    pending_tests: pendingTests,
  };
}

export function SummaryTab({ userId }: { userId: string }) {
  const { lang } = useApp();
  const dt = dashboardText[lang];
  const bn = lang === "bn";

  const [summaryLang, setSummaryLang] = useState<"en" | "bn">(lang);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawData, setRawData] = useState<DoctorSummaryResponse | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDoctorSummary(userId, summaryLang);
      setRawData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate summary.");
    } finally {
      setLoading(false);
    }
  };

  const report = rawData ? parseReportFromResponse(rawData, summaryLang) : null;

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{dt.summaryTitle}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{dt.summarySubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSummaryLang("en")}
              className={`rounded-lg px-3 py-1.5 ${
                summaryLang === "en"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setSummaryLang("bn")}
              className={`rounded-lg px-3 py-1.5 ${
                summaryLang === "bn"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {dt.generating}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {dt.generateSummary}
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Full Doctor Visit Clinical Report */}
      {rawData && report && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {/* Report Top Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 p-6 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
                <Stethoscope className="h-3.5 w-3.5" />
                MediHist-ai • {summaryLang === "bn" ? "ডাক্তার ভিজিট রিপোর্ট" : "Doctor Visit Handover"}
              </span>
              <h3 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                {report.report_title}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {summaryLang === "bn" ? "তৈরির তারিখ" : "Generated"}:{" "}
                {new Date().toISOString().slice(0, 10)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                {report.overall_status}
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="print:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                {summaryLang === "bn" ? "প্রিন্ট / PDF" : "Print / Save PDF"}
              </button>
            </div>
          </div>

          <div className="space-y-6 p-6">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">{dt.recordsAnalyzed}</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {rawData.records_analyzed}
                </p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-900/50 dark:bg-red-950/20">
                <p className="text-xs text-red-600 dark:text-red-400">{dt.abnormalCount}</p>
                <p className="mt-1 text-2xl font-extrabold text-red-600 dark:text-red-400">
                  {rawData.abnormal_findings_count ?? 0}
                </p>
              </div>
              <div className="col-span-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:col-span-1 dark:border-amber-900/50 dark:bg-amber-950/20">
                <p className="text-xs text-amber-700 dark:text-amber-300">{dt.pendingCount}</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {rawData.pending_tests_count ?? 0}
                </p>
              </div>
            </div>

            {/* Key Alerts */}
            {report.key_alerts.length > 0 && (
              <div className="rounded-xl border border-red-300 bg-red-50/80 p-4 dark:border-red-900/60 dark:bg-red-950/30">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                  <AlertTriangle className="h-4 w-4" />
                  {summaryLang === "bn" ? "গুরুত্বপূর্ণ ক্লিনিক্যাল সতর্কতা" : "Key Clinical Alerts"}
                </h4>
                <ul className="mt-2.5 space-y-1.5 text-sm text-red-950 dark:text-red-100">
                  {report.key_alerts.map((alert, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                      <span>{alert}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Executive Summary & Diagnoses */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <FileText className="h-3.5 w-3.5 text-teal-500" />
                {summaryLang === "bn" ? "ভিজিট সারসংক্ষেপ" : "Executive Summary"}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {report.executive_summary}
              </p>

              {report.problems_and_diagnoses.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {report.problems_and_diagnoses.map((diag, i) => (
                    <span
                      key={i}
                      className="rounded-lg bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300"
                    >
                      {diag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Abnormal Findings Table */}
            {report.abnormal_highlights.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
                <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Activity className="h-3.5 w-3.5 text-red-500" />
                  {summaryLang === "bn" ? "অস্বাভাবিক ল্যাব ও ভাইটালস" : "Abnormal Lab & Vital Findings"}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                        <th className="py-2 pr-4">{summaryLang === "bn" ? "টেস্ট / প্যারামিটার" : "Parameter"}</th>
                        <th className="py-2 pr-4">{summaryLang === "bn" ? "আগের মান" : "Previous"}</th>
                        <th className="py-2 pr-4">{summaryLang === "bn" ? "সর্বশেষ মান" : "Latest Value"}</th>
                        <th className="py-2 pr-4">{summaryLang === "bn" ? "রেফারেন্স" : "Reference"}</th>
                        <th className="py-2">{summaryLang === "bn" ? "ট্রেন্ড" : "Trend"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {report.abnormal_highlights.map((item, i) => (
                        <tr key={i}>
                          <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">
                            {item.test_name}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-slate-500">
                            {item.previous_value || "—"}
                          </td>
                          <td className="py-2.5 pr-4 font-mono font-bold text-red-600 dark:text-red-400">
                            {item.latest_value}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-500">
                            {item.reference_range || "—"}
                          </td>
                          <td className="py-2.5">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {item.trend || (summaryLang === "bn" ? "অস্বাভাবিক" : "Abnormal")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Medications & Pending Tests */}
            {(report.medications.length > 0 || report.pending_tests.length > 0) && (
              <div className="grid gap-4 lg:grid-cols-2">
                {report.medications.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
                    <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <Pill className="h-3.5 w-3.5 text-teal-500" />
                      {summaryLang === "bn" ? "ওষুধের তালিকা" : "Prescribed Medications"}
                    </h4>
                    <div className="space-y-2">
                      {report.medications.map((m, i) => (
                        <div
                          key={i}
                          className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950"
                        >
                          <p className="font-bold text-slate-900 dark:text-white">
                            {m.name} {m.dosage ? `(${m.dosage})` : ""}
                          </p>
                          {(m.schedule || m.duration) && (
                            <p className="mt-0.5 text-slate-500">
                              {[m.schedule, m.duration].filter(Boolean).join(" • ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {report.pending_tests.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
                    <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <Clock className="h-3.5 w-3.5 text-amber-500" />
                      {summaryLang === "bn" ? "বাকি থাকা / ফলো-আপ টেস্ট" : "Pending / Follow-Up Tests"}
                    </h4>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {report.pending_tests.map((t, i) => (
                        <div key={i} className="flex items-center justify-between py-2.5 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {t.test_name}
                          </span>
                          {t.advised_date && (
                            <span className="text-slate-500">{t.advised_date}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Visits Overview */}
            {report.visits.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
                <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Stethoscope className="h-3.5 w-3.5 text-teal-500" />
                  {summaryLang === "bn" ? "ভিজিটসমূহ" : "Consultations Overview"}
                </h4>
                <div className="space-y-2">
                  {report.visits.map((v, i) => (
                    <div
                      key={i}
                      className="flex flex-col justify-between gap-1 rounded-lg bg-slate-50 p-3 text-xs sm:flex-row sm:items-center dark:bg-slate-950"
                    >
                      <div>
                        {v.date && (
                          <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                            <Calendar className="h-3 w-3" /> {v.date}
                          </span>
                        )}{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                          {v.doc_type || "Visit"}
                        </span>{" "}
                        <span className="text-slate-500">
                          {[v.doctor, v.clinic].filter(Boolean).join(" • ")}
                        </span>
                      </div>
                      {v.key_note && (
                        <p className="text-slate-600 dark:text-slate-300">{v.key_note}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Disclaimer */}
            <div className="flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{rawData.disclaimer[summaryLang]}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
