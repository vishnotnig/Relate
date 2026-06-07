import { NextResponse } from "next/server";
import { normalizeMemory, queryMemories, generateEmbedding } from "@/lib/gemini";
import { getDb } from "@/lib/mongodb";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question =
      typeof body?.question === "string" ? body.question.trim() : "";

    if (!question) {
      return NextResponse.json(
        { error: "question is required" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // A. Generate embedding for query
    const queryVector = await generateEmbedding(question);
    let memories: any[] = [];
    let usedVectorSearch = false;

    if (queryVector) {
      try {
        // Attempt Atlas Vector Search
        console.log("[query] Running Atlas Vector Search...");
        memories = await db
          .collection("memories")
          .aggregate([
            {
              $vectorSearch: {
                index: "vector_index",
                path: "embedding",
                queryVector: queryVector,
                numCandidates: 150,
                limit: 15,
              },
            },
            {
              $project: { embedding: 0 },
            },
          ])
          .toArray();
        usedVectorSearch = true;
      } catch (err) {
        console.warn("[query] Vector search failed or vector index is not set up yet:", err);
      }
    }

    // B. Fallback to keyword scan of top 50 if vector search wasn't used/failed
    if (!usedVectorSearch || memories.length === 0) {
      console.log("[query] Falling back to standard query...");
      memories = await db
        .collection("memories")
        .find({})
        .project({ embedding: 0 })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();
    }

    const serialized = memories.map((m) =>
      normalizeMemory(m as unknown as Record<string, unknown>)
    );

    const answer = await queryMemories(question, serialized);

    return NextResponse.json({
      answer,
      memoryCount: serialized.length,
      method: usedVectorSearch && memories.length > 0 ? "vector" : "fallback",
    });
  } catch (error) {
    console.error("[query]", error);
    return NextResponse.json(
      { error: "Failed to query memories" },
      { status: 500 }
    );
  }
}
