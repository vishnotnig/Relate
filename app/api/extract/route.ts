import { NextResponse } from "next/server";
import { extractMemory, generateEmbedding } from "@/lib/gemini";
import { getDb } from "@/lib/mongodb";


export async function POST(request: Request) {
  try {
    const body = await request.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const sourceType = body?.sourceType || "text";

    if (!text) {
      return NextResponse.json(
        { error: "text is required" },
        { status: 400 }
      );
    }

    // A. Run the updated extractMemory prompt
    console.log("[extract] Extracting memory features...");
    const extracted = await extractMemory(text);

    // B. Generate 768-dim vector embedding (graceful failure)
    console.log("[extract] Generating embedding...");
    const embedding = await generateEmbedding(text);

    // C. Write the document to MongoDB matching v3 canonical schema
    const doc = {
      userId: "vishwajeet", // Default userId
      text,
      summary: extracted.summary,
      memoryType: extracted.memoryType,
      sourceType,
      sentiment: extracted.sentiment,
      importance: extracted.importance,
      createdAt: new Date(),
      updatedAt: new Date(),
      eventTime: extracted.eventTime || new Date(),
      entities: extracted.entities,
      relationships: extracted.relationships,
      ...(embedding ? { embedding } : {}), // Optional initially
    };

    console.log("[extract] Inserting document to MongoDB...");
    const db = await getDb();
    const result = await db.collection("memories").insertOne(doc);

    return NextResponse.json({
      id: result.insertedId.toString(),
      ...doc,
      embedding: undefined, // exclude embedding in payload
    });
  } catch (error) {
    console.error("[extract] Error:", error);
    return NextResponse.json(
      { error: "Failed to extract and save memory" },
      { status: 500 }
    );
  }
}
