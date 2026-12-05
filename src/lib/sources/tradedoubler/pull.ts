import { TradeDoublerClient } from "@/lib/sources/tradedoubler/client";
import { mapTradeDoublerVoucher } from "@/lib/sources/tradedoubler/map-voucher";
import type { MapResult } from "@/lib/ingest/types";

export async function pullTradeDoublerVouchers(): Promise<{
  incomplete: boolean;
  results: MapResult[];
}> {
  const token = process.env.TRADEDOUBLER_VOUCHERS_TOKEN?.trim();
  if (!token) {
    throw new Error("Set TRADEDOUBLER_VOUCHERS_TOKEN in .env.networks");
  }

  const client = new TradeDoublerClient({ token });
  const pulled = await client.listAllVouchers();
  const results = pulled.vouchers.map(mapTradeDoublerVoucher);
  return { incomplete: pulled.incomplete, results };
}
