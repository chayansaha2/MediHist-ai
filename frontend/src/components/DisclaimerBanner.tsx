"use client";

import { ShieldAlert } from "lucide-react";
import { useApp } from "@/context/AppContext";

export function DisclaimerBanner() {
  const { t } = useApp();

  return (
    <footer className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
      <div className="mx-auto flex max-w-6xl items-start gap-2 sm:items-center">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" />
        <p className="leading-relaxed">{t.disclaimer}</p>
      </div>
    </footer>
  );
}
