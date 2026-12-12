"use client";

import Link from "next/link";
import { ArrowRight, MessageSquare, Stethoscope, Upload } from "lucide-react";
import { useApp } from "@/context/AppContext";

export default function HomePage() {
  const { t, user } = useApp();

  const features = [
    { icon: Upload, title: t.feat1Title, desc: t.feat1Desc },
    { icon: MessageSquare, title: t.feat2Title, desc: t.feat2Desc },
    { icon: Stethoscope, title: t.feat3Title, desc: t.feat3Desc },
  ];

  return (
    <section className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:py-24">
      <span className="mb-4 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
        {t.tagline}
      </span>

      <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
        {t.heroTitle}
      </h1>

      <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
        {t.heroSubtitle}
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href={user ? "/dashboard" : "/auth"}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
        >
          {user ? t.goToDashboard : t.getStarted}
          <ArrowRight className="h-4 w-4" />
        </Link>

        <Link
          href="/doctor"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Stethoscope className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          {t.doctorAccessBtn}
        </Link>
      </div>

      <div className="mt-16 grid w-full gap-6 text-left sm:grid-cols-3">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {f.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
