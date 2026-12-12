"use client";

import { FormEvent, useState } from "react";
import { Bot, FileText, Loader2, Send, ShieldAlert, User } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { dashboardText } from "@/lib/dashboardTranslations";
import { sendChatQuery } from "@/lib/api";
import { ChatSource, Disclaimer } from "@/lib/types";

interface Message {
  role: "user" | "assistant";
  text: string;
  sources?: ChatSource[];
  disclaimer?: Disclaimer;
}

export function ChatTab({ userId }: { userId: string }) {
  const { lang } = useApp();
  const dt = dashboardText[lang];

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setSending(true);

    try {
      const res = await sendChatQuery(trimmed, userId, "auto");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.answer,
          sources: res.sources,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: err instanceof Error ? `Error: ${err.message}` : "Failed to get response.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    askQuestion(input);
  };

  return (
    <div className="flex h-[68vh] flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">{dt.chatTitle}</h2>
        <p className="text-xs text-slate-500">{dt.chatSubtitle}</p>
      </div>

      {/* Messages area */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <Bot className="h-10 w-10 text-teal-500" />
            <div className="flex max-w-lg flex-wrap justify-center gap-2">
              {dt.quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askQuestion(prompt)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-teal-300"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
                <Bot className="h-4 w-4" />
              </span>
            )}

            <div
              className={`max-w-[82%] space-y-2 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-teal-600 text-white"
                  : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>

              {msg.sources && msg.sources.length > 0 && (
                <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
                  <p className="mb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {dt.sourcesLabel}:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.sources.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <FileText className="h-3 w-3 text-teal-500" />
                        {s.document_type}
                        {s.visit_date ? ` (${s.visit_date})` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {msg.disclaimer && (
                <p className="flex items-start gap-1.5 border-t border-slate-200 pt-2 text-[11px] text-amber-700 dark:border-slate-700 dark:text-amber-300">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{msg.disclaimer[lang]}</span>
                </p>
              )}
            </div>

            {msg.role === "user" && (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                <User className="h-4 w-4" />
              </span>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-500" />
            {dt.thinking}
          </div>
        )}
      </div>

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={dt.chatPlaceholder}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{dt.send}</span>
        </button>
      </form>
    </div>
  );
}
