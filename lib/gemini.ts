import { GoogleGenerativeAI } from "@google/generative-ai";
import type {
  Memory,
  MemoryEntity,
  MemoryRelationship,
  MemoryType,
  Sentiment,
  EntityNamespace,
} from "../types/memory";
import { generateEntityId, normalizeNamespace, ENTITY_NAMESPACES } from "../types/memory";

// ──────────────────────────────────────────────
// Client setup
// ──────────────────────────────────────────────

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
const embeddingModel = genAI.getGenerativeModel({ model: "gemini-embedding-001" });

// ──────────────────────────────────────────────
// Types re-exported for backward compatibility
// ──────────────────────────────────────────────

export type { MemoryEntity, Memory as MemoryRecord };

export type ProactiveInsight = {
  type: "warning" | "reminder" | "suggestion" | "pattern" | "connection";
  title: string;
  message: string;
  urgency: "high" | "medium" | "low";
  relatedEntities: string[];
};

// ──────────────────────────────────────────────
// Extraction result from Gemini (raw, pre-entityId)
// ──────────────────────────────────────────────

type RawExtractedEntity = {
  namespace: string;
  title: string;
  aliases?: string[];
  description: string;
  metadata?: Record<string, unknown>;
};

type RawExtractedRelationship = {
  source: string; // entity title
  type: string;
  target: string; // entity title
};

type RawExtractionResult = {
  memoryType: string;
  importance: number;
  sentiment: string;
  summary: string;
  eventTime: string | null;
  entities: RawExtractedEntity[];
  relationships: RawExtractedRelationship[];
};

export type ExtractionResult = {
  memoryType: MemoryType;
  importance: number;
  sentiment: Sentiment;
  summary: string;
  eventTime: Date | null;
  entities: MemoryEntity[];
  relationships: MemoryRelationship[];
};

// ──────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────

const VALID_MEMORY_TYPES: MemoryType[] = [
  "relationship", "task", "project", "knowledge",
  "finance", "activity", "event", "reflection",
];

const VALID_SENTIMENTS: Sentiment[] = ["positive", "neutral", "negative"];

const EMPTY_EXTRACTION: ExtractionResult = {
  memoryType: "reflection",
  importance: 0.3,
  sentiment: "neutral",
  summary: "",
  eventTime: null,
  entities: [],
  relationships: [],
};

// ──────────────────────────────────────────────
// JSON parser (tolerant of Gemini quirks)
// ──────────────────────────────────────────────

function parseJsonFromModel<T>(text: string): T | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const attempts = [candidate, candidate.replace(/'/g, '"')];

  for (const json of attempts) {
    try {
      const parsed = JSON.parse(json) as T;
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      continue;
    }
  }
  return null;
}

// ──────────────────────────────────────────────
// Entity extraction prompt
// ──────────────────────────────────────────────

const EXTRACTION_PROMPT = `You are a personal memory extraction agent for the Relate memory system.

Analyze the user's text and extract structured data.

## Entity Namespaces (ONLY use these 9):
${ENTITY_NAMESPACES.map((ns) => `- ${ns}`).join("\n")}

Map synonyms:
- Emotion, Feeling → Knowledge
- Company, Institution → Organization
- Trade, Investment, Crypto → Finance
- Book, Reading, Exercise, Sport, Hobby → Activity
- City, Country, Destination → Place
- Todo, Goal → Task
- Meeting, Appointment → Event
- Product, Startup, App → Project
- Contact → Person

## Memory Types (pick ONE):
relationship, task, project, knowledge, finance, activity, event, reflection

## Output Format (JSON only, no markdown):
{
  "memoryType": "...",
  "importance": 0.0 to 1.0,
  "sentiment": "positive" | "neutral" | "negative",
  "summary": "1-2 sentence summary",
  "eventTime": "ISO 8601 string if the text mentions a specific time/date, otherwise null",
  "entities": [
    {
      "namespace": "Person",
      "title": "Short Name (1-5 words)",
      "aliases": ["Full Name", "Nickname", "Name from Context"],
      "description": "1 sentence",
      "metadata": { "any": "relevant fields" }
    }
  ],
  "relationships": [
    {
      "source": "entity title (exact match)",
      "type": "verb_phrase (snake_case)",
      "target": "entity title (exact match)"
    }
  ]
}

## Rules:
- Each entity uses EXACTLY ONE of the 9 namespaces
- title is short (1-5 words)
- aliases: include full names, nicknames, contextual references (e.g. "Priya from Google")
- description is 1 sentence
- metadata is an open object — include ANY relevant structured data (deadlines, prices, weights, etc.)
- relationships: source and target MUST be exact entity titles from the entities array
- importance: 0.0 = trivial, 0.5 = normal, 1.0 = critical
- eventTime: ONLY if the text references a specific time ("yesterday", "June 11", "today"). Otherwise null.
- Extract EVERYTHING meaningful — do not discard information

Current date for reference: CURRENT_DATE_PLACEHOLDER

Text: "USER_TEXT_PLACEHOLDER"

Return only the JSON, no markdown fences, no explanation.`;

// ──────────────────────────────────────────────
// Core extraction function
// ──────────────────────────────────────────────

export async function extractMemory(
  text: string,
  currentDate?: Date
): Promise<ExtractionResult> {
  const now = currentDate ?? new Date();
  const dateStr = now.toISOString().split("T")[0];

  const prompt = EXTRACTION_PROMPT
    .replace("CURRENT_DATE_PLACEHOLDER", dateStr)
    .replace("USER_TEXT_PLACEHOLDER", text.replace(/"/g, '\\"'));

  let result;
  let lastError;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      result = await model.generateContent(prompt);
      break;
    } catch (error: unknown) {
      lastError = error;
      const err = error as { status?: number };
      if (err.status === 429 && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 25000));
      } else {
        throw error;
      }
    }
  }

  if (!result) throw lastError;

  const response = result.response.text();
  const raw = parseJsonFromModel<Partial<RawExtractionResult>>(response);

  if (!raw) {
    return { ...EMPTY_EXTRACTION, summary: text.slice(0, 200) };
  }

  // Validate memoryType
  const memoryType: MemoryType = VALID_MEMORY_TYPES.includes(raw.memoryType as MemoryType)
    ? (raw.memoryType as MemoryType)
    : "reflection";

  // Validate sentiment
  const sentiment: Sentiment = VALID_SENTIMENTS.includes(raw.sentiment as Sentiment)
    ? (raw.sentiment as Sentiment)
    : "neutral";

  // Validate importance (0.0-1.0)
  let importance = typeof raw.importance === "number" ? raw.importance : 0.3;
  importance = Math.max(0, Math.min(1, importance));

  // Parse eventTime
  let eventTime: Date | null = null;
  if (raw.eventTime) {
    try {
      const parsed = new Date(raw.eventTime);
      if (!isNaN(parsed.getTime())) eventTime = parsed;
    } catch {
      // ignore invalid dates
    }
  }

  // Process entities: normalize namespace, generate server-side entityId
  const entities: MemoryEntity[] = [];
  if (Array.isArray(raw.entities)) {
    for (const e of raw.entities) {
      if (!e || typeof e !== "object" || !e.title) continue;

      const namespace: EntityNamespace = normalizeNamespace(e.namespace || "Knowledge");
      const title = String(e.title).trim();
      const entityId = generateEntityId(namespace, title);

      entities.push({
        entityId,
        canonicalId: entityId,
        namespace,
        title,
        aliases: Array.isArray(e.aliases)
          ? e.aliases.map((a: unknown) => String(a).trim()).filter(Boolean)
          : [],
        description: String(e.description ?? "").trim(),
        confidence: 1.0,
        metadata: e.metadata && typeof e.metadata === "object"
          ? (e.metadata as Record<string, unknown>)
          : {},
      });
    }
  }

  // Build a title→entityId lookup for relationship resolution
  const titleToId = new Map<string, string>();
  for (const ent of entities) {
    titleToId.set(ent.title.toLowerCase(), ent.entityId);
    if (ent.aliases) {
      for (const alias of ent.aliases) {
        titleToId.set(alias.toLowerCase(), ent.entityId);
      }
    }
  }

  // Process relationships: resolve titles to entityIds
  const relationships: MemoryRelationship[] = [];
  if (Array.isArray(raw.relationships)) {
    for (const r of raw.relationships) {
      if (!r || typeof r !== "object" || !r.source || !r.target || !r.type) continue;

      const sourceId = titleToId.get(String(r.source).toLowerCase().trim());
      const targetId = titleToId.get(String(r.target).toLowerCase().trim());

      if (sourceId && targetId) {
        relationships.push({
          source: sourceId,
          type: String(r.type).trim().toLowerCase().replace(/\s+/g, "_"),
          target: targetId,
          confidence: 1.0,
          createdAt: now,
        });
      }
    }
  }

  return {
    memoryType,
    importance,
    sentiment,
    summary: String(raw.summary ?? "").trim(),
    eventTime,
    entities,
    relationships,
  };
}

// ──────────────────────────────────────────────
// Embedding generation
// ──────────────────────────────────────────────

/**
 * Generate a 768-dim embedding vector for the given text.
 * Returns null on failure (non-throwing) so callers can proceed without an embedding.
 */
export async function generateEmbedding(text: string): Promise<number[] | null> {
  try {
    const result = await embeddingModel.embedContent({
      content: { role: "user", parts: [{ text }] },
      outputDimensionality: 768,
    });
    return result.embedding.values;
  } catch (error) {
    console.error("[embedding] Failed to generate embedding:", error);
    return null;
  }
}

// ──────────────────────────────────────────────
// Legacy normalization (for reading old documents)
// ──────────────────────────────────────────────

/** Normalize any document shape (v1 extracted, v2 open-entities, v3 new schema) into Memory. */
export function normalizeMemory(doc: Record<string, unknown>): Memory {
  const id =
    doc._id && typeof doc._id === "object" && "toString" in (doc._id as object)
      ? (doc._id as { toString(): string }).toString()
      : String(doc._id ?? "");

  const text = String(doc.text ?? "");

  // Already in v3 shape?
  if (Array.isArray(doc.entities) && doc.entities.length > 0 && (doc.entities[0] as Record<string, unknown>)?.entityId) {
    return {
      _id: id,
      userId: String(doc.userId ?? "vishwajeet"),
      text,
      summary: String(doc.summary ?? ""),
      memoryType: (doc.memoryType as MemoryType) ?? "reflection",
      sourceType: (doc.sourceType as Memory["sourceType"]) ?? "text",
      sentiment: (doc.sentiment as Sentiment) ?? "neutral",
      importance: typeof doc.importance === "number" ? doc.importance : 0.3,
      createdAt: (doc.createdAt as Date | string) ?? new Date(),
      updatedAt: (doc.updatedAt as Date | string) ?? (doc.createdAt as Date | string) ?? new Date(),
      eventTime: (doc.eventTime as Date | string) ?? (doc.createdAt as Date | string) ?? new Date(),
      entities: doc.entities as MemoryEntity[],
      relationships: (doc.relationships as MemoryRelationship[]) ?? [],
      attachments: (doc.attachments as MemoryAttachment[]) ?? [],
      embedding: doc.embedding as number[] | undefined,
    };
  }

  // v2 shape (entities array without entityId)
  if (Array.isArray(doc.entities)) {
    const entities: MemoryEntity[] = (doc.entities as Record<string, unknown>[])
      .filter((e) => e && typeof e === "object" && e.title)
      .map((e) => {
        const namespace = normalizeNamespace(String(e.namespace ?? "Knowledge"));
        const title = String(e.title).trim();
        return {
          entityId: generateEntityId(namespace, title),
          canonicalId: String(e.canonicalId || generateEntityId(namespace, title)),
          namespace,
          title,
          aliases: Array.isArray(e.aliases) ? (e.aliases as string[]) : [],
          description: String(e.description ?? "").trim(),
          confidence: typeof e.confidence === "number" ? e.confidence : 1.0,
          metadata: (e.metadata && typeof e.metadata === "object" ? e.metadata : {}) as Record<string, unknown>,
        };
      });

    return {
      _id: id,
      userId: String(doc.userId ?? "vishwajeet"),
      text,
      summary: String(doc.summary ?? ""),
      memoryType: (doc.memoryType as MemoryType) ?? "reflection",
      sourceType: (doc.sourceType as Memory["sourceType"]) ?? "text",
      sentiment: (doc.sentiment as Sentiment) ?? "neutral",
      importance: typeof doc.importance === "number" ? doc.importance : 0.3,
      createdAt: (doc.createdAt as Date | string) ?? new Date(),
      updatedAt: (doc.updatedAt as Date | string) ?? (doc.createdAt as Date | string) ?? new Date(),
      eventTime: (doc.eventTime as Date | string) ?? (doc.createdAt as Date | string) ?? new Date(),
      entities,
      relationships: (doc.relationships as any[])?.map(r => ({
        ...r,
        confidence: typeof r.confidence === "number" ? r.confidence : 1.0,
        createdAt: r.createdAt ?? doc.createdAt ?? new Date()
      })) ?? [],
      attachments: (doc.attachments as MemoryAttachment[]) ?? [],
      embedding: doc.embedding as number[] | undefined,
    };
  }

  // v1 shape (extracted field)
  const legacy = doc.extracted as {
    people?: { name: string; context: string }[];
    tasks?: { title: string; deadline: string | null; priority: string }[];
    ideas?: { title: string; description: string }[];
    knowledge?: { topic: string; content: string }[];
    summary?: string;
    sentiment?: Sentiment;
  } | null;

  const entities: MemoryEntity[] = [];

  for (const p of legacy?.people ?? []) {
    const title = p.name.trim();
    const entityId = generateEntityId("Person", title);
    entities.push({
      entityId,
      canonicalId: entityId,
      namespace: "Person",
      title,
      aliases: p.context ? [`${title} (${p.context})`] : [],
      description: p.context || "Mentioned in a memory",
      confidence: 1.0,
      metadata: {},
    });
  }

  for (const t of legacy?.tasks ?? []) {
    const title = t.title.trim();
    const entityId = generateEntityId("Task", title);
    entities.push({
      entityId,
      canonicalId: entityId,
      namespace: "Task",
      title,
      aliases: [],
      description: t.title,
      confidence: 1.0,
      metadata: { deadline: t.deadline, priority: t.priority },
    });
  }

  for (const i of legacy?.ideas ?? []) {
    const title = i.title.trim();
    const entityId = generateEntityId("Knowledge", title);
    entities.push({
      entityId,
      canonicalId: entityId,
      namespace: "Knowledge",
      title,
      aliases: [],
      description: i.description || i.title,
      confidence: 1.0,
      metadata: {},
    });
  }

  for (const k of legacy?.knowledge ?? []) {
    const title = k.topic.trim();
    const entityId = generateEntityId("Knowledge", title);
    entities.push({
      entityId,
      canonicalId: entityId,
      namespace: "Knowledge",
      title,
      aliases: [],
      description: k.content || k.topic,
      confidence: 1.0,
      metadata: {},
    });
  }

  return {
    _id: id,
    userId: String(doc.userId ?? "vishwajeet"),
    text,
    summary: String(legacy?.summary ?? (doc.summary as string) ?? ""),
    memoryType: "reflection",
    sourceType: "text",
    sentiment: legacy?.sentiment ?? "neutral",
    importance: 0.3,
    createdAt: (doc.createdAt as Date | string) ?? new Date(),
    updatedAt: (doc.createdAt as Date | string) ?? new Date(),
    eventTime: (doc.createdAt as Date | string) ?? new Date(),
    entities,
    relationships: [],
    attachments: [],
    embedding: doc.embedding as number[] | undefined,
  };
}

// ──────────────────────────────────────────────
// Proactive insights
// ──────────────────────────────────────────────

function parseProactiveInsights(text: string): ProactiveInsight[] | null {
  const validTypes = new Set(["warning", "reminder", "suggestion", "pattern", "connection"]);
  const validUrgency = new Set(["high", "medium", "low"]);

  const parsed = parseJsonFromModel<{ insights?: unknown }>(text);
  if (!parsed || !Array.isArray(parsed.insights)) return null;

  return parsed.insights
    .filter((item): item is ProactiveInsight => !!item && typeof item === "object")
    .map((item) => {
      const raw = item as Partial<ProactiveInsight>;
      return {
        type: validTypes.has(raw.type as string)
          ? (raw.type as ProactiveInsight["type"])
          : "suggestion",
        title: String(raw.title ?? "").trim(),
        message: String(raw.message ?? "").trim(),
        urgency: validUrgency.has(raw.urgency as string)
          ? (raw.urgency as ProactiveInsight["urgency"])
          : "medium",
        relatedEntities: Array.isArray(raw.relatedEntities)
          ? raw.relatedEntities.map((e) => String(e).trim()).filter(Boolean)
          : [],
      };
    })
    .filter((i) => i.title && i.message);
}

export async function generateProactiveInsights(
  memories: Memory[],
  currentDate: string
): Promise<ProactiveInsight[]> {
  if (memories.length === 0) return [];

  // Build a concise context with relationships and importance
  const context = memories.map((m) => ({
    text: m.text,
    summary: m.summary,
    memoryType: m.memoryType,
    importance: m.importance,
    sentiment: m.sentiment,
    eventTime: m.eventTime,
    createdAt: m.createdAt,
    entities: m.entities.map((e) => ({
      namespace: e.namespace,
      title: e.title,
      description: e.description,
    })),
    relationships: m.relationships.map((r) => `${r.source} → ${r.type} → ${r.target}`),
  }));

  const prompt = `You are a proactive personal AI agent. Analyze these memories and generate 3-5 specific, personalized insights the user should know right now.

Current date: ${currentDate}

Look for:
- Tasks with deadlines approaching (warn if due within 7 days)
- People mentioned but not followed up with in 3+ days
- Patterns (same person mentioned multiple times, recurring topics)
- Things that seem forgotten (mentioned once, never again)
- Relationship hints (anniversaries, dates, special people)
- Unfinished goals or abandoned habits
- Connections between memories (e.g. a person + a task that relates to them)
- Financial positions not reviewed
- Books/goals started but not continued
- High-importance items that may need attention

Return ONLY valid JSON:
{
  "insights": [
    {
      "type": "warning" | "reminder" | "suggestion" | "pattern" | "connection",
      "title": string,
      "message": string,
      "urgency": "high" | "medium" | "low",
      "relatedEntities": string[]
    }
  ]
}

Rules:
- title is short, max 8 words
- message is 1-2 sentences, specific and personal, use names/details from memories
- Generate 3-5 insights when possible; fewer if memories are sparse

Memories:
${JSON.stringify(context, null, 2)}`;

  const result = await model.generateContent(prompt);
  const response = result.response.text();

  return parseProactiveInsights(response) ?? [];
}

// ──────────────────────────────────────────────
// Memory querying
// ──────────────────────────────────────────────

export async function queryMemories(
  question: string,
  memories: Memory[]
): Promise<string> {
  // Build context with relationship graph
  const context = memories.map((m) => ({
    text: m.text,
    summary: m.summary,
    memoryType: m.memoryType,
    importance: m.importance,
    sentiment: m.sentiment,
    eventTime: m.eventTime,
    createdAt: m.createdAt,
    entities: m.entities.map((e) => ({
      entityId: e.entityId,
      namespace: e.namespace,
      title: e.title,
      aliases: e.aliases,
      description: e.description,
    })),
    relationships: m.relationships.map((r) => `${r.source} → ${r.type} → ${r.target}`),
  }));

  const prompt = `You are a personal memory assistant. The user is asking a question about their stored memories.
Each memory has entities with controlled namespaces (Person, Organization, Project, Task, Event, Place, Activity, Knowledge, Finance) and explicit relationships between entities.

Memories:
${JSON.stringify(context, null, 2)}

Question: "${question.replace(/"/g, '\\"')}"

Answer conversationally and helpfully based only on the memories provided. Reference specific entities and relationships when relevant. If you don't find relevant info, say so honestly.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}
