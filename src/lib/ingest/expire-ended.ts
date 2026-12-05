import { prisma } from "@/lib/db";

export async function expireEndedOffers(now: Date = new Date()): Promise<number> {
  const result = await prisma.offer.updateMany({
    where: {
      status: "active",
      endsAt: { lt: now },
    },
    data: { status: "expired" },
  });
  return result.count;
}
