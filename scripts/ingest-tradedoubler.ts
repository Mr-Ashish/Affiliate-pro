import "./load-env";
import { ingestMappedResults } from "../src/lib/ingest/run-mapped";
import { pullTradeDoublerVouchers } from "../src/lib/sources/tradedoubler/pull";

async function main() {
  const pulled = await pullTradeDoublerVouchers();
  const stats = await ingestMappedResults({
    sourceId: "tradedoubler",
    jobName: "tradedoubler-vouchers",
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
