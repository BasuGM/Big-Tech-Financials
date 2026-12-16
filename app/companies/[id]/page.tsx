import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Explorer } from "@/components/explorer/Explorer";
import { PageFallback } from "@/components/layout/ui-bits";
import { companyIds, getCompany } from "@/lib/data/selectors";

export function generateStaticParams() {
  return companyIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const company = getCompany(id);
  return { title: company?.name ?? "Company" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getCompany(id)) notFound();
  return (
    <Suspense fallback={<PageFallback />}>
      <Explorer id={id} />
    </Suspense>
  );
}
