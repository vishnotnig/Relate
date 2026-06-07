"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import MemorySidebar from "@/app/components/memory-sidebar";
import type { ExtractionResult } from "@/lib/gemini";
import { getNamespaceColor } from "@/lib/namespace-colors";

type Message =
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      extraction?: ExtractionResult;
    };

function RememberedBubble({ extraction }: { extraction: ExtractionResult }) {
  const byNamespace = extraction.entities.reduce(
    (acc, entity) => {
      const ns = entity.namespace.trim() || "Other";
      if (!acc[ns]) acc[ns] = [];
      acc[ns].push(entity);
      return acc;
    },
    {} as Record<string, typeof extraction.entities>
  );

  const namespaces = Object.keys(byNamespace).sort();

  return (
    <div className="space-y-3">
      {extraction.summary && (
        <p className="text-sm text-zinc-300">{extraction.summary}</p>
      )}

      {namespaces.length > 0 ? (
        <div className="space-y-3">
          {namespaces.map((ns) => {
            const color = getNamespaceColor(ns);
            return (
              <div key={ns} className="space-y-2">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${color.badge}`}
                >
                  {ns}
                </span>
                <div className="flex flex-wrap gap-2">
                  {byNamespace[ns].map((entity, i) => (
                    <div
                      key={`${ns}-${i}-${entity.title}`}
                      className={`max-w-full rounded-lg border px-3 py-2 ${color.border} ${color.bg}`}
                    >
                      <p className={`text-sm font-medium ${color.text}`}>
                        {entity.title}
                      </p>
                      {entity.description && (
                        <p className="mt-0.5 text-xs text-zinc-400">
                          — {entity.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-zinc-500">Saved — no entities extracted.</p>
      )}

      <p className="text-xs text-zinc-600">
        Sentiment: {extraction.sentiment}
      </p>
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const SR =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    setSpeechSupported(!!SR);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      setInput("");
      setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
      setLoading(true);

      try {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error ?? "Failed to save memory");
        }

        const extraction: ExtractionResult = {
          entities: data.entities ?? [],
          summary: data.summary ?? "",
          sentiment: data.sentiment ?? "neutral",
        };

        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: extraction.summary || "Remembered.",
            extraction,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              err instanceof Error
                ? err.message
                : "Something went wrong. Check your API keys and MongoDB connection.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading]
  );

  const toggleListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript)
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [listening]);

  return (
    <div className="h-screen w-screen flex bg-[#0a0a0a] text-zinc-100 overflow-hidden">
      {/* Sidebar */}
      <MemorySidebar />

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-14 border-b border-white/[0.06] flex items-center px-6 shrink-0">
          <h2 className="text-sm font-medium text-white/80">New Conversation</h2>
        </header>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-6 sm:px-6"
        >
          {messages.length === 0 && (
            <div className="mx-auto max-w-lg pt-24 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 mb-6">
                <div className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                <span className="text-[10px] font-['JetBrains_Mono',monospace] uppercase tracking-widest text-violet-400">
                  Ready
                </span>
              </div>
              <p className="text-zinc-500 text-sm leading-relaxed">
                Say or type anything — Relate auto-creates namespaces (Person,
                Task, Trade, Book…) and stores every entity.
              </p>
            </div>
          )}

          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white"
                      : "bg-white/[0.04] backdrop-blur-md border border-white/[0.06] text-zinc-200"
                  }`}
                >
                  {msg.role === "assistant" && msg.extraction && (
                    <p className="mb-3 text-xs font-medium uppercase tracking-wide text-violet-400">
                      Remembered
                    </p>
                  )}
                  {msg.role === "assistant" && msg.extraction ? (
                    <RememberedBubble extraction={msg.extraction} />
                  ) : (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )}
                </div>
              </motion.div>
            ))}

            {loading && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="flex justify-start"
              >
                <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.06] px-4 py-3 text-sm text-zinc-500">
                  <span className="flex items-center gap-2">
                    <span className="flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400/60 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400/60 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400/60 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </span>
                    Extracting memories…
                  </span>
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Input area */}
        <footer className="border-t border-white/[0.06] bg-[#0a0a0a] px-4 py-4 sm:px-6 shrink-0">
          <form
            className="mx-auto flex max-w-2xl items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
          >
            {speechSupported && (
              <button
                type="button"
                onClick={toggleListening}
                aria-label={listening ? "Stop listening" : "Start voice input"}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-colors relative ${
                  listening
                    ? "border-red-500/50 bg-red-500/20 text-red-400"
                    : "border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                }`}
              >
                {listening && (
                  <motion.span
                    className="absolute inset-0 rounded-2xl border-2 border-red-500"
                    animate={reduce ? {} : { scale: [1, 1.2, 1], opacity: [1, 0, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                )}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="h-5 w-5 relative z-10"
                >
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                </svg>
              </button>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Think out loud…"
              disabled={loading}
              className="min-h-11 flex-1 rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/50 disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-11 shrink-0 rounded-2xl bg-violet-600 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send
            </button>
          </form>
        </footer>
      </div>
    </div>
  );
}
