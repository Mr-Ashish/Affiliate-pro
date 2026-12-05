import "./load-env";
import { runWorkerIngest } from "../src/lib/ingest/run-worker";

async function main() {
  const result = await runWorkerIngest();
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.exitCode;
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
