import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Navbar } from "@/components/Navbar";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";

export const metadata: Metadata = {
  title: "MediHist-ai | Smart Personal Health Record Assistant",
  description:
    "AI-powered bilingual personal health record management with OCR scanning, RAG health chat, and OTP-verified doctor portal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100"
      >
        <AppProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <DisclaimerBanner />
        </AppProvider>
      </body>
    </html>
  );
}
