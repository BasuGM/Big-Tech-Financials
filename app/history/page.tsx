import { Suspense } from "react";
import type { Metadata } from "next";
import { HistoryView } from "@/components/history/HistoryView";
import { PageFallback } from "@/components/layout/ui-bits";

export const metadata: Metadata = { title: "History" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <HistoryView />
    </Suspense>
  );
}
