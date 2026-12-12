"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { Lang, translations } from "@/lib/translations";

export interface UserProfile {
  id: string;
  username: string;
  full_name: string | null;
  email: string | null;
  preferred_language: string;
}

interface AppContextType {
  lang: Lang;
  toggleLang: () => void;
  t: (typeof translations)[Lang];
  theme: "light" | "dark";
  toggleTheme: () => void;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrCreateProfile = async (currentUser: User) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (data) {
      setProfile(data as UserProfile);
      return;
    }

    // Auto-create profile from signup metadata after email confirmation
    const meta = currentUser.user_metadata || {};
    const fallbackUsername =
      meta.username ||
      `user_${currentUser.id.replace(/-/g, "").slice(0, 8)}`;

    const { data: inserted } = await supabase
      .from("profiles")
      .upsert(
        {
          id: currentUser.id,
          username: fallbackUsername.toLowerCase(),
          full_name: meta.full_name || null,
          email: currentUser.email || null,
          preferred_language: lang,
        },
        { onConflict: "id" }
      )
      .select()
      .maybeSingle();

    if (inserted) {
      setProfile(inserted as UserProfile);
    }
  };

  useEffect(() => {
    // Load saved theme & language
    const savedTheme = localStorage.getItem("medihist_theme") as "light" | "dark" | null;
    const initialTheme = savedTheme || "dark";
    setTheme(initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");

    const savedLang = localStorage.getItem("medihist_lang") as Lang | null;
    if (savedLang === "en" || savedLang === "bn") {
      setLang(savedLang);
    }

    // Load initial Supabase session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        await loadOrCreateProfile(session.user);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        await loadOrCreateProfile(session.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("medihist_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const toggleLang = () => {
    const next: Lang = lang === "en" ? "bn" : "en";
    setLang(next);
    localStorage.setItem("medihist_lang", next);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (user) {
      await loadOrCreateProfile(user);
    }
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        toggleLang,
        t: translations[lang],
        theme,
        toggleTheme,
        user,
        profile,
        loading,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
