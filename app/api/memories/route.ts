import { NextResponse } from "next/server";
import { normalizeMemory } from "@/lib/gemini";
import { getDb } from "@/lib/mongodb";

export async function GET() {
  try {
    const db = await getDb();

    const memories = await db
      .collection("memories")
      .find({})
      .project({ embedding: 0 })
      .sort({ createdAt: -1 })
      .toArray();

    const serialized = memories.map((m) =>
      normalizeMemory(m as unknown as Record<string, unknown>)
    );

    return NextResponse.json({ memories: serialized });
  } catch (error) {
    console.error("[memories]", error);
    return NextResponse.json(
      { error: "Failed to fetch memories" },
      { status: 500 }
    );
  }
}
