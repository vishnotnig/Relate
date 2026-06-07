import { NextResponse } from "next/server";
import { generateProactiveInsights, normalizeMemory } from "@/lib/gemini";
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

    const currentDate = new Date().toLocaleString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });

    const insights = await generateProactiveInsights(serialized, currentDate);

    return NextResponse.json({ insights, generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("[proactive]", error);
    return NextResponse.json(
      { error: "Failed to generate proactive insights" },
      { status: 500 }
    );
  }
}
