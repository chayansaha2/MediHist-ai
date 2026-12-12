"use client";

import { ChangeEvent, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  FileUp,
  Link2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { uploadMedicalRecord } from "@/lib/api";
import { UploadResponse } from "@/lib/types";

interface Props {
  userId: string;
  onUploadComplete: () => void;
}

export function UploadTab({ userId, onUploadComplete }: Props) {
  const { lang } = useApp();
  const dt = dashboardText[lang];

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResponse | null>(null);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setResult(null);
    setError(null);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const res = await uploadMedicalRecord(file, userId);
      setResult(res);
      onUploadComplete();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{dt.uploadTitle}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{dt.uploadSubtitle}</p>

        {/* Hidden inputs for Camera & File picker */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelect}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf,.pdf"
          onChange={handleFileSelect}
          className="hidden"
        />

        {!previewUrl ? (
          <div className="mt-6 flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-10 text-center dark:border-slate-700 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Camera className="h-4 w-4" />
                {dt.takePhoto}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <FileUp className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                {dt.chooseFile}
              </button>
            </div>
            <p className="text-xs text-slate-500">PNG, JPG, JPEG, WEBP, PDF</p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
              {file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) ? (
                <div className="flex flex-col">
                  <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                    <FileText className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    <span className="truncate">{file.name}</span>
                    <span className="ml-auto text-slate-500">
                      {(file.size / 1024).toFixed(0)} KB
                    </span>
                  </div>
                  <iframe
                    src={previewUrl}
                    title="Selected PDF document"
                    className="h-96 w-full bg-white"
                  />
                </div>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewUrl}
                  alt="Selected medical document"
                  className="mx-auto max-h-96 object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="truncate text-xs text-slate-500">{file?.name}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {dt.changeImage}
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleUpload}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {dt.analyzing}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      {dt.analyzeBtn}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Extracted Result Card */}
      {result && (
        <div className="space-y-4 rounded-2xl border border-emerald-300 bg-white p-6 dark:border-emerald-900/60 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-bold">{dt.uploadSuccess}</span>
            </div>
            <span className="rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
              {result.observations_saved} {dt.obsSaved}
            </span>
          </div>

          {result.completed_tests_linked?.length > 0 && (
            <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 p-3 text-sm text-teal-800 dark:text-teal-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <Link2 className="h-4 w-4" />
                {dt.autoLinkedTitle}:
              </div>
              <ul className="mt-1 list-inside list-disc text-xs">
                {result.completed_tests_linked.map((t) => (
                  <li key={t.id}>{t.test_name}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs text-slate-500">{result.data.document_type}</p>
              <p className="font-semibold text-slate-900 dark:text-white">
                {result.data.hospital_or_clinic || "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs text-slate-500">{dt.doctorLabel}</p>
              <p className="font-semibold text-slate-900 dark:text-white">
                {result.data.doctor_name || result.data.referring_doctor || "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <p className="text-xs text-slate-500">{dt.dateLabel}</p>
              <p className="font-semibold text-slate-900 dark:text-white">
                {result.data.visit_date || "—"}{" "}
                {result.data.visit_time ? `(${result.data.visit_time})` : ""}
              </p>
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300">
            {lang === "bn" ? result.data.summary_bn : result.data.summary_en}
          </p>

          {result.data.observations.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-4">Test / Vital</th>
                    <th className="py-2 pr-4">Value</th>
                    <th className="py-2 pr-4">Reference</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {result.data.observations.map((obs, idx) => (
                    <tr key={`${obs.feature_key}-${idx}`}>
                      <td className="py-2 pr-4 font-medium text-slate-900 dark:text-white">
                        {obs.display_name}
                      </td>
                      <td className="py-2 pr-4 font-mono">
                        {obs.value_numeric !== null && obs.value_numeric !== undefined
                          ? obs.value_numeric
                          : obs.value_text || "—"}{" "}
                        {obs.unit || ""}
                      </td>
                      <td className="py-2 pr-4 text-slate-500">{obs.reference_range || "—"}</td>
                      <td className="py-2">
                        {obs.is_abnormal === true ? (
                          <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-semibold text-red-600 dark:text-red-400">
                            {dt.abnormal}
                          </span>
                        ) : obs.is_abnormal === false ? (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                            {dt.normal}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-500">{dt.noObservations}</p>
          )}
        </div>
      )}
    </div>
  );
}
