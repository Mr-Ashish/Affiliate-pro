import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createMerchant } from "@/lib/catalog/merchants";
import { createManualOffer } from "@/lib/catalog/offers";
import { findSimilarStores, listFallbackStores } from "@/lib/catalog/fallbacks";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://coupon:coupon@localhost:5434/coupon";

const prisma = new PrismaClient({
  datasources: { db: { url: DATABASE_URL } },
});

async function dbAvailable(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

const hasDb = await dbAvailable();
const market = `T${randomUUID().slice(0, 4).toUpperCase()}`;
const merchantIds: string[] = [];

async function seedStore(slug: string, name: string, opts?: { offers?: number; active?: boolean }) {
  const merchant = await createMerchant({
    market,
    slug,
    name,
    siteUrl: `https://${slug}.example`,
    isActive: opts?.active ?? true,
  });
  merchantIds.push(merchant.id);
  for (let i = 0; i < (opts?.offers ?? 1); i++) {
    await createManualOffer({
      merchantId: merchant.id,
      title: `${name} deal ${i}`,
      offerType: "deal",
      affiliateUrl: "https://aff.example/x",
      status: "active",
    });
  }
  return merchant;
}

describe.skipIf(!hasDb)("catalog fallbacks (DB)", () => {
  beforeAll(async () => {
    await prisma.market.upsert({
      where: { code: market },
      update: {},
      create: { code: market, name: "Test", defaultLocale: "en-US", isActive: true },
    });
    await seedStore("shoe-palace", "Shoe Palace", { offers: 3 });
    await seedStore("shoebox", "Shoebox", { offers: 1 });
    await seedStore("empty-co", "Empty Co", { offers: 0 });
    await seedStore("gone-co", "Gone Co", { offers: 2, active: false });
  });

  afterAll(async () => {
    await prisma.offer.deleteMany({ where: { merchantId: { in: merchantIds } } });
    await prisma.merchant.deleteMany({ where: { id: { in: merchantIds } } });
    await prisma.market.deleteMany({ where: { code: market } });
    await prisma.$disconnect();
  });

  it("listFallbackStores returns only active stores with live offers, most offers first", async () => {
    const stores = await listFallbackStores({ market });
    expect(stores.map((s) => s.slug)).toEqual(["shoe-palace", "shoebox"]);
  });

  it("listFallbackStores excludes the current store and respects limit", async () => {
    expect((await listFallbackStores({ market, excludeSlug: "shoe-palace" })).map((s) => s.slug)).toEqual([
      "shoebox",
    ]);
    expect(await listFallbackStores({ market, limit: 1 })).toHaveLength(1);
  });

  it("findSimilarStores matches on name tokens", async () => {
    const stores = await findSimilarStores({ market, q: "shoe palace sale" });
    expect(stores[0]?.slug).toBe("shoe-palace");
    expect(stores.map((s) => s.slug)).not.toContain("empty-co");
  });

  it("findSimilarStores returns empty when nothing is similar", async () => {
    expect(await findSimilarStores({ market, q: "zzzqqq" })).toEqual([]);
  });
});
