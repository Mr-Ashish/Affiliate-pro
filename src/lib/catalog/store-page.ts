import { cache } from "react";
import { getMerchantBySlug } from "@/lib/catalog/merchants";
import { listActiveOffersForMerchantId } from "@/lib/catalog/offers";
import type { Merchant, Offer } from "@prisma/client";

export type StorePageData =
  | { kind: "active"; merchant: Merchant; offers: Offer[] }
  | { kind: "inactive"; merchant: Merchant };

async function loadStorePageData(
  market: string,
  slug: string,
  nowMs?: number,
): Promise<StorePageData | null> {
  const merchant = await getMerchantBySlug({ market, slug });

  if (!merchant) return null;
  if (!merchant.isActive) return { kind: "inactive", merchant };

  const offers = await listActiveOffersForMerchantId({
    merchantId: merchant.id,
    market,
    now: nowMs != null ? new Date(nowMs) : undefined,
  });

  return { kind: "active", merchant, offers };
}

const getStorePageDataCached = cache(loadStorePageData);

/**
 * Load public store page data for an active merchant.
 * Request-deduped via React.cache so generateMetadata + page share one load.
 * Returns null when the merchant is unknown (caller should 404); inactive
 * merchants come back as `kind: "inactive"` without offers.
 */
export function getStorePageData(params: {
  market: string;
  slug: string;
  now?: Date;
}): Promise<StorePageData | null> {
  return getStorePageDataCached(
    params.market,
    params.slug,
    params.now?.getTime(),
  );
}

export function storePageTitle(merchantName: string): string {
  return `${merchantName} Coupons & Promo Codes`;
}
