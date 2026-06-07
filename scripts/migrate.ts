import "./load-env"; // MUST BE FIRST to load env vars before other imports
import { getDb, ensureIndexes } from "../lib/mongodb";
import { extractMemory, generateEmbedding } from "../lib/gemini";

async function main() {
  console.log("Starting migration v2 -> v3...");
  const db = await getDb();
  
  // 1. Back up memories
  console.log("Backing up memories to memories_backup...");
  const memoriesCol = db.collection("memories");
  const backupCol = db.collection("memories_backup");
  
  // Clear backup col if exists
  try {
    await backupCol.drop();
  } catch (e) {
    // ignore
  }
  
  const allMemories = await memoriesCol.find({}).toArray();
  if (allMemories.length === 0) {
    console.log("No memories found to migrate.");
    return;
  }
  
  await backupCol.insertMany(allMemories);
  console.log(`Successfully backed up ${allMemories.length} documents.`);
  
  // 2. Migrate each memory
  let successCount = 0;
  let failCount = 0;
  
  for (let i = 0; i < allMemories.length; i++) {
    const doc = allMemories[i];
    console.log(`\nMigrating doc ${i + 1}/${allMemories.length}: ID ${doc._id}`);
    console.log(`Original text snippet: "${doc.text ? doc.text.slice(0, 60) : ""}"`);
    
    try {
      // Step A: Extract structure via the new extractMemory call
      const text = doc.text || "";
      const createdAt = doc.createdAt || new Date();
      
      console.log("Calling Gemini extractMemory...");
      const extracted = await extractMemory(text, new Date(createdAt));
      
      // Step B: Generate embedding (if successful, else we'll backfill it)
      console.log("Calling Gemini generateEmbedding...");
      const embedding = await generateEmbedding(text);
      
      // Step C: Build the v3 document structure
      const updatedDoc = {
        userId: doc.userId || "vishwajeet",
        text: text,
        summary: extracted.summary,
        memoryType: extracted.memoryType,
        sourceType: doc.sourceType || "text",
        sentiment: extracted.sentiment,
        importance: extracted.importance,
        createdAt: new Date(createdAt),
        updatedAt: new Date(),
        eventTime: extracted.eventTime || new Date(createdAt),
        entities: extracted.entities,
        relationships: extracted.relationships,
        ...(embedding ? { embedding } : {}), // only add if successful
      };
      
      // Write back
      await memoriesCol.replaceOne({ _id: doc._id }, updatedDoc);
      console.log("-> Successfully migrated.");
      successCount++;
      
      // Rate limiting: sleep to prevent 429
      await new Promise((resolve) => setTimeout(resolve, 3000));
    } catch (err) {
      console.error(`-> Failed to migrate document ${doc._id}:`, err);
      failCount++;
    }
  }
  
  console.log("\nEnsuring collection indexes...");
  await ensureIndexes();
  
  console.log("\nMigration completed!");
  console.log(`Success: ${successCount}`);
  console.log(`Failed: ${failCount}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Migration fatal error:", err);
    process.exit(1);
  });
