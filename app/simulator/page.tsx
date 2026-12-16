import { Suspense } from "react";
import type { Metadata } from "next";
import { SimulatorView } from "@/components/simulator/SimulatorView";
import { PageFallback } from "@/components/layout/ui-bits";

export const metadata: Metadata = { title: "Simulator" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SimulatorView />
    </Suspense>
  );
}
