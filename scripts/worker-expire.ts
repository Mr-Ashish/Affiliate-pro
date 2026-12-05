import "./load-env";
import { expireEndedOffers } from "../src/lib/ingest/expire-ended";

async function main() {
  const expired = await expireEndedOffers();
  console.log(JSON.stringify({ expired }, null, 2));
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
