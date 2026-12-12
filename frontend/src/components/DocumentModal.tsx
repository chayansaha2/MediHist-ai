"use client";

import { ExternalLink, FileText, X } from "lucide-react";

interface Props {
  url: string;
  mimeType?: string | null;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export function DocumentModal({ url, mimeType, title, subtitle, onClose }: Props) {
  const isPdf =
    mimeType === "application/pdf" || url.toLowerCase().includes(".pdf");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 truncate text-sm font-bold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              {title}
            </h3>
            {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              New Tab
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-3 dark:bg-slate-950">
          {isPdf ? (
            <iframe
              src={url}
              title={title}
              className="h-[75vh] w-full rounded-xl bg-white"
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={url}
              alt={title}
              className="mx-auto max-h-[75vh] rounded-xl object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
}
