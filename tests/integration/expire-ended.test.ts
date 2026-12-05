import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { expireEndedOffers } from "@/lib/ingest/expire-ended";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://coupon:coupon@localhost:5434/coupon";

const prisma = new PrismaClient({
  datasources: { db: { url: DATABASE_URL } },
});

const createdMerchantIds: string[] = [];
const createdOfferIds: string[] = [];

async function dbAvailable(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

const hasDb = await dbAvailable();

describe.skipIf(!hasDb)("expireEndedOffers (DB)", () => {
  beforeAll(async () => {
    const market = await prisma.market.findUnique({ where: { code: "US" } });
    if (!market) {
      await prisma.market.create({
        data: {
          code: "US",
          name: "United States",
          defaultLocale: "en-US",
          isActive: true,
        },
      });
    }
  });

  afterAll(async () => {
    if (createdOfferIds.length > 0) {
      await prisma.offer.deleteMany({ where: { id: { in: createdOfferIds } } });
    }
    if (createdMerchantIds.length > 0) {
      await prisma.merchant.deleteMany({
        where: { id: { in: createdMerchantIds } },
      });
    }
    await prisma.$disconnect();
  });

  it("expires only active offers whose endsAt is in the past", async () => {
    const suffix = randomUUID().slice(0, 8);
    const merchant = await prisma.merchant.create({
      data: {
        name: `Expire Test ${suffix}`,
        slug: `expire-test-${suffix}`,
        market: "US",
        siteUrl: "https://example.com",
        isActive: true,
      },
    });
    createdMerchantIds.push(merchant.id);

    const now = new Date("2026-12-01T12:00:00.000Z");
    const past = new Date("2026-11-01T00:00:00.000Z");
    const future = new Date("2027-01-01T00:00:00.000Z");

    async function insertOffer(status: string, endsAt: Date | null, record: string) {
      const offer = await prisma.offer.create({
        data: {
          market: "US",
          merchantId: merchant.id,
          title: record,
          offerType: "coupon",
          affiliateUrl: "https://example.com/go",
          status,
          endsAt,
          sourceId: "manual",
          sourceRecordId: `${record}-${suffix}`,
          identityKey: `manual:${record}-${suffix}`,
        },
      });
      createdOfferIds.push(offer.id);
      return offer;
    }

    const pastActive = await insertOffer("active", past, "past-active");
    const futureActive = await insertOffer("active", future, "future-active");
    const pastDraft = await insertOffer("draft", past, "past-draft");

    const n = await expireEndedOffers(now);
    expect(n).toBeGreaterThanOrEqual(1);

    const reloaded = await prisma.offer.findMany({
      where: { id: { in: [pastActive.id, futureActive.id, pastDraft.id] } },
    });
    const byId = Object.fromEntries(reloaded.map((row) => [row.id, row.status]));
    expect(byId[pastActive.id]).toBe("expired");
    expect(byId[futureActive.id]).toBe("active");
    expect(byId[pastDraft.id]).toBe("draft");
  });
});
