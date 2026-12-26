type HomeOffer = { clickCount: number };

export type HomeSection<T> = { heading: string; offers: T[] };

/**
 * Decide which home modules render so the page never shows an empty block:
 * featured → latest, trending without clicks → newest offers.
 */
export function pickHomeModules<T extends HomeOffer>(input: {
  featured: T[];
  recent: T[];
  exclusive: T[];
  trending: T[];
}) {
  const top: HomeSection<T> | null =
    input.featured.length > 0
      ? { heading: "Featured coupons", offers: input.featured }
      : input.recent.length > 0
        ? { heading: "Latest coupons", offers: input.recent }
        : null;

  const hasClicks = input.trending.some((offer) => offer.clickCount > 0);
  const trending: HomeSection<T> | null = hasClicks
    ? { heading: "Trending offers", offers: input.trending }
    : input.recent.length > 0
      ? { heading: "New today", offers: input.recent }
      : null;

  return {
    top,
    showExclusive: input.exclusive.length > 0,
    trending,
    catalogEmpty: top === null && trending === null && input.exclusive.length === 0,
  };
}
