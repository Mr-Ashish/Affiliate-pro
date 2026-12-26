import { NextRequest, NextResponse } from "next/server";
import {
  recordOutboundClick,
  resolveDeadOfferFallback,
  resolveOutboundRedirect,
} from "@/lib/catalog/go";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * GET /go/[id] — tracked affiliate outbound.
 * Money path: log click_events, increment click_count, 302 to DB affiliateUrl only.
 * Dead/unknown offers 302 to an internal store or deals page without logging a click.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const resolved = await resolveOutboundRedirect(id);

  if (!resolved) {
    return new NextResponse(null, {
      status: 302,
      headers: {
        Location: await resolveDeadOfferFallback(id),
        "Cache-Control": "no-store",
      },
    });
  }

  const src = request.nextUrl.searchParams.get("src");
  const meta = src ? { src } : null;

  await recordOutboundClick({
    offerId: id,
    referrer: request.headers.get("referer"),
    meta,
  });

  const response = NextResponse.redirect(resolved.url, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
