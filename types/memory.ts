export type EntityNamespace =
  | "Person" | "Organization" | "Project" | "Task"
  | "Event" | "Place" | "Activity" | "Knowledge" | "Finance";

export const ENTITY_NAMESPACES: EntityNamespace[] = [
  "Person", "Organization", "Project", "Task",
  "Event", "Place", "Activity", "Knowledge", "Finance"
];

export function normalizeNamespace(raw: string): EntityNamespace {
  // basic normalization
  const titleCase = raw.trim().charAt(0).toUpperCase() + raw.trim().slice(1).toLowerCase();
  if (ENTITY_NAMESPACES.includes(titleCase as EntityNamespace)) {
    return titleCase as EntityNamespace;
  }
  return "Knowledge";
}

export function generateEntityId(namespace: EntityNamespace, title: string): string {
  const prefix = namespace.toLowerCase();
  const safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `${prefix}_${safeTitle}`;
}

export type MemoryEntity = {
  entityId: string;        // e.g. "person_priya"
  canonicalId: string;     // resolved canonical entity id (= entityId until dedup runs)
  namespace: EntityNamespace;
  title: string;
  aliases?: string[];
  description: string;
  confidence: number;      // 0.0 - 1.0, default 1.0 for migrated entities
  metadata: Record<string, unknown>;
};

// Explicit relationship
export type MemoryRelationship = {
  source: string;          // entityId
  type: string;            // e.g. "works_at", "interested_in"
  target: string;          // entityId
  confidence: number;      // 0.0 - 1.0, default 1.0
  createdAt: Date | string;
};

export type Sentiment = "positive" | "neutral" | "negative";

// Memory types
export type MemoryType =
  | "relationship" | "task" | "project" | "knowledge"
  | "finance" | "activity" | "event" | "reflection";

// Attachment on a memory
export type MemoryAttachment = {
  type: string;            // e.g. "image", "audio", "document"
  url: string;
  metadata: Record<string, unknown>;
};

// The canonical memory document
export type Memory = {
  _id?: string;
  userId: string;
  text: string;
  summary: string;
  memoryType: MemoryType;
  sourceType?: "text" | "voice" | "import";
  sentiment: Sentiment;
  importance: number;      // 0.0 - 1.0
  createdAt: Date | string;
  updatedAt: Date | string;
  eventTime: Date | string;
  entities: MemoryEntity[];
  relationships: MemoryRelationship[];
  attachments: MemoryAttachment[];
  embedding?: number[];     // 768-dim vector, optional
};
