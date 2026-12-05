import { AwinClient } from "@/lib/sources/awin/client";
import { mapAwinPromotions } from "@/lib/sources/awin/map-promotion";
import type { MapResult } from "@/lib/ingest/types";

export async function pullAwinPromotions(): Promise<{
  incomplete: boolean;
  results: MapResult[];
}> {
  const token = process.env.AWIN_API_TOKEN?.trim();
  const publisherId = process.env.AWIN_PUBLISHER_ID?.trim();
  if (!token || !publisherId) {
    throw new Error("Set AWIN_API_TOKEN and AWIN_PUBLISHER_ID in .env.networks");
  }

  const client = new AwinClient({ token, publisherId });
  const programmes = await client.listJoinedProgrammes();
  const byId = new Map(programmes.map((programme) => [programme.id, programme]));
  const pulled = await client.listAllPromotions();
  const results = pulled.promotions.flatMap((promotion) =>
    mapAwinPromotions(promotion, byId.get(promotion.advertiser.id) ?? null),
  );
  return { incomplete: pulled.incomplete, results };
}
