"use client";

import { useState } from "react";
import { AlertCircle, Check, Copy, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { fetchDoctorSummary } from "@/lib/api";
import { DoctorSummaryResponse } from "@/lib/types";

export function SummaryTab({ userId }: { userId: string }) {
  const { lang } = useApp();
  const dt = dashboardText[lang];

  const [summaryLang, setSummaryLang] = useState<"en" | "bn">(lang);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DoctorSummaryResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDoctorSummary(userId, summaryLang);
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate summary.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(
      `${data.summary}\n\n${data.disclaimer[summaryLang]}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-4">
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

      {data && (
        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-slate-100 px-3 py-1 font-semibold dark:bg-slate-800">
                {dt.recordsAnalyzed}: {data.records_analyzed}
              </span>
              {data.abnormal_findings_count !== undefined && (
                <span className="rounded-lg bg-red-500/15 px-3 py-1 font-semibold text-red-600 dark:text-red-400">
                  {dt.abnormalCount}: {data.abnormal_findings_count}
                </span>
              )}
              {data.pending_tests_count !== undefined && (
                <span className="rounded-lg bg-amber-500/15 px-3 py-1 font-semibold text-amber-700 dark:text-amber-300">
                  {dt.pendingCount}: {data.pending_tests_count}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? dt.copied : dt.copySummary}
            </button>
          </div>

          <div className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-5 text-sm leading-relaxed text-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {data.summary}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{data.disclaimer[summaryLang]}</span>
          </div>
        </div>
      )}
    </div>
  );
}
