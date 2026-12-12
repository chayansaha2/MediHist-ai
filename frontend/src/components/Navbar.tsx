"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Languages, LogIn, LogOut, Moon, Stethoscope, Sun } from "lucide-react";
import { useApp } from "@/context/AppContext";

export function Navbar() {
  const { lang, toggleLang, t, theme, toggleTheme, user, signOut } = useApp();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Activity className="h-5 w-5" />
          </span>
          <span className="text-lg tracking-tight">{t.brand}</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {user && (
            <Link
              href="/dashboard"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t.navDashboard}
            </Link>
          )}

          <Link
            href="/doctor"
            className="hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:flex dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Stethoscope className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            {t.navDoctor}
          </Link>

          <button
            onClick={toggleLang}
            type="button"
            className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            title="Switch Language"
          >
            <Languages className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            {lang === "en" ? "বাংলা" : "EN"}
          </button>

          <button
            onClick={toggleTheme}
            type="button"
            className="rounded-lg border border-slate-300 p-1.5 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            title="Toggle Theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <button
              onClick={handleLogout}
              type="button"
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t.navLogout}</span>
            </button>
          ) : (
            <Link
              href="/auth"
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700"
            >
              <LogIn className="h-4 w-4" />
              <span>{t.navLogin}</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
