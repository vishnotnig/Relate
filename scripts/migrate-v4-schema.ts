import "./load-env";
import { getDb } from "../lib/mongodb";

/**
 * Schema migration v3 → v4 (data-only, no Gemini calls)
 * 
 * Adds:
 *   - entities[].canonicalId (= entityId)
 *   - entities[].confidence (= 1.0)
 *   - relationships[].confidence (= 1.0)
 *   - relationships[].createdAt (= memory createdAt)
 *   - attachments[] (= [])
 * 
 * Creates compound indexes for optimized queries.
 */
async function main() {
  console.log("Schema migration v3 → v4 (no Gemini, no reprocessing)\n");
  const db = await getDb();
  const col = db.collection("memories");

  // ── Step 1: Update all documents with new fields ──
  console.log("Step 1: Adding new schema fields to all documents...");

  const result = await col.updateMany(
    {},
    [
      {
        $set: {
          // Add empty attachments array if missing
          attachments: { $ifNull: ["$attachments", []] },

          // Add canonicalId + confidence to every entity
          entities: {
            $map: {
              input: { $ifNull: ["$entities", []] },
              as: "e",
              in: {
                $mergeObjects: [
                  "$$e",
                  {
                    canonicalId: { $ifNull: ["$$e.canonicalId", "$$e.entityId"] },
                    confidence: { $ifNull: ["$$e.confidence", 1.0] },
                  },
                ],
              },
            },
          },

          // Add confidence + createdAt to every relationship
          relationships: {
            $map: {
              input: { $ifNull: ["$relationships", []] },
              as: "r",
              in: {
                $mergeObjects: [
                  "$$r",
                  {
                    confidence: { $ifNull: ["$$r.confidence", 1.0] },
                    createdAt: { $ifNull: ["$$r.createdAt", "$createdAt"] },
                  },
                ],
              },
            },
          },
        },
      },
    ]
  );

  console.log(`  Modified: ${result.modifiedCount} / Matched: ${result.matchedCount}`);

  // ── Step 2: Create compound indexes ──
  console.log("\nStep 2: Creating compound indexes...");

  const indexes = [
    { keys: { userId: 1, createdAt: -1 }, name: "userId_createdAt" },
    { keys: { userId: 1, memoryType: 1 }, name: "userId_memoryType" },
    { keys: { userId: 1, "entities.entityId": 1 }, name: "userId_entityId" },
    { keys: { userId: 1, "entities.canonicalId": 1 }, name: "userId_canonicalId" },
  ];

  for (const idx of indexes) {
    try {
      await col.createIndex(idx.keys, { name: idx.name });
      console.log(`  ✓ ${idx.name}`);
    } catch (err: unknown) {
      const msg = (err as Error).message || String(err);
      // If index already exists, that's fine
      if (msg.includes("already exists")) {
        console.log(`  ✓ ${idx.name} (already exists)`);
      } else {
        console.error(`  ✗ ${idx.name}: ${msg}`);
      }
    }
  }

  // ── Step 3: Verify ──
  console.log("\nStep 3: Verifying migration...");

  const sample = await col.findOne({});
  if (sample) {
    const entity = (sample.entities as Array<Record<string, unknown>>)?.[0];
    const rel = (sample.relationships as Array<Record<string, unknown>>)?.[0];

    console.log(`  attachments field: ${Array.isArray(sample.attachments) ? "✓ []" : "✗ missing"}`);
    console.log(`  entity.canonicalId: ${entity?.canonicalId ? "✓" : "✗ missing"}`);
    console.log(`  entity.confidence:  ${entity?.confidence !== undefined ? "✓ " + entity.confidence : "✗ missing"}`);
    if (rel) {
      console.log(`  rel.confidence:     ${rel.confidence !== undefined ? "✓ " + rel.confidence : "✗ missing"}`);
      console.log(`  rel.createdAt:      ${rel.createdAt ? "✓" : "✗ missing"}`);
    } else {
      console.log(`  (no relationships to verify)`);
    }
  }

  const indexList = await col.indexes();
  console.log(`\n  Total indexes: ${indexList.length}`);
  for (const idx of indexList) {
    console.log(`    - ${idx.name}: ${JSON.stringify(idx.key)}`);
  }

  console.log("\n✅ Schema migration v4 complete!");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Migration fatal error:", err);
    process.exit(1);
  });
