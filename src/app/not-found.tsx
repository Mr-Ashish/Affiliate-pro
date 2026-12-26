"use client";

import { usePathname } from "next/navigation";
import { EmptyState } from "@/components/public/EmptyState";
import { SITE_NAME } from "@/lib/brand";
import { DEFAULT_MARKET, marketPath, parseMarketParam } from "@/lib/market/path";
import { slugToSearchQuery } from "@/lib/ui/empty-copy";

export default function NotFound() {
  const pathname = usePathname() ?? "";
  const market = parseMarketParam(pathname.split("/")[1] ?? "") ?? DEFAULT_MARKET;
  const storeSlug = pathname.match(/\/store\/([^/]+)/)?.[1];
  const query = storeSlug ? slugToSearchQuery(storeSlug) : "";

  return (
    <main className="px-4">
      <p className="pt-10 text-center text-lg font-extrabold text-primary">{SITE_NAME}</p>
      {storeSlug ? (
        <EmptyState
          size="page"
          icon="storefront"
          title="We couldn't find that store"
          description={query ? `We don't list a store called “${query}” yet.` : undefined}
          actions={[
            ...(query
              ? [{ label: `Search for “${query}”`, href: marketPath(market, `/stores?q=${encodeURIComponent(query)}`) }]
              : []),
            { label: "Browse all stores", href: marketPath(market, "/stores") },
          ]}
        />
      ) : (
        <EmptyState
          size="page"
          title="This page doesn't exist"
          description="The link may be old or mistyped. Here's where to find today's savings."
          actions={[
            { label: "See today's deals", href: marketPath(market, "/deals") },
            { label: "Go to homepage", href: marketPath(market) },
          ]}
        />
      )}
    </main>
  );
}
