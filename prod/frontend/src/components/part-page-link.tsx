import Link from "next/link";
import type { ReactNode } from "react";

const EMPTY_PART_ID = "00000000-0000-0000-0000-000000000000";

export function getPartPageHref(
  partId?: string | null,
  searchParams?: Record<string, string | null | undefined>
) {
  const id = partId?.trim();
  if (!id || id === EMPTY_PART_ID || id === "0") return null;

  const params = new URLSearchParams();
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value) params.set(key, value);
    }
  }

  const query = params.toString();
  return query ? `/directories/parts/${id}/history?${query}` : `/directories/parts/${id}/history`;
}

export function PartPageLink({
  partId,
  searchParams,
  children,
  className = "font-medium text-primary hover:underline",
}: {
  partId?: string | null;
  searchParams?: Record<string, string | null | undefined>;
  children: ReactNode;
  className?: string;
}) {
  const href = getPartPageHref(partId, searchParams);
  if (!href) return <>{children}</>;

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
