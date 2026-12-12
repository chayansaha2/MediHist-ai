"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  FileImage,
  FileText,
  FileUp,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { uploadMedicalRecord } from "@/lib/api";
import { UploadResponse } from "@/lib/types";

interface Props {
  userId: string;
  onUploadComplete: () => void;
}

type QueueStatus = "pending" | "uploading" | "done" | "error";

interface QueueItem {
  id: string;
  file: File;
  status: QueueStatus;
  result?: UploadResponse;
  error?: string;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function looksLikePrescription(filename: string): boolean {
  const lower = filename.toLowerCase();
  return lower.includes("presc") || lower.includes("rx") || lower.includes("script");
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadTab({ userId, onUploadComplete }: Props) {
  const { lang } = useApp();
  const bn = lang === "bn";
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const valid: QueueItem[] = [];
    let skipped = 0;

    for (const file of incoming) {
      const okType =
        ACCEPTED_TYPES.includes(file.type) ||
        /\.(jpe?g|png|webp|pdf)$/i.test(file.name);
      if (!okType) {
        skipped += 1;
        continue;
      }
      valid.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        status: "pending",
      });
    }

    if (skipped > 0) {
      setNotice(
        bn
          ? `${skipped}টি ফাইল বাদ দেওয়া হয়েছে (শুধু JPG, PNG, WebP বা PDF সমর্থিত)।`
          : `Skipped ${skipped} unsupported file(s). Only JPG, PNG, WebP, and PDF are allowed.`
      );
    } else {
      setNotice(null);
    }

    if (valid.length === 0) return;

    // Place files whose names look like prescriptions at the front of the newly added batch
    valid.sort((a, b) => {
      const aRx = looksLikePrescription(a.file.name) ? 0 : 1;
      const bRx = looksLikePrescription(b.file.name) ? 0 : 1;
      return aRx - bRx;
    });

    setQueue((prev) => [...prev, ...valid]);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFiles(e.target.files);
      e.target.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) {
      addFiles(e.dataTransfer.files);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    setQueue((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCompleted = () => {
    setQueue((prev) => prev.filter((item) => item.status !== "done"));
  };

  const retryFailed = () => {
    setQueue((prev) =>
      prev.map((item) =>
        item.status === "error" ? { ...item, status: "pending", error: undefined } : item
      )
    );
  };

  const processQueue = async () => {
    const pendingIds = queue.filter((q) => q.status === "pending").map((q) => q.id);
    if (pendingIds.length === 0 || isProcessing) return;

    setIsProcessing(true);
    setNotice(null);
    let anySuccess = false;

    for (const id of pendingIds) {
      const current = queue.find((q) => q.id === id);
      if (!current) continue;

      setQueue((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "uploading", error: undefined } : item
        )
      );

      try {
        const res = await uploadMedicalRecord(current.file, userId);
        anySuccess = true;
        setQueue((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, status: "done", result: res } : item
          )
        );
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Upload failed. Please try again.";
        setQueue((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, status: "error", error: message } : item
          )
        );
      }
    }

    setIsProcessing(false);
    if (anySuccess) {
      onUploadComplete();
    }
  };

  const pendingCount = queue.filter((q) => q.status === "pending").length;
  const doneCount = queue.filter((q) => q.status === "done").length;
  const errorCount = queue.filter((q) => q.status === "error").length;

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {bn ? "প্রেসক্রিপশন ও রিপোর্ট আপলোড করুন" : "Upload Prescriptions & Reports"}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {bn
            ? "একই ভিজিটের একাধিক ছবি ও PDF একসাথে সিলেক্ট করুন। প্রেসক্রিপশন সবার উপরে রাখলে টেস্টগুলো পরের ল্যাব রিপোর্টের সাথে অটো-লিংক হবে।"
            : "Select multiple images or PDFs from the same visit at once. Keep prescriptions at the top so advised tests auto-link with lab reports."}
        </p>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isProcessing && inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-teal-500 bg-teal-500/10"
            : "border-slate-300 bg-slate-50 hover:border-teal-500/70 dark:border-slate-700 dark:bg-slate-950"
        } ${isProcessing ? "pointer-events-none opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf,.pdf,.jpg,.jpeg,.png,.webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
          <FileUp className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
          {bn
            ? "একাধিক ফাইল ড্র্যাগ করে ছাড়ুন বা ক্লিক করে সিলেক্ট করুন"
            : "Drag & drop multiple files here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          JPG, PNG, WebP, PDF • {bn ? "একাধিক ফাইল একসাথে নেওয়া যাবে" : "Batch upload supported"}
        </p>
      </div>

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Upload Queue */}
      {queue.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-200">
                {bn ? `কিউতে আছে: ${queue.length}টি ফাইল` : `Queue: ${queue.length} file(s)`}
              </span>
              {doneCount > 0 && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                  {bn ? `সম্পন্ন: ${doneCount}` : `Done: ${doneCount}`}
                </span>
              )}
              {errorCount > 0 && (
                <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-red-700 dark:text-red-300">
                  {bn ? `ব্যর্থ: ${errorCount}` : `Failed: ${errorCount}`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {errorCount > 0 && !isProcessing && (
                <button
                  type="button"
                  onClick={retryFailed}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {bn ? "ব্যর্থগুলো আবার দিন" : "Retry Failed"}
                </button>
              )}
              {doneCount > 0 && !isProcessing && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {bn ? "সম্পন্নগুলো সরান" : "Clear Done"}
                </button>
              )}
              <button
                type="button"
                disabled={pendingCount === 0 || isProcessing}
                onClick={processQueue}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {bn ? "স্ক্যান ও আপলোড হচ্ছে..." : "Scanning & Uploading..."}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {bn
                      ? `সব আপলোড ও স্ক্যান করুন (${pendingCount})`
                      : `Upload & Scan All (${pendingCount})`}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          {(isProcessing || doneCount > 0) && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-teal-500 transition-all duration-300"
                style={{
                  width: `${Math.round(((doneCount + errorCount) / queue.length) * 100)}%`,
                }}
              />
            </div>
          )}

          {/* File Rows */}
          <div className="space-y-2">
            {queue.map((item, idx) => {
              const isPdf =
                item.file.type === "application/pdf" ||
                item.file.name.toLowerCase().endsWith(".pdf");
              const canReorder = !isProcessing && item.status === "pending";
              const docType = item.result?.data?.document_type;
              const visitDate = item.result?.data?.visit_date;
              const obsSaved = item.result?.observations_saved ?? 0;
              const rawLinked = item.result?.completed_tests_linked;
              const linked = Array.isArray(rawLinked) ? rawLinked.length : rawLinked ?? 0;

              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="w-5 text-center font-mono text-xs text-slate-400">
                      {idx + 1}
                    </span>
                    {isPdf ? (
                      <FileText className="h-5 w-5 shrink-0 text-red-500" />
                    ) : (
                      <FileImage className="h-5 w-5 shrink-0 text-teal-500" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.file.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span>{formatBytes(item.file.size)}</span>
                        {looksLikePrescription(item.file.name) && item.status === "pending" && (
                          <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-semibold text-teal-700 dark:text-teal-300">
                            {bn ? "প্রেসক্রিপশন (আগে)" : "Prescription (first)"}
                          </span>
                        )}
                        {item.status === "done" && docType && (
                          <span className="font-medium text-emerald-700 dark:text-emerald-300">
                            {docType}
                            {visitDate ? ` • ${visitDate}` : ""}
                            {obsSaved > 0 ? ` • ${obsSaved} labs` : ""}
                          </span>
                        )}
                        {item.status === "done" && linked > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-medium text-teal-600 dark:text-teal-400">
                            <Link2 className="h-3 w-3" />
                            {linked} {bn ? "টেস্ট লিংকড" : "linked"}
                          </span>
                        )}
                        {item.status === "error" && item.error && (
                          <span className="text-red-600 dark:text-red-400">{item.error}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.status === "pending" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Clock className="h-3 w-3" />
                        {bn ? "অপেক্ষমান" : "Pending"}
                      </span>
                    )}
                    {item.status === "uploading" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        {bn ? "স্ক্যান হচ্ছে..." : "Scanning..."}
                      </span>
                    )}
                    {item.status === "done" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {bn ? "সম্পন্ন" : "Done"}
                      </span>
                    )}
                    {item.status === "error" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                        <AlertCircle className="h-3 w-3" />
                        {bn ? "এরর" : "Error"}
                      </span>
                    )}

                    {canReorder && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label="Move file up"
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === queue.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label="Move file down"
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {!isProcessing && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label="Remove file"
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
