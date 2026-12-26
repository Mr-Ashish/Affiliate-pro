import { listPopularMerchants } from "@/lib/catalog/merchants";

export type FallbackStore = Awaited<ReturnType<typeof listPopularMerchants>>[number];

/** Active, in-market stores that have at least one live offer, most offers first. */
export async function listFallbackStores(params: {
  market: string;
  excludeSlug?: string;
  limit?: number;
}): Promise<FallbackStore[]> {
  const limit = params.limit ?? 6;
  const rows = await listPopularMerchants({ market: params.market, limit: limit + 1 });
  return rows
    .filter((row) => row.offerCount > 0 && row.slug !== params.excludeSlug)
    .slice(0, limit);
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
}

/** In-market stores with live offers whose name or slug shares a word with `q`. */
export async function findSimilarStores(params: {
  market: string;
  q: string;
  limit?: number;
}): Promise<FallbackStore[]> {
  const queryTokens = tokens(params.q);
  if (queryTokens.length === 0) return [];
  const candidates = await listFallbackStores({ market: params.market, limit: 200 });
  return candidates
    .map((store) => {
      const haystack = `${store.name} ${store.slug}`.toLowerCase();
      const score = queryTokens.filter((token) => haystack.includes(token)).length;
      return { store, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, params.limit ?? 6)
    .map((row) => row.store);
}
