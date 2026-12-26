"use client";

import { useSearchParams } from "next/navigation";
import { MaterialIcon } from "@/components/public/MaterialIcon";

/** Shown after /go sends a shopper here because the offer they clicked has ended. */
export function ExpiredNotice({ message }: { message: string }) {
  const params = useSearchParams();
  if (params.get("expired") !== "1") return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <MaterialIcon name="info" size={18} />
      {message}
    </p>
  );
}
