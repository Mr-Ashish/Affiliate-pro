import { prisma } from "@/lib/db";

export const STALE_RUNNING_MS = 2 * 60 * 60 * 1000;

export type OverlapDeps = {
  now?: Date;
  findFirst: () => Promise<{ id: string; startedAt: Date } | null>;
  markStale: (id: string, now: Date) => Promise<void>;
};

export async function claimIngestLock(
  deps: OverlapDeps,
): Promise<"run" | "skip"> {
  const now = deps.now ?? new Date();
  const running = await deps.findFirst();
  if (!running) return "run";
  if (now.getTime() - running.startedAt.getTime() < STALE_RUNNING_MS) {
    return "skip";
  }
  await deps.markStale(running.id, now);
  return "run";
}

export function defaultOverlapDeps(): OverlapDeps {
  return {
    findFirst: () =>
      prisma.sourceRun.findFirst({
        where: { status: "running" },
        orderBy: { startedAt: "asc" },
        select: { id: true, startedAt: true },
      }),
    markStale: async (id, now) => {
      await prisma.sourceRun.update({
        where: { id },
        data: { status: "error", error: "stale lock", finishedAt: now },
      });
    },
  };
}
