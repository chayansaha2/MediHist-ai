"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Columns2,
  Eye,
  FileText,
  FileWarning,
  Pill,
  RefreshCw,
  RotateCcw,
  Search,
  Stethoscope,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { MedicalRecord } from "@/lib/types";
import { DocumentItem, DocumentModal } from "@/components/DocumentModal";

interface Props {
  records: MedicalRecord[];
  loading: boolean;
  onRefresh: () => void;
}

type QuickRange = "all" | "30d" | "3m" | "6m" | "1y";

function toDocumentItem(rec: MedicalRecord): DocumentItem {
  const dateStr = (rec.visit_date || rec.created_at || "").slice(0, 10);
  return {
    id: rec.id,
    url: rec.file_url,
    mimeType: rec.file_mime_type,
    docType: rec.document_type,
    title: `${rec.document_type} — ${dateStr}`,
    subtitle: [rec.doctor_name || rec.referring_doctor, rec.hospital_or_clinic]
      .filter(Boolean)
      .join(" • "),
  };
}

export function TimelineTab({ records, loading, onRefresh }: Props) {
  const { lang } = useApp();
  const dt = dashboardText[lang];
  const bn = lang === "bn";

  const [search, setSearch] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("ALL");
  const [hospitalFilter, setHospitalFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [quickRange, setQuickRange] = useState<QuickRange>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [viewerState, setViewerState] = useState<{
    dateLabel: string;
    documents: DocumentItem[];
    initialIndex: number;
  } | null>(null);

  const doctors = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.doctor_name) set.add(r.doctor_name);
      if (r.referring_doctor) set.add(r.referring_doctor);
    });
    return Array.from(set).sort();
  }, [records]);

  const hospitals = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.hospital_or_clinic) set.add(r.hospital_or_clinic);
    });
    return Array.from(set).sort();
  }, [records]);

  const docTypes = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.document_type) set.add(r.document_type);
    });
    return Array.from(set).sort();
  }, [records]);

  const applyQuickRange = (range: QuickRange) => {
    setQuickRange(range);
    if (range === "all") {
      setFromDate("");
      setToDate("");
      return;
    }
    const now = new Date();
    const daysMap: Record<Exclude<QuickRange, "all">, number> = {
      "30d": 30,
      "3m": 90,
      "6m": 180,
      "1y": 365,
    };
    const start = new Date(now.getTime() - daysMap[range] * 86400000);
    setFromDate(start.toISOString().slice(0, 10));
    setToDate(now.toISOString().slice(0, 10));
  };

  const resetFilters = () => {
    setSearch("");
    setDoctorFilter("ALL");
    setHospitalFilter("ALL");
    setTypeFilter("ALL");
    setQuickRange("all");
    setFromDate("");
    setToDate("");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const recDate = (r.visit_date || r.created_at || "").slice(0, 10);
      if (fromDate && recDate && recDate < fromDate) return false;
      if (toDate && recDate && recDate > toDate) return false;

      if (
        doctorFilter !== "ALL" &&
        r.doctor_name !== doctorFilter &&
        r.referring_doctor !== doctorFilter
      ) {
        return false;
      }
      if (hospitalFilter !== "ALL" && r.hospital_or_clinic !== hospitalFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && r.document_type !== typeFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        r.document_type,
        r.doctor_name,
        r.referring_doctor,
        r.reporting_doctor,
        r.hospital_or_clinic,
        r.summary_en,
        r.summary_bn,
        ...(r.diagnosis_or_symptoms || []),
        ...(r.medications || []).map((m) => m.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, search, doctorFilter, hospitalFilter, typeFilter, fromDate, toDate]);

  // Group filtered records by visit/upload date (newest date first)
  const groupedByDate = useMemo(() => {
    const map = new Map<string, MedicalRecord[]>();
    filtered.forEach((rec) => {
      const dateKey = (rec.visit_date || rec.created_at || "Unknown Date").slice(0, 10);
      const list = map.get(dateKey) || [];
      list.push(rec);
      map.set(dateKey, list);
    });
    const isRx = (t?: string | null) => {
      const lower = (t || "").toLowerCase();
      return lower.includes("prescription") || lower.includes("rx") || lower.includes("প্রেসক্রিপশন");
    };
    map.forEach((list) => {
      list.sort((a, b) => {
        const diff = (isRx(a.document_type) ? 0 : 1) - (isRx(b.document_type) ? 0 : 1);
        return diff !== 0 ? diff : (a.created_at || "").localeCompare(b.created_at || "");
      });
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const openDayViewer = (dateKey: string, dayRecords: MedicalRecord[], initialIndex = 0) => {
    setViewerState({
      dateLabel: dateKey,
      documents: dayRecords.map(toDocumentItem),
      initialIndex,
    });
  };

  const quickButtons: { key: QuickRange; label: string }[] = [
    { key: "all", label: bn ? "সব সময়" : "All Time" },
    { key: "30d", label: bn ? "গত ৩০ দিন" : "30 Days" },
    { key: "3m", label: bn ? "৩ মাস" : "3 Months" },
    { key: "6m", label: bn ? "৬ মাস" : "6 Months" },
    { key: "1y", label: bn ? "১ বছর" : "1 Year" },
  ];

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {/* Quick Time Chips and Exact Date Range Picker */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-1.5">
            {quickButtons.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => applyQuickRange(b.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  quickRange === b.key
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-500">
              <span>{bn ? "থেকে:" : "From:"}</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setQuickRange("all");
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-800 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-500">
              <span>{bn ? "পর্যন্ত:" : "To:"}</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setQuickRange("all");
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-800 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <button
              type="button"
              onClick={resetFilters}
              title={bn ? "ফিল্টার রিসেট" : "Reset filters"}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {bn ? "রিসেট" : "Reset"}
            </button>
          </div>
        </div>

        {/* Search Input and Dropdown Filters */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dt.searchPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="ALL">{dt.allDoctors}</option>
            {doctors.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={hospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="ALL">{dt.allHospitals}</option>
            {hospitals.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="ALL">{dt.allTypes}</option>
              {docTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title={dt.refresh}
              className="rounded-xl border border-slate-300 p-2 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Day-Wise Grouped Records */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {dt.noRecords}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([dateKey, dayRecords]) => {
            const attachedCount = dayRecords.filter((r) => Boolean(r.file_url)).length;
            return (
              <section key={dateKey} className="space-y-3">
                {/* Date Group Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Calendar className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    <span>{dateKey}</span>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {dayRecords.length} {bn ? "টি রেকর্ড" : dayRecords.length === 1 ? "record" : "records"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDayViewer(dateKey, dayRecords, 0)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      attachedCount > 0
                        ? "bg-teal-600 text-white hover:bg-teal-700"
                        : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    {bn
                      ? `এই দিনের সব আসল কপি (${attachedCount}/${dayRecords.length})`
                      : `View Day Originals (${attachedCount}/${dayRecords.length})`}
                  </button>
                </div>

                {/* Cards for this date */}
                <div className="space-y-3">
                  {dayRecords.map((rec, idx) => {
                    const isOpen = expandedId === rec.id;
                    return (
                      <div
                        key={rec.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 transition dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                                <FileText className="h-3 w-3" />
                                {rec.document_type}
                              </span>
                              {rec.visit_time && (
                                <span className="text-xs text-slate-500">
                                  {rec.visit_time.slice(0, 5)}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm">
                              {(rec.doctor_name || rec.referring_doctor) && (
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                                  <Stethoscope className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                                  {rec.doctor_name || rec.referring_doctor}
                                </span>
                              )}
                              {rec.hospital_or_clinic && (
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                                  <Building2 className="h-4 w-4" />
                                  {rec.hospital_or_clinic}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {rec.file_url ? (
                              <button
                                type="button"
                                onClick={() => openDayViewer(dateKey, dayRecords, idx)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-500/25 dark:text-teal-300"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                {bn ? "ফুল স্ক্রিনে দেখুন" : "View Original"}
                              </button>
                            ) : (
                              <span
                                title={
                                  bn
                                    ? "পুরনো রেকর্ডে আসল ফাইল নেই। নতুন করে আপলোড করুন।"
                                    : "Original file not saved for this older record. Re-upload to attach."
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                              >
                                <FileWarning className="h-3.5 w-3.5" />
                                {bn ? "ফাইল নেই (আবার আপলোড করুন)" : "No file (re-upload)"}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : rec.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              {isOpen ? dt.hideDetails : dt.viewDetails}
                              {isOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {rec.diagnosis_or_symptoms?.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {rec.diagnosis_or_symptoms.map((d, i) => (
                              <span
                                key={i}
                                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                {d}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          {lang === "bn" ? rec.summary_bn : rec.summary_en}
                        </p>

                        {isOpen && (
                          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
                            {(rec.referring_doctor || rec.reporting_doctor) && (
                              <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                                {rec.referring_doctor && (
                                  <span>
                                    <strong>{dt.refDoctorLabel}:</strong> {rec.referring_doctor}
                                  </span>
                                )}
                                {rec.reporting_doctor && (
                                  <span>
                                    <strong>{dt.repDoctorLabel}:</strong> {rec.reporting_doctor}
                                  </span>
                                )}
                              </div>
                            )}

                            {rec.medications?.length > 0 && (
                              <div>
                                <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                                  <Pill className="h-3.5 w-3.5 text-teal-500" />
                                  {dt.medsLabel}
                                </h4>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {rec.medications.map((m, i) => (
                                    <div
                                      key={i}
                                      className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950"
                                    >
                                      <p className="font-semibold text-slate-900 dark:text-white">
                                        {m.name} {m.dosage ? `(${m.dosage})` : ""}
                                      </p>
                                      <p className="mt-0.5 text-slate-500">
                                        {[m.frequency, m.duration, m.instructions]
                                          .filter(Boolean)
                                          .join(" • ") || "—"}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {rec.recommended_tests?.length > 0 && (
                              <div>
                                <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                                  {dt.testsLabel}
                                </h4>
                                <div className="flex flex-wrap gap-2">
                                  {rec.recommended_tests.map((test, i) => (
                                    <span
                                      key={i}
                                      className="rounded-lg border border-amber-300/60 bg-amber-50 px-2.5 py-1 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
                                    >
                                      {test.test_name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {viewerState && (
        <DocumentModal
          documents={viewerState.documents}
          initialIndex={viewerState.initialIndex}
          dateLabel={viewerState.dateLabel}
          lang={lang}
          onClose={() => setViewerState(null)}
        />
      )}
    </div>
  );
}
