import { Suspense } from "react";
import type { Metadata } from "next";
import { Directory } from "@/components/companies/Directory";
import { PageFallback } from "@/components/layout/ui-bits";

export const metadata: Metadata = { title: "Companies" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Directory />
    </Suspense>
  );
}
