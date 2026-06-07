import { NextResponse } from "next/server";
import { normalizeMemory } from "@/lib/gemini";
import { getDb } from "@/lib/mongodb";
import { ENTITY_NAMESPACES } from "@/types/memory";

export async function GET() {
  try {
    const db = await getDb();

    const memories = await db
      .collection("memories")
      .find({})
      .project({ embedding: 0 })
      .toArray();

    // Initialize counts for all 9 controlled namespaces
    const counts = new Map<string, number>();
    ENTITY_NAMESPACES.forEach((ns) => counts.set(ns, 0));

    let totalRelationships = 0;

    for (const raw of memories) {
      const memory = normalizeMemory(raw as unknown as Record<string, unknown>);
      totalRelationships += memory.relationships?.length ?? 0;

      for (const entity of memory.entities) {
        const ns = entity.namespace.trim();
        if (!ns) continue;
        if (counts.has(ns)) {
          counts.set(ns, counts.get(ns)! + 1);
        } else {
          // Fallback just in case raw data has unnormalized namespaces
          counts.set(ns, 1);
        }
      }
    }

    const namespaces = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return NextResponse.json({
      namespaces,
      totalRelationships,
    });
  } catch (error) {
    console.error("[namespaces]", error);
    return NextResponse.json(
      { error: "Failed to fetch namespaces" },
      { status: 500 }
    );
  }
}
