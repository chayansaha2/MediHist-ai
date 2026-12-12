"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Columns2,
  Eye,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Pill,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  DateRangeKey,
  DoctorHistoryResponse,
  DoctorPortalSummaryResponse,
  fetchDoctorHistory,
  generateDoctorPortalSummary,
  requestDoctorOtp,
  revokeDoctorSession,
  verifyDoctorOtp,
} from "@/lib/doctorApi";
import { TrendChart } from "@/components/doctor/TrendChart";
import { ClinicalReportView } from "@/components/doctor/ClinicalReportView";
import { DocumentModal } from "@/components/DocumentModal";
import { MedicalRecord } from "@/lib/types";

const STORAGE_KEY = "medihist_doctor_session";

interface StoredSession {
  token: string;
  username: string;
  expiresAt: string;
}

const copy = {
  en: {
    title: "Doctor Read-Only OTP Portal",
    subtitle:
      "Enter the patient's username to send a 6-digit verification code to their registered email. Personal info (full name, email) remains hidden.",
    usernameLabel: "Patient Username",
    usernamePlaceholder: "e.g., rahim_ahmed",
    sendOtp: "Send Verification Code",
    sending: "Sending...",
    otpTitle: "Enter 6-Digit Verification Code",
    otpSentTo: "A 6-digit code was sent to",
    devOtpLabel: "Development Mode OTP (SMTP not configured):",
    useCode: "Fill Code",
    otpLabel: "Verification Code",
    verifyBtn: "Verify & Open Read-Only History",
    verifying: "Verifying...",
    changeUser: "Use another username",
    privacyBadge: "Read-Only • Personal Info Hidden",
    expiresIn: "Expires in",
    endSession: "End Session",
    rangeLabels: {
      "3m": "Last 3 Months",
      "6m": "Last 6 Months",
      "1y": "Last 1 Year",
      all: "All Time",
    } as Record<DateRangeKey, string>,
    allDoctors: "All Doctors",
    summaryTitle: "One-Click Clinical Summary",
    generateSummary: "Generate AI Summary",
    generating: "Generating...",
    copySummary: "Copy",
    copied: "Copied!",
    tabTrends: "Trends & Labs",
    tabTimeline: "Medical Timeline",
    tabPending: "Pending Tests",
    recordsCount: "Records",
    abnormalCount: "Abnormal",
    pendingCount: "Pending Tests",
    noRecords: "No medical records found for the selected filter.",
    noPending: "No pending diagnostic tests.",
    showDetails: "Show details",
    hideDetails: "Hide details",
    sessionExpired: "Your 30-minute doctor session has expired. Please request a new OTP.",
  },
  bn: {
    title: "ডক্টর রিড-অনলি OTP পোর্টাল",
    subtitle:
      "রোগীর ইউজারনেম দিলে তাঁদের রেজিস্টার্ড ইমেইলে একটি ৬-ডিজিটের ভেরিফিকেশন কোড যাবে। রোগীর পার্সোনাল তথ্য (নাম, ইমেইল) সম্পূর্ণ গোপন থাকবে।",
    usernameLabel: "রোগীর ইউজারনেম",
    usernamePlaceholder: "যেমন: rahim_ahmed",
    sendOtp: "ভেরিফিকেশন কোড পাঠান",
    sending: "পাঠানো হচ্ছে...",
    otpTitle: "৬-ডিজিটের ভেরিফিকেশন কোড দিন",
    otpSentTo: "কোডটি পাঠানো হয়েছে:",
    devOtpLabel: "ডেভেলপমেন্ট মোড OTP (SMTP সেট করা নেই):",
    useCode: "কোড বসাও",
    otpLabel: "ভেরিফিকেশন কোড",
    verifyBtn: "ভেরিফাই করে হিস্ট্রি দেখুন",
    verifying: "যাচাই হচ্ছে...",
    changeUser: "অন্য ইউজারনেম দিন",
    privacyBadge: "রিড-অনলি • পার্সোনাল ইনফো হাইড",
    expiresIn: "সময় বাকি",
    endSession: "সেশন শেষ করুন",
    rangeLabels: {
      "3m": "গত ৩ মাস",
      "6m": "গত ৬ মাস",
      "1y": "গত ১ বছর",
      all: "সব সময়",
    } as Record<DateRangeKey, string>,
    allDoctors: "সব ডাক্তার",
    summaryTitle: "ওয়ান-ক্লিক ক্লিনিক্যাল সামারি",
    generateSummary: "এআই সামারি তৈরি করুন",
    generating: "তৈরি হচ্ছে...",
    copySummary: "কপি",
    copied: "কপি হয়েছে!",
    tabTrends: "ট্রেন্ড ও ল্যাব রিপোর্ট",
    tabTimeline: "মেডিকেল টাইমলাইন",
    tabPending: "পেন্ডিং টেস্ট",
    recordsCount: "রেকর্ড",
    abnormalCount: "অস্বাভাবিক",
    pendingCount: "পেন্ডিং টেস্ট",
    noRecords: "নির্বাচিত সময়কাল বা ডাক্তারের জন্য কোনো রেকর্ড পাওয়া যায়নি।",
    noPending: "কোনো পেন্ডিং টেস্ট নেই।",
    showDetails: "বিস্তারিত",
    hideDetails: "সংক্ষিপ্ত",
    sessionExpired: "৩০ মিনিটের সেশন শেষ হয়ে গেছে। আবার দেখতে নতুন OTP নিন।",
  },
};

export default function DoctorPortalPage() {
  const { lang } = useApp();
  const c = copy[lang];

  const [step, setStep] = useState<"username" | "otp" | "portal">("username");
  const [username, setUsername] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [session, setSession] = useState<StoredSession | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  const [range, setRange] = useState<DateRangeKey>("all");
  const [doctorFilter, setDoctorFilter] = useState("ALL");
  const [history, setHistory] = useState<DoctorHistoryResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [activeTab, setActiveTab] = useState<"trends" | "timeline" | "pending">("trends");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [previewRec, setPreviewRec] = useState<MedicalRecord | null>(null);

  const [summaryLang, setSummaryLang] = useState<"en" | "bn">(lang);
  const [summary, setSummary] = useState<DoctorPortalSummaryResponse | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [copied, setCopied] = useState(false);

  const clearSession = useCallback((message?: string) => {
    sessionStorage.removeItem(STORAGE_KEY);
    setSession(null);
    setHistory(null);
    setSummary(null);
    setOtp("");
    setDevOtp(null);
    setStep("username");
    if (message) setError(message);
  }, []);

  // Restore active session on reload
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredSession;
      const diff = Math.floor((new Date(parsed.expiresAt).getTime() - Date.now()) / 1000);
      if (diff > 0) {
        setSession(parsed);
        setRemainingSec(diff);
        setStep("portal");
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // Live 30-min countdown timer
  useEffect(() => {
    if (!session) return;
    const tick = () => {
      const diff = Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000);
      if (diff <= 0) {
        clearSession(c.sessionExpired);
      } else {
        setRemainingSec(diff);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session, clearSession, c.sessionExpired]);

  // Load patient history when session or filters change
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setLoadingHistory(true);
    setError(null);

    fetchDoctorHistory(session.token, range, doctorFilter)
      .then((data) => {
        if (!cancelled) setHistory(data);
      })
      .catch((err: Error & { status?: number }) => {
        if (cancelled) return;
        if (err.status === 401) {
          clearSession(c.sessionExpired);
        } else {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session, range, doctorFilter, clearSession, c.sessionExpired]);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const clean = username.trim().toLowerCase().replace(/^@+/, "");
      const res = await requestDoctorOtp(clean);
      setUsername(clean);
      setMaskedEmail(res.masked_email);
      setDevOtp(res.dev_otp || null);
      setStep("otp");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await verifyDoctorOtp(username, otp);
      const next: StoredSession = {
        token: res.session_token,
        username: res.username,
        expiresAt: res.expires_at,
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSession(next);
      setStep("portal");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEndSession = async () => {
    if (session) {
      try {
        await revokeDoctorSession(session.token);
      } catch {
        // ignore network error on logout
      }
    }
    clearSession();
  };

  const handleGenerateSummary = async () => {
    if (!session) return;
    setLoadingSummary(true);
    setError(null);
    try {
      const res = await generateDoctorPortalSummary(
        session.token,
        range,
        doctorFilter,
        summaryLang
      );
      setSummary(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate summary.");
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleCopySummary = async () => {
    if (!summary) return;
    await navigator.clipboard.writeText(
      `${(summary as { summary?: string; report?: { executive_summary?: string } }).summary || (summary as { report?: { executive_summary?: string } }).report?.executive_summary || ""}\n\n${summary.disclaimer[summaryLang]}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // STEP 1 & 2: Username & OTP Verification
  if (step !== "portal") {
    return (
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
            {step === "username" ? (
              <Stethoscope className="h-6 w-6" />
            ) : (
              <KeyRound className="h-6 w-6" />
            )}
          </div>

          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {step === "username" ? c.title : c.otpTitle}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {step === "username" ? (
              c.subtitle
            ) : (
              <>
                {c.otpSentTo}{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {maskedEmail}
                </span>
              </>
            )}
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === "username" ? (
            <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {c.usernameLabel}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-sm font-semibold text-slate-400">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/^@+/, ""))}
                    placeholder={c.usernamePlaceholder}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-8 pr-3.5 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {c.sending}
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4" />
                    {c.sendOtp}
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                {c.privacyBadge}
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              {devOtp && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <div>
                    <p className="opacity-80">{c.devOtpLabel}</p>
                    <p className="mt-0.5 font-mono text-base font-bold tracking-widest">{devOtp}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtp(devOtp)}
                    className="rounded-lg bg-amber-600 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    {c.useCode}
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {c.otpLabel}
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.4em] outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || otp.length !== 6}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {c.verifying}
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    {c.verifyBtn}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep("username");
                  setOtp("");
                  setDevOtp(null);
                  setError(null);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {c.changeUser}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // STEP 3: Active 30-Minute Read-Only Doctor Portal
  const abnormalTotal = (history?.observations || []).filter(
    (o) => o.is_abnormal === true
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Session Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">
              @{session?.username}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {c.privacyBadge}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-500">
            <span>
              {c.recordsCount}: <strong>{history?.records_count ?? 0}</strong>
            </span>
            <span>•</span>
            <span>
              {c.abnormalCount}:{" "}
              <strong className="text-red-600 dark:text-red-400">{abnormalTotal}</strong>
            </span>
            <span>•</span>
            <span>
              {c.pendingCount}:{" "}
              <strong className="text-amber-600 dark:text-amber-400">
                {history?.pending_tests?.length ?? 0}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 font-mono text-xs font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="h-3.5 w-3.5" />
            {c.expiresIn}: {formatTimer(remainingSec)}
          </span>
          <button
            type="button"
            onClick={handleEndSession}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            {c.endSession}
          </button>
        </div>
      </div>

      {/* Date Range & Doctor Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {(["3m", "6m", "1y", "all"] as DateRangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRange(key);
                setSummary(null);
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                range === key
                  ? "bg-teal-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {c.rangeLabels[key]}
            </button>
          ))}
        </div>

        <select
          value={doctorFilter}
          onChange={(e) => {
            setDoctorFilter(e.target.value);
            setSummary(null);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="ALL">{c.allDoctors}</option>
          {(history?.doctors || []).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* One-Click AI Summary Card */}
      <div className="rounded-2xl border border-teal-500/30 bg-white p-5 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            {c.summaryTitle} ({c.rangeLabels[range]})
          </h2>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSummaryLang("en")}
                className={`rounded-lg px-2.5 py-1 ${
                  summaryLang === "en"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                    : "text-slate-500"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setSummaryLang("bn")}
                className={`rounded-lg px-2.5 py-1 ${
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
              disabled={loadingSummary}
              onClick={handleGenerateSummary}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loadingSummary ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {c.generating}
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  {c.generateSummary}
                </>
              )}
            </button>
          </div>
        </div>

        {summary && summary.report && (
          <ClinicalReportView
            data={summary}
            observations={history?.observations || []}
            periodLabel={c.rangeLabels[range]}
            lang={summaryLang}
          />
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { key: "trends" as const, label: c.tabTrends, icon: Activity, count: history?.observations.length },
          { key: "timeline" as const, label: c.tabTimeline, icon: FileText, count: history?.records.length },
          { key: "pending" as const, label: c.tabPending, icon: Clock, count: history?.pending_tests.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-teal-600 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {loadingHistory ? (
        <div className="flex items-center justify-center py-14 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
        </div>
      ) : activeTab === "trends" ? (
        <TrendChart observations={history?.observations || []} lang={lang} />
      ) : activeTab === "timeline" ? (
        (history?.records || []).length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            {c.noRecords}
          </div>
        ) : (
          <div className="space-y-4">
            {(() => {
              const isRx = (t?: string | null) => {
                const lower = (t || "").toLowerCase();
                return lower.includes("prescription") || lower.includes("rx") || lower.includes("প্রেসক্রিপশন");
              };
              const grouped = new Map<string, MedicalRecord[]>();
              history!.records.forEach((r) => {
                const key = (r.visit_date || r.created_at || "Unknown Date").slice(0, 10);
                const list = grouped.get(key) || [];
                list.push(r);
                grouped.set(key, list);
              });
              grouped.forEach((list) => {
                list.sort((a, b) => {
                  const diff = (isRx(a.document_type) ? 0 : 1) - (isRx(b.document_type) ? 0 : 1);
                  return diff !== 0 ? diff : (a.created_at || "").localeCompare(b.created_at || "");
                });
              });
              const entries = Array.from(grouped.entries()).sort((a, b) => b[0].localeCompare(a[0]));
              return entries.map(([dateKey, dayRecords]) => {
                const attachedCount = dayRecords.filter((r) => Boolean(r.file_url)).length;
                return (
                  <section key={dateKey} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <Calendar className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                        <span>{dateKey}</span>
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {dayRecords.length} {lang === "bn" ? "টি রেকর্ড" : dayRecords.length === 1 ? "record" : "records"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewRec(dayRecords[0])}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          attachedCount > 0
                            ? "bg-teal-600 text-white hover:bg-teal-700"
                            : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                        }`}
                      >
                        <Columns2 className="h-3.5 w-3.5" />
                        {lang === "bn"
                          ? `এই দিনের সব আসল কপি (${attachedCount}/${dayRecords.length})`
                          : `View Day Originals (${attachedCount}/${dayRecords.length})`}
                      </button>
                    </div>
                    <div className="space-y-3">
                      {dayRecords.map((rec) => {
              const isOpen = expandedId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                          {rec.document_type}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Calendar className="h-3.5 w-3.5" />
                          {rec.visit_date || rec.created_at.slice(0, 10)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        {(rec.doctor_name || rec.referring_doctor) && (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                            <Stethoscope className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                            {rec.doctor_name || rec.referring_doctor}
                          </span>
                        )}
                        {rec.hospital_or_clinic && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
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
                          onClick={() => setPreviewRec(rec)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {lang === "bn" ? "ফুল স্ক্রিন / দিনের সব কপি" : "Full Screen / Day Originals"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPreviewRec(rec)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          {lang === "bn" ? "আসল ফাইল নেই" : "No file attached"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : rec.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        {isOpen ? c.hideDetails : c.showDetails}
                        {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  {rec.diagnosis_or_symptoms?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {rec.diagnosis_or_symptoms.map((d, i) => (
                        <span
                          key={i}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium dark:bg-slate-800"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {lang === "bn" ? rec.summary_bn : rec.summary_en}
                  </p>

                  {isOpen && rec.medications?.length > 0 && (
                    <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <p className="mb-2 flex items-center gap-1 text-xs font-bold uppercase text-slate-500">
                        <Pill className="h-3.5 w-3.5 text-teal-500" />
                        Medications
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {rec.medications.map((m, i) => (
                          <div key={i} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                            <p className="font-semibold">
                              {m.name} {m.dosage ? `(${m.dosage})` : ""}
                            </p>
                            <p className="text-slate-500">
                              {[m.frequency, m.duration, m.instructions].filter(Boolean).join(" • ") || "—"}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
                      })}
                    </div>
                  </section>
                );
              });
            })()}
          </div>
        )
      ) : (history?.pending_tests || []).length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {c.noPending}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {history!.pending_tests.map((test) => (
            <div key={test.id} className="flex items-center justify-between gap-3 py-4">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{test.test_name}</p>
                <p className="text-xs text-slate-500">
                  {test.advised_date || test.created_at.slice(0, 10)}
                </p>
              </div>
              <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                Pending
              </span>
            </div>
          ))}
        </div>
      )}

      {previewRec && (() => {
        const targetDate = (previewRec.visit_date || previewRec.created_at || "").slice(0, 10);
        const isRxDoc = (t?: string | null) => {
          const lower = (t || "").toLowerCase();
          return lower.includes("prescription") || lower.includes("rx") || lower.includes("প্রেসক্রিপশন");
        };
        const sameDayRecords = (history?.records || [])
          .filter((r) => (r.visit_date || r.created_at || "").slice(0, 10) === targetDate)
          .sort((a, b) => {
            const diff = (isRxDoc(a.document_type) ? 0 : 1) - (isRxDoc(b.document_type) ? 0 : 1);
            return diff !== 0 ? diff : (a.created_at || "").localeCompare(b.created_at || "");
          });
        const docs = (sameDayRecords.length > 0 ? sameDayRecords : [previewRec]).map((r) => ({
          id: r.id,
          url: r.file_url,
          mimeType: r.file_mime_type,
          docType: r.document_type,
          title: `${r.document_type} — ${(r.visit_date || r.created_at || "").slice(0, 10)}`,
          subtitle: [r.doctor_name || r.referring_doctor, r.hospital_or_clinic]
            .filter(Boolean)
            .join(" • "),
        }));
        const startIdx = Math.max(0, docs.findIndex((d) => d.id === previewRec.id));
        return (
          <DocumentModal
            documents={docs}
            initialIndex={startIdx}
            dateLabel={targetDate}
            lang={lang}
            onClose={() => setPreviewRec(null)}
          />
        );
      })()}
    </div>
  );
}
