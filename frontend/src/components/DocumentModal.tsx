"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  FileWarning,
  Maximize2,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export interface DocumentItem {
  id: string;
  url?: string | null;
  mimeType?: string | null;
  docType: string;
  title: string;
  subtitle?: string;
}

interface Props {
  documents: DocumentItem[];
  initialIndex?: number;
  dateLabel?: string;
  lang?: "en" | "bn";
  onClose: () => void;
}

function isPdfDocument(url: string, mimeType?: string | null): boolean {
  return mimeType === "application/pdf" || url.toLowerCase().includes(".pdf");
}

function DocumentFrame({
  doc,
  zoom,
  bn,
  compact = false,
}: {
  doc: DocumentItem;
  zoom: number;
  bn: boolean;
  compact?: boolean;
}) {
  if (!doc.url) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/70 p-6 text-center text-slate-400">
        <FileWarning className="h-8 w-8 text-amber-400" />
        <p className="text-sm font-semibold text-slate-200">
          {bn ? "এই রেকর্ডের আসল ফাইল সংরক্ষিত নেই" : "Original file not attached"}
        </p>
        <p className="max-w-xs text-xs text-slate-400">
          {bn
            ? "এটি স্টোরেজ চালুর আগে আপলোড করা হয়েছিল। আসল কপি দেখতে ফাইলটি আবার আপলোড করুন।"
            : "This record was uploaded before file storage was enabled. Please re-upload to view the original copy."}
        </p>
      </div>
    );
  }

  if (isPdfDocument(doc.url, doc.mimeType)) {
    return (
      <iframe
        src={doc.url}
        title={doc.title}
        className={`w-full rounded-xl bg-white ${compact ? "h-[72vh]" : "h-full min-h-[78vh]"}`}
      />
    );
  }

  return (
    <div className="flex h-full w-full items-start justify-center overflow-auto rounded-xl bg-slate-950 p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={doc.url}
        alt={doc.title}
        style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
        className="max-h-full max-w-full rounded-lg object-contain transition-transform duration-150"
      />
    </div>
  );
}

export function DocumentModal({
  documents,
  initialIndex = 0,
  dateLabel,
  lang = "en",
  onClose,
}: Props) {
  const bn = lang === "bn";
  const safeInitial = Math.min(Math.max(initialIndex, 0), Math.max(documents.length - 1, 0));
  const [activeIndex, setActiveIndex] = useState(safeInitial);
  const [viewMode, setViewMode] = useState<"single" | "split">("single");
  const [zoom, setZoom] = useState(1);

  const activeDoc = documents[activeIndex];
  const hasMultiple = documents.length > 1;
  const activeIsImage = Boolean(
    activeDoc?.url && !isPdfDocument(activeDoc.url, activeDoc.mimeType)
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (!hasMultiple || viewMode === "split") return;
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) => (prev + 1) % documents.length);
        setZoom(1);
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev - 1 + documents.length) % documents.length);
        setZoom(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [documents.length, hasMultiple, onClose, viewMode]);

  if (!activeDoc) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-bold text-teal-300">
              <Maximize2 className="h-3 w-3" />
              {dateLabel || activeDoc.docType}
            </span>
            {hasMultiple && (
              <span className="text-xs font-medium text-slate-400">
                {viewMode === "split"
                  ? bn
                    ? `মোট ${documents.length}টি ডকুমেন্ট (পাশাপাশি)`
                    : `All ${documents.length} documents (Side-by-Side)`
                  : `${activeIndex + 1} / ${documents.length}`}
              </span>
            )}
          </div>
          <h3 className="mt-0.5 truncate text-sm font-bold text-white">
            {viewMode === "split"
              ? bn
                ? `${dateLabel || ""} — প্রেসক্রিপশন ও রিপোর্টসমূহ`
                : `${dateLabel || ""} — Prescriptions & Reports`
              : activeDoc.title}
          </h3>
          {viewMode === "single" && activeDoc.subtitle && (
            <p className="truncate text-xs text-slate-400">{activeDoc.subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Toggle between Single and Side-by-Side view when multiple files exist */}
          {hasMultiple && (
            <div className="flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("single")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  viewMode === "single"
                    ? "bg-teal-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Square className="h-3.5 w-3.5" />
                {bn ? "একটি করে" : "Single"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("split");
                  setZoom(1);
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  viewMode === "split"
                    ? "bg-teal-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                {bn ? "পাশাপাশি সব" : "Side-by-Side"}
              </button>
            </div>
          )}

          {/* Zoom controls for single image view */}
          {viewMode === "single" && activeIsImage && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out"
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="w-11 text-center font-mono text-[11px]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in"
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {viewMode === "single" && activeDoc.url && (
            <a
              href={activeDoc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {bn ? "নতুন ট্যাব" : "New Tab"}
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close document viewer"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
          >
            <X className="h-4 w-4" />
            {bn ? "বন্ধ" : "Close"}
          </button>
        </div>
      </div>

      {/* Main Viewer Canvas */}
      <div className="relative flex-1 overflow-auto p-3 sm:p-4">
        {viewMode === "split" && hasMultiple ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-teal-300">{doc.docType}</span>
                    {doc.subtitle && (
                      <p className="truncate text-[11px] text-slate-400">{doc.subtitle}</p>
                    )}
                  </div>
                  {doc.url && (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {bn ? "খুলুন" : "Open"}
                    </a>
                  )}
                </div>
                <div className="p-2">
                  <DocumentFrame doc={doc} zoom={1} bn={bn} compact />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="relative flex h-full w-full items-center justify-center">
            {hasMultiple && (
              <button
                type="button"
                onClick={() => {
                  setActiveIndex((prev) => (prev - 1 + documents.length) % documents.length);
                  setZoom(1);
                }}
                aria-label="Previous document"
                className="absolute left-2 z-10 rounded-full border border-slate-700 bg-slate-900/90 p-2 text-white shadow-lg hover:bg-teal-600"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <DocumentFrame doc={activeDoc} zoom={zoom} bn={bn} />

            {hasMultiple && (
              <button
                type="button"
                onClick={() => {
                  setActiveIndex((prev) => (prev + 1) % documents.length);
                  setZoom(1);
                }}
                aria-label="Next document"
                className="absolute right-2 z-10 rounded-full border border-slate-700 bg-slate-900/90 p-2 text-white shadow-lg hover:bg-teal-600"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Document Switcher Strip */}
      {hasMultiple && viewMode === "single" && (
        <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-800 bg-slate-900 px-4 py-2.5">
          {documents.map((doc, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setZoom(1);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-teal-500 bg-teal-600 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
                }`}
              >
                <span>{idx + 1}.</span>
                <span>{doc.docType}</span>
                {!doc.url && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                    {bn ? "ফাইল নেই" : "No file"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
