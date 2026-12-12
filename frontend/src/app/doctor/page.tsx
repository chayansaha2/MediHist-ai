"use client";

import { Stethoscope } from "lucide-react";
import { useApp } from "@/context/AppContext";

export default function DoctorPortalPlaceholder() {
  const { t } = useApp();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
        <Stethoscope className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.doctorPortalTitle}</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {t.doctorPortalDesc}
      </p>
    </div>
  );
}
