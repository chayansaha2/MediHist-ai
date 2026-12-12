"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Clock, FileText, MessageSquare, Upload, UserCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";

export default function DashboardPage() {
  const { t, user, profile, loading } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/auth");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
        {t.processing}
      </div>
    );
  }

  const cards = [
    { icon: Upload, title: t.cardUpload, desc: t.cardUploadDesc },
    { icon: FileText, title: t.cardTimeline, desc: t.cardTimelineDesc },
    { icon: Clock, title: t.cardPending, desc: t.cardPendingDesc },
    { icon: MessageSquare, title: t.cardChat, desc: t.cardChatDesc },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t.welcomeBack}, {profile?.full_name || user.email}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.phase5bNote}</p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-teal-500/30 bg-teal-500/10 px-4 py-2 text-sm dark:border-teal-500/40">
          <UserCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span className="text-xs text-slate-600 dark:text-slate-300">{t.yourUsername}:</span>
          <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
            @{profile?.username || "..."}
          </span>
        </div>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70"
            >
              <div>
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{c.title}</h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{c.desc}</p>
              </div>
              <span className="mt-4 inline-block self-start rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {t.comingSoon}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
