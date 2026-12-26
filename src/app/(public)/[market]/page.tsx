import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { BannerCarousel, type BannerSlide } from "@/components/public/BannerCarousel";
import { DealCard } from "@/components/public/DealCard";
import {
  ExclusiveCodesList,
  type ListOffer,
} from "@/components/public/ExclusiveCodesList";
import { MaterialIcon } from "@/components/public/MaterialIcon";
import { SavingsTipsSection } from "@/components/public/SavingsTipsSection";
import { TrendingDealsList } from "@/components/public/TrendingDealsList";
import { listActiveBanners } from "@/lib/catalog/banners";
import { bannerHref } from "@/lib/catalog/offer-display";
import {
  listExclusiveOffers,
  listFeaturedOffers,
  listRecentOffers,
  listTrendingOffers,
} from "@/lib/catalog/offers";
import { catalogOrEmpty } from "@/lib/db-prerender";
import { listPublishedPosts } from "@/lib/editorial/posts";
import { toDealCardViewModel } from "@/lib/ui/view-models";
import { marketPath, parseMarketParam } from "@/lib/market/path";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/public/EmptyState";
import { pickHomeModules } from "@/lib/ui/home-modules";
export const revalidate = 120;

const FEATURED_SUBTITLE =
  "Top-performing coupon codes tested and approved by our shopping editors today.";

function mapBannersToSlides(
  banners: Awaited<ReturnType<typeof listActiveBanners>>,
  market: string,
): BannerSlide[] {
  return banners.map((banner) => {
    const href = bannerHref({
      linkType: banner.linkType as "offer" | "store",
      offerId: banner.offerId,
      merchantSlug: banner.merchant?.slug ?? null,
      market,
    });
    const goHref =
      banner.linkType === "offer" && banner.offer ? `/go/${banner.offer.id}` : null;
    return {
      id: banner.id,
      title: banner.title,
      subtitle: banner.subtitle,
      imageUrl: banner.imageUrl,
      ctaLabel: banner.ctaLabel,
      isSponsored: banner.isSponsored,
      isExclusive: banner.offer?.isExclusive ?? false,
      href: goHref ? null : href,
      code: banner.offer?.code ?? null,
      goHref,
    };
  });
}

type OfferWithMerchant = Awaited<ReturnType<typeof listExclusiveOffers>>[number];

function mapOfferToListOffer(offer: OfferWithMerchant): ListOffer {
  const vm = toDealCardViewModel(offer, offer.merchant);
  return {
    id: offer.id,
    title: offer.title,
    code: offer.code ?? null,
    goHref: `/go/${offer.id}`,
    discountLabel: vm.discountLabel,
    verifiedAt: vm.verifiedAt,
    merchantName: offer.merchant.name,
    merchantLogoUrl: offer.merchant.logoUrl ?? null,
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ market: string }>;
}) {
  const market = parseMarketParam((await params).market);
  if (!market) notFound();

  const [featured, recent, exclusive, trending, posts, banners] = await Promise.all([
    catalogOrEmpty(() => listFeaturedOffers({ market, limit: 3 }), []),
    catalogOrEmpty(() => listRecentOffers({ market, limit: 6 }), []),
    catalogOrEmpty(() => listExclusiveOffers({ market, limit: 5 }), []),
    catalogOrEmpty(() => listTrendingOffers({ market, limit: 5 }), []),
    catalogOrEmpty(() => listPublishedPosts({ limit: 4 }), []),
    catalogOrEmpty(() => listActiveBanners({ market }), []),
  ]);

  const modules = pickHomeModules({ featured, recent, exclusive, trending });
  const isFeatured = featured.length > 0;
  const featuredCards = (modules.top?.offers ?? [])
    .slice(0, isFeatured ? 3 : 6)
    .map((offer) => toDealCardViewModel(offer, offer.merchant));
  const exclusiveList = exclusive.map(mapOfferToListOffer);
  const trendingList = (modules.trending?.offers ?? []).slice(0, 5).map(mapOfferToListOffer);
  const bannerSlides = mapBannersToSlides(banners, market);

  return (
    <main>
      <Container className="space-y-10 py-10 md:py-14">
        <BannerCarousel slides={bannerSlides} />

        {featuredCards.length > 0 ? (
          <section aria-labelledby="featured-heading">
            <div className="mb-4 flex flex-col gap-2 border-b border-[#E2E8F0] pb-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <MaterialIcon name="verified" filled size={26} className="text-[#059669]" />
                  <h2
                    id="featured-heading"
                    className="font-display text-xl font-bold text-[#0F172A] md:text-2xl"
                  >
                    {isFeatured ? "Top Verified Coupons & Promo Codes" : "Latest coupons"}
                  </h2>
                </div>
                <p className="mt-0.5 text-sm text-[#64748B]">
                  {isFeatured ? FEATURED_SUBTITLE : "The newest codes and deals added to the site."}
                </p>
              </div>
              <Link
                href={marketPath(market, "/deals")}
                className="inline-flex items-center gap-1 self-start text-[13px] font-bold text-[#047857] hover:text-[#065F46] hover:underline sm:self-auto"
              >
                View all
                <MaterialIcon name="arrow_forward" size={16} />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCards.map((deal) => (
                <DealCard key={deal.id} deal={deal} />
              ))}
            </div>
          </section>
        ) : null}

        {modules.catalogEmpty ? (
          <EmptyState
            icon="sell"
            title="Fresh coupons are on the way"
            description="We're adding new codes and deals for this region. Check back soon."
            actions={[
              { label: "Browse stores", href: marketPath(market, "/stores") },
              { label: "Read savings guides", href: marketPath(market, "/blog") },
            ]}
          />
        ) : (
          <div className={modules.showExclusive ? "grid gap-6 lg:grid-cols-2" : "grid gap-6"}>
            {modules.showExclusive ? <ExclusiveCodesList offers={exclusiveList} /> : null}
            {modules.trending ? (
              <TrendingDealsList
                market={market}
                offers={trendingList}
                heading={modules.trending.heading}
              />
            ) : null}
          </div>
        )}

        <SavingsTipsSection market={market} posts={posts} />
      </Container>
    </main>
  );
}
