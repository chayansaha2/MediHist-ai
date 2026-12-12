"use client";

import {
  Activity,
  AlertTriangle,
  Calendar,
  Clock,
  FileText,
  Pill,
  Printer,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import { DoctorObservation, DoctorPortalSummaryResponse } from "@/lib/doctorApi";
import { MiniTrendGrid } from "./TrendChart";

interface Props {
  data: DoctorPortalSummaryResponse;
  observations: DoctorObservation[];
  periodLabel: string;
  lang: "en" | "bn";
}

export function ClinicalReportView({ data, observations, periodLabel, lang }: Props) {
  const { report } = data;
  const bn = lang === "bn";

  const statusStyle =
    report.overall_status === "Urgent Follow-Up"
      ? "border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-400"
      : report.overall_status === "Needs Attention"
      ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";

  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
      {/* Report Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">
            MediHist-ai • {bn ? "রিড-অনলি ক্লিনিক্যাল রিপোর্ট" : "Read-Only Clinical Report"}
          </p>
          <h3 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {report.report_title}
          </h3>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>
              Patient ID: <strong className="font-mono text-slate-800 dark:text-slate-200">@{data.username}</strong>
            </span>
            <span>•</span>
            <span>
              {bn ? "সময়কাল" : "Period"}: <strong>{periodLabel}</strong>
            </span>
            <span>•</span>
            <span>
              {bn ? "তৈরির তারিখ" : "Generated"}: {data.generated_at.slice(0, 10)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${statusStyle}`}>
            {report.overall_status}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            {bn ? "প্রিন্ট / PDF" : "Print / Save PDF"}
          </button>
        </div>
      </div>

      <div className="space-y-6 p-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-medium text-slate-500">
              {bn ? "বিশ্লেষিত রেকর্ড" : "Records Analyzed"}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {data.records_analyzed}
            </p>
          </div>
          <div className="rounded-xl border border-red-200 bg-white p-3.5 dark:border-red-900/50 dark:bg-slate-900">
            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {bn ? "অস্বাভাবিক ফলাফল" : "Abnormal Findings"}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-red-600 dark:text-red-400">
              {data.abnormal_findings_count}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-medium text-slate-500">
              {bn ? "ওষুধসমূহ" : "Medications"}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-teal-600 dark:text-teal-400">
              {report.medications.length}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-white p-3.5 dark:border-amber-900/50 dark:bg-slate-900">
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
              {bn ? "পেন্ডিং টেস্ট" : "Pending Tests"}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
              {data.pending_tests_count}
            </p>
          </div>
        </div>

        {/* Key Clinical Alerts */}
        {report.key_alerts.length > 0 && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/30">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
              <AlertTriangle className="h-4 w-4" />
              {bn ? "গুরুত্বপূর্ণ সতর্কতা" : "Key Clinical Alerts"}
            </h4>
            <ul className="mt-2 space-y-1.5 text-sm text-red-900 dark:text-red-100">
              {report.key_alerts.map((alert, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                  <span>{alert}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Executive Summary & Diagnoses */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <FileText className="h-3.5 w-3.5 text-teal-500" />
            {bn ? "সারসংক্ষেপ" : "Executive Clinical Summary"}
          </h4>
          <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {report.executive_summary}
          </p>

          {report.problems_and_diagnoses.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {report.problems_and_diagnoses.map((p, i) => (
                <span
                  key={i}
                  className="rounded-lg bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300"
                >
                  {p}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Embedded Visual Trend Charts */}
        {observations.length > 0 && (
          <div>
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Activity className="h-3.5 w-3.5 text-teal-500" />
              {bn ? "ভিজ্যুয়াল ল্যাব ট্রেন্ড" : "Visual Lab Trends"}
            </h4>
            <MiniTrendGrid observations={observations} />
          </div>
        )}

        {/* Abnormal Highlights Table */}
        {report.abnormal_highlights.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              {bn ? "অস্বাভাবিক ফলাফলের তুলনা" : "Abnormal Lab / Vital Highlights"}
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-4">{bn ? "টেস্ট" : "Test"}</th>
                    <th className="py-2 pr-4">{bn ? "আগের মান" : "Previous"}</th>
                    <th className="py-2 pr-4">{bn ? "সর্বশেষ মান" : "Latest"}</th>
                    <th className="py-2 pr-4">{bn ? "রেফারেন্স" : "Reference"}</th>
                    <th className="py-2">{bn ? "ট্রেন্ড" : "Trend"}</th>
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
                      <td className="py-2.5 pr-4 text-slate-500">{item.reference_range || "—"}</td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {item.trend}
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
        <div className="grid gap-4 lg:grid-cols-2">
          {report.medications.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Pill className="h-3.5 w-3.5 text-teal-500" />
                {bn ? "বর্তমান / সাম্প্রতিক ওষুধ" : "Medications Prescribed"}
              </h4>
              <div className="space-y-2">
                {report.medications.map((m, i) => (
                  <div key={i} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {m.name} {m.dosage && m.dosage !== "-" ? `(${m.dosage})` : ""}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {[m.schedule, m.duration].filter((x) => x && x !== "-").join(" • ") || "—"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.pending_tests.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                {bn ? "বাকি থাকা / ফলো-আপ টেস্ট" : "Pending / Follow-Up Tests"}
              </h4>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {report.pending_tests.map((t, i) => (
                  <div key={i} className="flex items-center justify-between py-2.5 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">{t.test_name}</span>
                    <span className="text-slate-500">{t.advised_date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Consultations Overview */}
        {report.visits.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Stethoscope className="h-3.5 w-3.5 text-teal-500" />
              {bn ? "ভিজিট ও রিপোর্টের তালিকা" : "Consultations & Reports Overview"}
            </h4>
            <div className="space-y-2.5">
              {report.visits.map((v, i) => (
                <div
                  key={i}
                  className="flex flex-col gap-1 rounded-lg bg-slate-50 p-3 text-xs sm:flex-row sm:items-center sm:justify-between dark:bg-slate-950"
                >
                  <div>
                    <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                      <Calendar className="h-3 w-3" /> {v.date}
                    </span>{" "}
                    <span className="ml-1 font-bold text-slate-900 dark:text-white">
                      {v.doc_type}
                    </span>
                    <span className="text-slate-500">
                      {" "}— {v.doctor} ({v.clinic})
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{v.key_note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Disclaimer Footer */}
        <div className="flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{data.disclaimer[lang]}</span>
        </div>
      </div>
    </div>
  );
}
