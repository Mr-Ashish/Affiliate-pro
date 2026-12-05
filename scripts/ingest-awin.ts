import "./load-env";
import { ingestMappedResults } from "../src/lib/ingest/run-mapped";
import { pullAwinPromotions } from "../src/lib/sources/awin/pull";

async function main() {
  const pulled = await pullAwinPromotions();
  const stats = await ingestMappedResults({
    sourceId: "awin",
    jobName: "awin-promotions",
    incomplete: pulled.incomplete,
    results: pulled.results,
  });

  console.log(JSON.stringify(stats, null, 2));
  if (stats.status !== "ok") {
    process.exitCode = 1;
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
