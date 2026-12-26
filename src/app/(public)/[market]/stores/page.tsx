import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Card } from "@/components/ui/Card";
import { MaterialIcon } from "@/components/public/MaterialIcon";
import { MerchantAvatar } from "@/components/public/MerchantAvatar";
import { listDirectoryMerchants } from "@/lib/catalog/merchants";
import { marketPath, parseMarketParam } from "@/lib/market/path";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { EmptyState } from "@/components/public/EmptyState";
import { FallbackStoreLinks } from "@/components/public/FallbackStoreLinks";
import { findSimilarStores, listFallbackStores } from "@/lib/catalog/fallbacks";
import { catalogOrEmpty } from "@/lib/db-prerender";
/** Must be a numeric literal for Next.js (see PUBLIC_PAGE_REVALIDATE_SECONDS). */
export const revalidate = 120;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const { q } = await searchParams;
  return q?.trim() ? { title: "Stores", robots: { index: false, follow: true } } : { title: "Stores" };
}

export default async function StoresPage({
  params,
  searchParams,
}: {
  params: Promise<{ market: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const market = parseMarketParam((await params).market);
  if (!market) notFound();
  const { q } = await searchParams;
  const needle = (q ?? "").trim();
  const merchants = await listDirectoryMerchants({
    market,
    q: needle || undefined,
  });
  const suggestions =
    merchants.length > 0
      ? []
      : await catalogOrEmpty(async () => {
          const similar = needle ? await findSimilarStores({ market, q: needle }) : [];
          return similar.length > 0 ? similar : listFallbackStores({ market });
        }, []);

  return (
    <main>
      <Container className="space-y-10 py-10">
        <div>
          <h1 className="text-3xl font-bold text-on-surface md:text-4xl">Stores</h1>
          <p className="mt-1 text-on-surface-variant">
            Browse stores and their latest coupons.
            {needle ? (
              <>
                {" "}
                Results for <strong>{q}</strong>.
              </>
            ) : null}
          </p>
        </div>

        {merchants.length === 0 ? (
          <EmptyState
            icon="storefront"
            title={needle ? `No stores match “${needle}”` : "Stores are on the way"}
            description={
              needle
                ? "Check the spelling or try a shorter name."
                : "We're adding stores for this region. Check back soon."
            }
            actions={
              needle
                ? [
                    { label: "Clear search", href: marketPath(market, "/stores") },
                    { label: "See today's deals", href: marketPath(market, "/deals") },
                  ]
                : [{ label: "Read savings guides", href: marketPath(market, "/blog") }]
            }
          >
            <FallbackStoreLinks heading="Popular stores" stores={suggestions} />
          </EmptyState>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {merchants.map((m) => (
              <li key={m.id}>
                <Link href={marketPath(market, `/store/${m.slug}`)}>
                  <Card hover className="flex items-center gap-4 rounded-2xl p-4">
                    <MerchantAvatar name={m.name} logoUrl={m.logoUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-on-surface">{m.name}</p>
                      <p className="text-sm font-semibold text-primary-deep">
                        {m.offerCount} {m.offerCount === 1 ? "offer" : "offers"}
                      </p>
                    </div>
                    <MaterialIcon name="chevron_right" size={20} className="text-on-surface-variant" />
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </main>
  );
}
