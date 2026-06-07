import "./load-env";
import { getDb } from "../lib/mongodb";
import { generateEmbedding } from "../lib/gemini";

async function main() {
  console.log("Backfilling embeddings on documents missing them...");
  const db = await getDb();
  const col = db.collection("memories");

  const docs = await col.find({ embedding: { $exists: false } }).toArray();
  console.log(`Found ${docs.length} documents without embeddings.`);

  let success = 0;
  let fail = 0;

  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    console.log(`\n[${i + 1}/${docs.length}] ID ${doc._id} — "${(doc.text || "").slice(0, 50)}"`);

    try {
      const embedding = await generateEmbedding(doc.text || "");
      if (embedding) {
        await col.updateOne({ _id: doc._id }, { $set: { embedding } });
        console.log(`  ✓ Embedded (${embedding.length} dims)`);
        success++;
      } else {
        console.log("  ✗ Embedding returned null");
        fail++;
      }
      // Rate limit
      await new Promise((r) => setTimeout(r, 1500));
    } catch (err) {
      console.error(`  ✗ Error:`, err);
      fail++;
    }
  }

  console.log(`\nDone! Success: ${success}, Failed: ${fail}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Fatal:", err);
    process.exit(1);
  });
