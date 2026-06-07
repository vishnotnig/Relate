"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useMotionValue, useSpring, useTransform } from "framer-motion";
import type { MemoryEntity, MemoryRecord, ProactiveInsight } from "@/lib/gemini";
import { getNamespaceColor } from "@/lib/namespace-colors";

const INSIGHTS_CACHE_KEY = "relate-proactive-insights";
const INSIGHTS_CACHE_TTL_MS = 10 * 60 * 1000;

type InsightsCache = {
  insights: ProactiveInsight[];
  timestamp: number;
  memoryCount: number;
};

function readInsightsCache(): InsightsCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(INSIGHTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InsightsCache;
    if (!Array.isArray(parsed.insights) || typeof parsed.timestamp !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeInsightsCache(insights: ProactiveInsight[], memoryCount: number) {
  if (typeof window === "undefined") return;
  const payload: InsightsCache = {
    insights,
    timestamp: Date.now(),
    memoryCount,
  };
  localStorage.setItem(INSIGHTS_CACHE_KEY, JSON.stringify(payload));
}

function isCacheFresh(cache: InsightsCache): boolean {
  return Date.now() - cache.timestamp < INSIGHTS_CACHE_TTL_MS;
}

const INSIGHT_ICONS: Record<ProactiveInsight["type"], string> = {
  warning: "⚠️",
  reminder: "🔔",
  suggestion: "💡",
  pattern: "🔄",
  connection: "🔗",
};

function urgencyBorder(urgency: ProactiveInsight["urgency"]) {
  switch (urgency) {
    case "high":
      return "border-l-red-500";
    case "medium":
      return "border-l-yellow-500";
    default:
      return "border-l-blue-500";
  }
}

function urgencyGlow(urgency: ProactiveInsight["urgency"]) {
  switch (urgency) {
    case "high":
      return "shadow-[inset_3px_0_12px_rgba(239,68,68,0.3)]";
    case "medium":
      return "shadow-[inset_3px_0_12px_rgba(234,179,8,0.3)]";
    default:
      return "shadow-[inset_3px_0_12px_rgba(59,130,246,0.3)]";
  }
}

function urgencyBadge(urgency: ProactiveInsight["urgency"]) {
  switch (urgency) {
    case "high":
      return "bg-red-500/20 text-red-300 border-red-500/30";
    case "medium":
      return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30";
    default:
      return "bg-blue-500/20 text-blue-300 border-blue-500/30";
  }
}

type NamespaceColumn = {
  namespace: string;
  count: number;
  entities: (MemoryEntity & { memoryId?: string })[];
};

function metadataTags(metadata: Record<string, unknown>): { key: string; value: string }[] {
  return Object.entries(metadata)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([key, value]) => ({
      key,
      value:
        typeof value === "object" ? JSON.stringify(value) : String(value),
    }));
}

function buildNamespaceColumns(memories: MemoryRecord[]): NamespaceColumn[] {
  const map = new Map<string, NamespaceColumn>();

  for (const memory of memories) {
    memory.entities.forEach((entity) => {
      const ns = entity.namespace.trim();
      if (!ns) return;

      if (!map.has(ns)) {
        map.set(ns, { namespace: ns, count: 0, entities: [] });
      }

      const col = map.get(ns)!;
      col.count += 1;
      col.entities.push({ ...entity, memoryId: memory._id });
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.namespace.localeCompare(b.namespace)
  );
}

export default function DashboardPage() {
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryAnswer, setQueryAnswer] = useState<string | null>(null);
  const [insights, setInsights] = useState<ProactiveInsight[]>([]);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const speakIndexRef = useRef(0);
  const speakingRef = useRef(false);
  const memoryCountRef = useRef<number | null>(null);
  const insightsInitializedRef = useRef(false);
  const reduce = useReducedMotion();

  const fetchInsights = useCallback(async (options?: { force?: boolean }) => {
    const force = options?.force ?? false;

    if (!force) {
      const cached = readInsightsCache();
      if (cached && isCacheFresh(cached)) {
        setInsights(cached.insights);
        setInsightsLoading(false);
        return;
      }
    }

    setInsightsLoading(true);
    try {
      const res = await fetch("/api/proactive");
      const data = await res.json();
      if (!res.ok) {
        setInsights([]);
        return;
      }
      const next = (data.insights ?? []) as ProactiveInsight[];
      setInsights(next);
      writeInsightsCache(next, memoryCountRef.current ?? 0);
    } catch {
      setInsights([]);
    } finally {
      setInsightsLoading(false);
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speakingRef.current = false;
    if (typeof window !== "undefined") {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakInsights = useCallback(
    (items: ProactiveInsight[]) => {
      if (typeof window === "undefined" || !window.speechSynthesis) return;

      stopSpeaking();
      if (items.length === 0) return;

      speakingRef.current = true;
      setSpeaking(true);
      speakIndexRef.current = 0;

      const speakNext = () => {
        if (!speakingRef.current || speakIndexRef.current >= items.length) {
          stopSpeaking();
          return;
        }

        const insight = items[speakIndexRef.current];
        const utterance = new SpeechSynthesisUtterance(
          `${insight.title}. ${insight.message}`
        );
        utterance.rate = 0.9;
        utterance.pitch = 1.0;
        utterance.onend = () => {
          speakIndexRef.current += 1;
          speakNext();
        };
        utterance.onerror = () => stopSpeaking();

        window.speechSynthesis.speak(utterance);
      };

      speakNext();
    },
    [stopSpeaking]
  );

  useEffect(() => {
    return () => stopSpeaking();
  }, [stopSpeaking]);

  const fetchMemories = useCallback(
    async (options?: { checkInsights?: boolean }) => {
      const checkInsights = options?.checkInsights ?? true;

      try {
        const res = await fetch("/api/memories");
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error ?? "Failed to load memories");
        }

        const nextMemories = (data.memories ?? []) as MemoryRecord[];
        const newCount = nextMemories.length;

        if (
          checkInsights &&
          memoryCountRef.current !== null &&
          newCount !== memoryCountRef.current
        ) {
          memoryCountRef.current = newCount;
          void fetchInsights({ force: true });
        } else {
          memoryCountRef.current = newCount;
        }

        setMemories(nextMemories);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load memories"
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchInsights]
  );

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      if (insightsInitializedRef.current) {
        await fetchMemories({ checkInsights: false });
        return;
      }

      await fetchMemories({ checkInsights: false });
      if (cancelled) return;

      const cached = readInsightsCache();
      const countMatches =
        cached && cached.memoryCount === memoryCountRef.current;

      if (cached && isCacheFresh(cached) && countMatches) {
        setInsights(cached.insights);
        setInsightsLoading(false);
      } else {
        await fetchInsights({
          force: !!(cached && !countMatches),
        });
      }

      insightsInitializedRef.current = true;
    };

    void init();

    const interval = setInterval(() => {
      void fetchMemories();
    }, 30_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [fetchMemories, fetchInsights]);

  const columns = useMemo(() => buildNamespaceColumns(memories), [memories]);

  const stats = useMemo(() => {
    const totalEntities = memories.reduce(
      (sum, m) => sum + (m.entities?.length ?? 0),
      0
    );
    const namespaceSet = new Set<string>();
    for (const m of memories) {
      for (const e of m.entities ?? []) {
        if (e.namespace.trim()) namespaceSet.add(e.namespace.trim());
      }
    }
    return {
      memories: memories.length,
      entities: totalEntities,
      namespaces: namespaceSet.size,
    };
  }, [memories]);

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || queryLoading) return;

    setQueryLoading(true);
    setQueryAnswer(null);

    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Query failed");
      }

      setQueryAnswer(data.answer);
    } catch (err) {
      setQueryAnswer(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setQueryLoading(false);
    }
  };

  const isEmpty = !loading && !error && memories.length === 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100" style={{
      backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)",
      backgroundSize: "32px 32px"
    }}>
      <header className="border-b border-white/8 px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/"
              className="mb-2 inline-flex items-center gap-1 text-sm text-zinc-500 transition-colors hover:text-violet-400"
            >
              ← Back to Chat
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Memory Dashboard
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Dynamic namespaces — auto-discovered from your thoughts
            </p>
          </div>
          <p className="text-xs text-zinc-600">Memories refresh every 30s</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Memories" value={stats.memories} />
          <StatCard label="Entities" value={stats.entities} />
          <StatCard label="Namespaces" value={stats.namespaces} />
        </div>

        {(insightsLoading || insights.length > 0) && (
          <section className="mb-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">
                  ⚡ Agent Insights
                </h2>
                {insightsLoading && (
                  <span className="text-xs text-zinc-500 animate-pulse">
                    Thinking…
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchInsights({ force: true })}
                  disabled={insightsLoading}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-violet-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {insightsLoading ? "Refreshing…" : "Refresh Insights"}
                </button>
                {!insightsLoading && insights.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      speaking ? stopSpeaking() : speakInsights(insights)
                    }
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-violet-300"
                  >
                    {speaking ? "⏹ Stop" : "🔊 Read aloud"}
                  </button>
                )}
              </div>
            </div>

            {insightsLoading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
                  >
                    <div className="mb-3 h-4 w-1/3 rounded bg-zinc-800" />
                    <div className="mb-2 h-3 w-full rounded bg-zinc-800/80" />
                    <div className="h-3 w-4/5 rounded bg-zinc-800/80" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {insights.map((insight, i) => (
                  <motion.article
                    key={`${insight.title}-${i}`}
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06, duration: 0.2, ease: "easeOut" }}
                    className={`relative rounded-xl border border-zinc-800 border-l-4 bg-white/4 backdrop-blur-md px-4 py-4 ${urgencyBorder(insight.urgency)} ${urgencyGlow(insight.urgency)}`}
                  >
                    {insight.urgency === "high" && (
                      <motion.div
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-transparent via-white/5 to-transparent"
                        animate={reduce ? {} : {
                          backgroundPosition: ["-200% 0", "200% 0"]
                        }}
                        transition={{
                          duration: 3,
                          repeat: Infinity,
                          ease: "linear"
                        }}
                        style={{ backgroundSize: "200% 100%" }}
                      />
                    )}
                    <span
                      className={`absolute right-3 top-3 rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${urgencyBadge(insight.urgency)}`}
                    >
                      {insight.urgency}
                    </span>

                    <div className="relative flex items-start gap-2 pr-16">
                      <span className="text-lg leading-none">
                        {INSIGHT_ICONS[insight.type]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-white">
                          {insight.title}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                          {insight.message}
                        </p>
                        {insight.relatedEntities.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {insight.relatedEntities.map((entity) => (
                              <span
                                key={entity}
                                className="rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2 py-0.5 text-xs text-zinc-400"
                              >
                                {entity}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="mb-8">
          <form onSubmit={handleQuery} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='Ask anything — e.g. "who should I follow up with?"'
              disabled={queryLoading}
              className="min-h-11 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/30 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={queryLoading || !question.trim()}
              className="h-11 shrink-0 rounded-xl bg-violet-600 px-6 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {queryLoading ? "Thinking…" : "Ask"}
            </button>
          </form>

          {queryAnswer && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="mt-4 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-4"
            >
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-violet-400">
                Answer
              </p>
              <TypewriterText text={queryAnswer} />
            </motion.div>
          )}
        </section>

        {loading && (
          <p className="text-center text-sm text-zinc-500">Loading memories…</p>
        )}

        {error && !loading && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </p>
        )}

        {isEmpty && (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
            <p className="text-zinc-500">
              No memories yet. Go back to chat and think out loud.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block text-sm text-violet-400 hover:text-violet-300"
            >
              ← Back to Chat
            </Link>
          </div>
        )}

        {!loading && !error && !isEmpty && columns.length === 0 && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/30 px-6 py-12 text-center text-sm text-zinc-500">
            Memories saved, but no entities extracted yet. Try richer entries in
            chat.
          </div>
        )}

        {!loading && !error && columns.length > 0 && (
          <motion.div
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {columns.map((column, columnIndex) => {
              const color = getNamespaceColor(column.namespace);
              return (
                <motion.section
                  key={column.namespace}
                  initial={reduce ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: columnIndex * 0.06, duration: 0.2, ease: "easeOut" }}
                  className={`flex flex-col rounded-2xl border ${color.border} ${color.bg} p-4`}
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h2 className={`text-sm font-semibold ${color.text}`}>
                      {column.namespace}
                    </h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${color.badge}`}
                    >
                      {column.count}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    {column.entities.map((entity, i) => {
                      const tags = metadataTags(entity.metadata);
                      return (
                        <motion.article
                          key={`${entity.memoryId}-${i}-${entity.title}`}
                          initial={reduce ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: columnIndex * 0.06 + i * 0.03, duration: 0.2, ease: "easeOut" }}
                          whileHover={{ translateY: -2 }}
                          className="flex min-h-[120px] flex-col rounded-xl border border-white/6 bg-zinc-900/90 px-3 py-3 transition-all duration-150 hover:border-white/12 hover:shadow-lg"
                        >
                          <p className="font-semibold text-white">
                            {entity.title}
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-zinc-500">
                            {entity.description}
                          </p>
                          {tags.length > 0 && (
                            <div className="entity-tags-scroll mt-auto flex max-h-[60px] flex-wrap gap-1.5 overflow-y-auto pt-2">
                              {tags.map((tag) => (
                                <span
                                  key={`${tag.key}-${tag.value}`}
                                  className="inline-flex max-w-[120px] shrink-0 rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2 py-0.5 text-xs text-zinc-400"
                                  title={`${tag.key}: ${tag.value}`}
                                >
                                  <span className="truncate">
                                    {tag.key}: {tag.value}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </motion.article>
                      );
                    })}
                  </div>
                </motion.section>
              );
            })}
          </motion.div>
        )}
      </main>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  const reduce = useReducedMotion();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));
  const spring = useSpring(count, { duration: 600, bounce: 0 });

  useEffect(() => {
    if (!reduce) {
      count.set(value);
    }
  }, [value, count, reduce]);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-4"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold text-white">
        {reduce ? value : <motion.span>{rounded}</motion.span>}
      </p>
    </motion.div>
  );
}

function TypewriterText({ text }: { text: string }) {
  const reduce = useReducedMotion();
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    if (reduce) {
      setDisplayedText(text);
      return;
    }

    let index = 0;
    setDisplayedText("");

    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayedText((prev) => prev + text[index]);
        index++;
      } else {
        clearInterval(interval);
      }
    }, 15);

    return () => clearInterval(interval);
  }, [text, reduce]);

  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
      {displayedText}
      {!reduce && displayedText.length < text.length && (
        <span className="inline-block w-2 h-4 ml-1 bg-violet-400 animate-pulse" />
      )}
    </p>
  );
}
