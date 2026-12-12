"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Copy,
  FileText,
  MessageSquare,
  Sparkles,
  Upload,
  UserCheck,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { fetchMedicalRecords, fetchPendingTests } from "@/lib/api";
import { MedicalRecord, PendingTest } from "@/lib/types";
import { UploadTab } from "@/components/dashboard/UploadTab";
import { TimelineTab } from "@/components/dashboard/TimelineTab";
import { PendingTestsTab } from "@/components/dashboard/PendingTestsTab";
import { ChatTab } from "@/components/dashboard/ChatTab";
import { SummaryTab } from "@/components/dashboard/SummaryTab";

type TabKey = "upload" | "timeline" | "pending" | "chat" | "summary";

export default function DashboardPage() {
  const { lang, t, user, profile, loading } = useApp();
  const dt = dashboardText[lang];
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabKey>("upload");
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [pendingTests, setPendingTests] = useState<PendingTest[]>([]);
  const [fetching, setFetching] = useState(false);
  const [copiedUsername, setCopiedUsername] = useState(false);

  const loadData = useCallback(async (uid: string) => {
    setFetching(true);
    try {
      const [recRes, pendRes] = await Promise.all([
        fetchMedicalRecords(uid),
        fetchPendingTests(uid),
      ]);
      setRecords(recRes.records || []);
      setPendingTests(pendRes.pending_tests || []);
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/auth");
    } else if (user) {
      loadData(user.id);
    }
  }, [loading, user, router, loadData]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
        {t.processing}
      </div>
    );
  }

  const copyUsername = async () => {
    if (!profile?.username) return;
    await navigator.clipboard.writeText(profile.username);
    setCopiedUsername(true);
    setTimeout(() => setCopiedUsername(false), 1800);
  };

  const tabs: { key: TabKey; label: string; icon: typeof Upload; badge?: number }[] = [
    { key: "upload", label: dt.tabUpload, icon: Upload },
    { key: "timeline", label: dt.tabTimeline, icon: FileText, badge: records.length },
    { key: "pending", label: dt.tabPending, icon: Clock, badge: pendingTests.length },
    { key: "chat", label: dt.tabChat, icon: MessageSquare },
    { key: "summary", label: dt.tabSummary, icon: Sparkles },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
            {dt.welcome}, {profile?.full_name || user.email}
          </h1>
          <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-500">
            <span>
              {dt.totalRecords}: <strong className="text-slate-900 dark:text-white">{records.length}</strong>
            </span>
            <span>•</span>
            <span>
              {dt.pendingCount}:{" "}
              <strong className="text-amber-600 dark:text-amber-400">{pendingTests.length}</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={copyUsername}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-teal-500/30 bg-teal-500/10 px-3.5 py-2 text-xs hover:bg-teal-500/15"
        >
          <UserCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span className="text-slate-600 dark:text-slate-300">{dt.shareUsername}:</span>
          <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
            @{profile?.username || "..."}
          </span>
          {copiedUsername ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          )}
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-teal-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === "upload" && (
        <UploadTab userId={user.id} onUploadComplete={() => loadData(user.id)} />
      )}
      {activeTab === "timeline" && (
        <TimelineTab
          records={records}
          loading={fetching}
          onRefresh={() => loadData(user.id)}
        />
      )}
      {activeTab === "pending" && (
        <PendingTestsTab
          tests={pendingTests}
          onGoToUpload={() => setActiveTab("upload")}
        />
      )}
      {activeTab === "chat" && <ChatTab userId={user.id} />}
      {activeTab === "summary" && <SummaryTab userId={user.id} />}
    </div>
  );
}
