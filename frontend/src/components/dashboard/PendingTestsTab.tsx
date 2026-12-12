"use client";

import { Calendar, CheckCircle2, Clock, Upload } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { PendingTest } from "@/lib/types";

interface Props {
  tests: PendingTest[];
  onGoToUpload: () => void;
}

export function PendingTestsTab({ tests, onGoToUpload }: Props) {
  const { lang } = useApp();
  const dt = dashboardText[lang];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{dt.pendingTitle}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{dt.pendingSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onGoToUpload}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Upload className="h-3.5 w-3.5" />
          {dt.uploadReportShortcut}
        </button>
      </div>

      {tests.length === 0 ? (
        <div className="mt-8 flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-slate-500">
          <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          <p>{dt.noPending}</p>
        </div>
      ) : (
        <div className="mt-6 divide-y divide-slate-200 dark:divide-slate-800">
          {tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{test.test_name}</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  {dt.advisedOn}: {test.advised_date || test.created_at.slice(0, 10)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Clock className="h-3.5 w-3.5" />
                {dt.statusPending}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
