import { Suspense } from "react";
import type { Metadata } from "next";
import { CompareView } from "@/components/compare/CompareView";
import { PageFallback } from "@/components/layout/ui-bits";

export const metadata: Metadata = { title: "Compare" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <CompareView />
    </Suspense>
  );
}
