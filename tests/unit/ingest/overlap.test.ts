import { describe, expect, it, vi } from "vitest";
import { claimIngestLock } from "@/lib/ingest/overlap";

describe("claimIngestLock", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");

  it("skips when a running row is younger than 2 hours", async () => {
    const findFirst = vi.fn(async () => ({
      id: "run-1",
      startedAt: new Date("2026-12-01T11:00:00.000Z"),
    }));
    const markStale = vi.fn();
    const result = await claimIngestLock({ now, findFirst, markStale });
    expect(result).toBe("skip");
    expect(markStale).not.toHaveBeenCalled();
  });

  it("marks stale running rows and allows a new run", async () => {
    const findFirst = vi.fn(async () => ({
      id: "run-old",
      startedAt: new Date("2026-12-01T09:00:00.000Z"),
    }));
    const markStale = vi.fn(async () => undefined);
    const result = await claimIngestLock({ now, findFirst, markStale });
    expect(result).toBe("run");
    expect(markStale).toHaveBeenCalledWith("run-old", now);
  });

  it("runs when nothing is in flight", async () => {
    const result = await claimIngestLock({
      now,
      findFirst: async () => null,
      markStale: async () => undefined,
    });
    expect(result).toBe("run");
  });
});
