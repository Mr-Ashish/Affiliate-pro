import { expireEndedOffers } from "@/lib/ingest/expire-ended";
import {
  ingestMappedResults,
  type IngestStats,
} from "@/lib/ingest/run-mapped";
import { claimIngestLock, defaultOverlapDeps } from "@/lib/ingest/overlap";
import { pullAwinPromotions } from "@/lib/sources/awin/pull";
import { pullTradeDoublerVouchers } from "@/lib/sources/tradedoubler/pull";
import type { MapResult, SourceId } from "@/lib/ingest/types";

export type SourceSkip = { skipped: string };

export type WorkerSourceResult = IngestStats | SourceSkip;

export type WorkerIngestResult = {
  exitCode: 0 | 1;
  skipped: boolean;
  sources: Record<string, WorkerSourceResult>;
  expiredEnded: number;
};

export type WorkerPull = () => Promise<{
  incomplete: boolean;
  results: MapResult[];
}>;

export type WorkerDeps = {
  claimLock: () => Promise<"run" | "skip">;
  readEnabledSources: () => string[];
  hasAwinCreds: () => boolean;
  hasTradeDoublerCreds: () => boolean;
  pullAwin: WorkerPull;
  pullTradeDoubler: WorkerPull;
  ingest: typeof ingestMappedResults;
  expireEnded: () => Promise<number>;
};

const KNOWN_SOURCES = new Set(["awin", "tradedoubler"]);

export function parseEnabledSources(raw: string | undefined): string[] {
  const value = (raw ?? "awin,tradedoubler").split(",");
  return value
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && KNOWN_SOURCES.has(item));
}

function envHas(...keys: string[]): boolean {
  return keys.every((key) => Boolean(process.env[key]?.trim()));
}

export function defaultWorkerDeps(): WorkerDeps {
  return {
    claimLock: () => claimIngestLock(defaultOverlapDeps()),
    readEnabledSources: () => parseEnabledSources(process.env.ENABLED_SOURCES),
    hasAwinCreds: () => envHas("AWIN_API_TOKEN", "AWIN_PUBLISHER_ID"),
    hasTradeDoublerCreds: () => envHas("TRADEDOUBLER_VOUCHERS_TOKEN"),
    pullAwin: pullAwinPromotions,
    pullTradeDoubler: pullTradeDoublerVouchers,
    ingest: ingestMappedResults,
    expireEnded: () => expireEndedOffers(),
  };
}

export async function runWorkerIngest(
  deps: WorkerDeps = defaultWorkerDeps(),
): Promise<WorkerIngestResult> {
  const lock = await deps.claimLock();
  if (lock === "skip") {
    return { exitCode: 0, skipped: true, sources: {}, expiredEnded: 0 };
  }

  const sources: Record<string, WorkerSourceResult> = {};
  let exitCode: 0 | 1 = 0;
  const enabled = deps.readEnabledSources();

  for (const source of enabled) {
    const result = await runOneSource(source, deps);
    sources[source] = result;
    if (isSourceSkip(result) || result.status !== "ok") {
      exitCode = 1;
    }
  }

  const expiredEnded = await deps.expireEnded();
  return { exitCode, skipped: false, sources, expiredEnded };
}

function isSourceSkip(result: WorkerSourceResult): result is SourceSkip {
  return typeof (result as SourceSkip).skipped === "string";
}

async function runOneSource(
  source: string,
  deps: WorkerDeps,
): Promise<WorkerSourceResult> {
  if (source === "awin") {
    if (!deps.hasAwinCreds()) {
      return { skipped: "missing_credentials" };
    }
    return pullAndIngest({
      sourceId: "awin",
      jobName: "awin-promotions",
      pull: deps.pullAwin,
      ingest: deps.ingest,
    });
  }

  if (source === "tradedoubler") {
    if (!deps.hasTradeDoublerCreds()) {
      return { skipped: "missing_credentials" };
    }
    return pullAndIngest({
      sourceId: "tradedoubler",
      jobName: "tradedoubler-vouchers",
      pull: deps.pullTradeDoubler,
      ingest: deps.ingest,
    });
  }

  return { skipped: "unknown_source" };
}

async function pullAndIngest(input: {
  sourceId: SourceId;
  jobName: string;
  pull: WorkerPull;
  ingest: typeof ingestMappedResults;
}): Promise<IngestStats> {
  try {
    const pulled = await input.pull();
    return input.ingest({
      sourceId: input.sourceId,
      jobName: input.jobName,
      incomplete: pulled.incomplete,
      results: pulled.results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "error",
      fetched: 0,
      upserted: 0,
      skipped: {},
      expired: 0,
      errors: 1,
      error: message,
    };
  }
}
