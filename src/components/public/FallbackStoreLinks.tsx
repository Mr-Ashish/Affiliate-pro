import Link from "next/link";
import type { FallbackStore } from "@/lib/catalog/fallbacks";
import { marketPath } from "@/lib/market/path";

export function FallbackStoreLinks({
  heading,
  stores,
}: {
  heading: string;
  stores: Pick<FallbackStore, "id" | "market" | "slug" | "name" | "offerCount">[];
}) {
  if (stores.length === 0) return null;
  return (
    <section aria-label={heading}>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-on-surface-variant">{heading}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {stores.map((store) => (
          <li key={store.id}>
            <Link
              href={marketPath(store.market, `/store/${store.slug}`)}
              className="flex items-center justify-between rounded-lg border border-outline-variant/60 bg-white px-4 py-3 hover:border-primary"
            >
              <span className="font-semibold text-on-surface">{store.name}</span>
              <span className="text-xs text-on-surface-variant">
                {store.offerCount} {store.offerCount === 1 ? "offer" : "offers"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
