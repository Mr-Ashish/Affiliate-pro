import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { Card } from "@/components/ui/Card";
import { MerchantHero } from "@/components/public/MerchantHero";
import { StoreOfferBoard, type StoreOfferItem } from "@/components/public/StoreOfferBoard";
import { getStorePageData, storePageTitle } from "@/lib/catalog/store-page";
import { channelLabel, storeTrustStats } from "@/lib/catalog/offer-display";
import { offerBadges, offerCtaLabel } from "@/lib/ui/view-models";
import { listActiveMerchants } from "@/lib/catalog/merchants";
import { catalogOrEmpty } from "@/lib/db-prerender";
import { listPublishedPostsForMerchant } from "@/lib/editorial/posts";
import { prisma } from "@/lib/db";
import { SITE_NAME } from "@/lib/brand";
import { listCategoryLinksForOffers } from "@/lib/catalog/categories";
import { marketPath, parseMarketParam } from "@/lib/market/path";
import { Suspense } from "react";
import { EmptyState } from "@/components/public/EmptyState";
import { ExpiredNotice } from "@/components/public/ExpiredNotice";
import { FallbackStoreLinks } from "@/components/public/FallbackStoreLinks";
import { listFallbackStores } from "@/lib/catalog/fallbacks";

export const revalidate = 120;

type Props = {
  params: Promise<{ market: string; slug: string }>;
};

export async function generateStaticParams() {
  const merchants = await catalogOrEmpty(
    () => listActiveMerchants({ market: "US", limit: 200 }),
    [],
  );
  return merchants.map((m) => ({ market: "us", slug: m.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market: segment, slug } = await params;
  const market = parseMarketParam(segment);
  if (!market) return { title: "Store not found" };
  const data = await getStorePageData({ market, slug });
  if (!data) return { title: "Store not found" };
  const hasOffers = data.kind === "active" && data.offers.length > 0;
  return {
    title: storePageTitle(data.merchant.name),
    description: data.merchant.description ?? undefined,
    ...(hasOffers ? {} : { robots: { index: false, follow: true } }),
  };
}

async function StoreWithoutOffers({
  market,
  merchant,
  inactive,
}: {
  market: string;
  merchant: { name: string; slug: string; siteUrl: string };
  inactive: boolean;
}) {
  const stores = await catalogOrEmpty(
    () => listFallbackStores({ market, excludeSlug: merchant.slug }),
    [],
  );
  return (
    <main>
      <Container className="space-y-6 py-8 md:py-10">
        <Suspense fallback={null}>
          <ExpiredNotice message="That offer has ended." />
        </Suspense>
        <EmptyState
          size="page"
          icon={inactive ? "storefront" : "sell"}
          title={inactive ? `We're not featuring ${merchant.name} right now` : `No working ${merchant.name} codes right now`}
          description={
            inactive
              ? "We don't have offers for this store at the moment. Check out these stores instead."
              : "We check for new offers every day. In the meantime, you can shop the store directly or browse other stores."
          }
          actions={[
            inactive
              ? { label: "Browse all stores", href: marketPath(market, "/stores") }
              : { label: `Visit ${merchant.name}`, href: merchant.siteUrl, external: true },
            { label: "See today's deals", href: marketPath(market, "/deals") },
          ]}
        >
          <FallbackStoreLinks heading="Stores with offers today" stores={stores} />
        </EmptyState>
      </Container>
    </main>
  );
}

function formatWhen(value: Date | null): string | null {
  if (!value) return null;
  return value.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function scheduleLabel(startsAt: Date | null, endsAt: Date | null): string | null {
  const end = formatWhen(endsAt);
  if (end) return `Ends ${end}`;
  return startsAt ? "Ongoing" : null;
}

export default async function StorePage({ params }: Props) {
  const { market: segment, slug } = await params;
  const market = parseMarketParam(segment);
  if (!market) notFound();
  const data = await getStorePageData({ market, slug });
  if (!data) notFound();

  if (data.kind === "inactive" || data.offers.length === 0) {
    return <StoreWithoutOffers market={market} merchant={data.merchant} inactive={data.kind === "inactive"} />;
  }

  const { merchant, offers } = data;
  const [guides, editor] = await Promise.all([
    catalogOrEmpty(() => listPublishedPostsForMerchant(merchant.id, 3), []),
    catalogOrEmpty(() => prisma.author.findUnique({ where: { slug: "editors" } }), null),
  ]);
  const trust = storeTrustStats(offers, new Date());
  const categoryLinks = await catalogOrEmpty(
    () => listCategoryLinksForOffers(offers.map((offer) => offer.id)),
    [],
  );
  const categoriesByOffer = new Map<string, { name: string; href: string }[]>();
  for (const link of categoryLinks) {
    const list = categoriesByOffer.get(link.offerId) ?? [];
    list.push({
      name: link.category.name,
      href: marketPath(market, `/category/${link.category.slug}`),
    });
    categoriesByOffer.set(link.offerId, list);
  }
  const items: StoreOfferItem[] = offers.map((offer) => ({
    id: offer.id,
    title: offer.title,
    description: offer.description,
    discountLabel: offer.discountLabel,
    terms: offer.terms,
    code: offer.code,
    goHref: `/go/${offer.id}`,
    ctaLabel: offerCtaLabel(offer.code),
    badges: offerBadges(offer).filter((badge) => badge.label !== "Featured"),
    verifiedLabel: formatWhen(offer.verifiedAt),
    scheduleLabel: scheduleLabel(offer.startsAt, offer.endsAt),
    usedCount: offer.clickCount,
    channelLabel: channelLabel(offer.channel),
    isFeatured: offer.isFeatured,
    categories: categoriesByOffer.get(offer.id) ?? [],
  }));

  return (
    <main>
      <Container className="space-y-8 py-8 md:py-10">
        <nav aria-label="Breadcrumb" className="text-sm text-on-surface-variant">
          <ol className="flex flex-wrap items-center gap-1">
            <li><Link href={marketPath(market)} className="hover:text-primary">Home</Link></li>
            <li aria-hidden>/</li>
            <li><Link href={marketPath(market, "/stores")} className="hover:text-primary">Stores</Link></li>
            <li aria-hidden>/</li>
            <li className="font-medium text-on-surface">{merchant.name}</li>
          </ol>
        </nav>
        <Suspense fallback={null}>
          <ExpiredNotice message="That offer has ended. Here are the latest working offers for this store." />
        </Suspense>
        <MerchantHero
          name={merchant.name}
          description={merchant.description}
          siteUrl={merchant.siteUrl}
          logoUrl={merchant.logoUrl}
          activeOfferCount={offers.length}
        />
        <ul className="grid gap-3 sm:grid-cols-3">
          <li className="rounded-xl border border-outline-variant/60 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Active</p>
            <p className="text-2xl font-bold text-[#059669]">{trust.activeCount}</p>
          </li>
          <li className="rounded-xl border border-outline-variant/60 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Added today</p>
            <p className="text-2xl font-bold">{trust.addedToday}</p>
          </li>
          <li className="rounded-xl border border-outline-variant/60 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Last verified</p>
            <p className="text-lg font-bold">{formatWhen(trust.lastVerified) ?? "—"}</p>
          </li>
        </ul>
        {editor ? (
          <p className="text-sm text-on-surface-variant">Curated by {editor.name}</p>
        ) : null}
        <p className="text-sm text-on-surface-variant">Cashback is coming soon.</p>
        <StoreOfferBoard offers={items} />
        {guides.length > 0 ? (
          <section aria-labelledby="guides-heading">
            <h2 id="guides-heading" className="mb-4 text-xl font-bold">Guides</h2>
            <ul className="space-y-2">
              {guides.map((post) => (
                <li key={post.id}>
                  <Link href={marketPath(market, `/blog/${post.slug}`)} className="text-primary hover:underline">{post.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <Card className="p-5">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-on-surface-variant">
            About {merchant.name}
          </h2>
          <p className="text-sm text-on-surface-variant">
            {merchant.description ?? `Find the latest coupons and deals for ${merchant.name} on ${SITE_NAME}.`}
          </p>
        </Card>
      </Container>
    </main>
  );
}
