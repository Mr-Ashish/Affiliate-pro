import { describe, expect, it, vi } from "vitest";
import { runWorkerIngest } from "@/lib/ingest/run-worker";
import type { IngestStats } from "@/lib/ingest/run-mapped";
import type { MapResult } from "@/lib/ingest/types";

const okStats: IngestStats = {
  status: "ok",
  fetched: 1,
  upserted: 1,
  skipped: {},
  expired: 0,
  errors: 0,
};

const okResult: MapResult = {
  ok: true,
  offer: {
    sourceId: "awin",
    sourceRecordId: "1:US",
    market: "US",
    merchantExternalId: "111",
    merchantName: "Nike",
    title: "10% off",
    offerType: "deal",
    affiliateUrl: "https://example.com",
    status: "active",
    rawPayload: {},
  },
};

function baseDeps() {
  return {
    claimLock: async () => "run" as const,
    readEnabledSources: () => ["awin", "tradedoubler"],
    hasAwinCreds: () => true,
    hasTradeDoublerCreds: () => true,
    pullAwin: vi.fn(async () => ({ incomplete: false, results: [okResult] })),
    pullTradeDoubler: vi.fn(async () => ({ incomplete: false, results: [] })),
    ingest: vi.fn(async () => okStats),
    expireEnded: vi.fn(async () => 0),
  };
}

describe("runWorkerIngest", () => {
  it("pulls both sources then expires ended offers", async () => {
    const deps = baseDeps();
    const result = await runWorkerIngest(deps);
    expect(result.skipped).toBe(false);
    expect(result.exitCode).toBe(0);
    expect(deps.pullAwin).toHaveBeenCalledOnce();
    expect(deps.pullTradeDoubler).toHaveBeenCalledOnce();
    expect(deps.ingest).toHaveBeenCalledTimes(2);
    expect(deps.expireEnded).toHaveBeenCalledOnce();
  });

  it("skips pull and expire when the overlap lock says skip", async () => {
    const deps = baseDeps();
    deps.claimLock = async () => "skip";
    const result = await runWorkerIngest(deps);
    expect(result.skipped).toBe(true);
    expect(result.exitCode).toBe(0);
    expect(deps.pullAwin).not.toHaveBeenCalled();
    expect(deps.ingest).not.toHaveBeenCalled();
    expect(deps.expireEnded).not.toHaveBeenCalled();
  });

  it("runs TradeDoubler when Awin credentials are missing and exits 1", async () => {
    const deps = baseDeps();
    deps.hasAwinCreds = () => false;
    const result = await runWorkerIngest(deps);
    expect(result.exitCode).toBe(1);
    expect(result.sources.awin).toEqual({ skipped: "missing_credentials" });
    expect(deps.pullAwin).not.toHaveBeenCalled();
    expect(deps.pullTradeDoubler).toHaveBeenCalledOnce();
    expect(deps.expireEnded).toHaveBeenCalledOnce();
  });

  it("does not ingest a source whose pull throws, then still expires ended offers", async () => {
    const deps = baseDeps();
    deps.pullAwin = vi.fn(async () => {
      throw new Error("401");
    });
    const result = await runWorkerIngest(deps);
    expect(result.exitCode).toBe(1);
    expect(deps.ingest).toHaveBeenCalledTimes(1);
    expect(deps.ingest).toHaveBeenCalledWith(
      expect.objectContaining({ sourceId: "tradedoubler" }),
    );
    expect(deps.expireEnded).toHaveBeenCalledOnce();
  });
});
