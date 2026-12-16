"use client";

import { useRouter } from "next/navigation";
import { usePathname, useSearchParams } from "next/navigation";

export function useRouteQuery() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  function write(params: URLSearchParams, mode: "push" | "replace" = "push") {
    const query = params.toString();
    const href = query ? `${pathname}?${query}` : pathname;
    if (mode === "replace") router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  }

  return { search, write };
}
