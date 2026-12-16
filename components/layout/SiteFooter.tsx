import Link from "next/link";
import { coverage } from "@/lib/data/selectors";
import { dataset } from "@/lib/data/load";
import { formatPeriodEnd } from "@/lib/finance/format";
import { Wordmark } from "@/components/layout/Wordmark";
import { primaryNav } from "@/lib/routing/nav";

export function SiteFooter() {
  const stats = coverage();
  const repository = process.env.NEXT_PUBLIC_REPOSITORY_URL;
  let repositoryUrl: string | null = null;
  if (repository) {
    try {
      const url = new URL(repository);
      if (url.protocol === "https:" || url.protocol === "http:") repositoryUrl = url.toString();
    } catch {
      repositoryUrl = null;
    }
  }

  return (
    <footer className="mt-8 bg-surface">
      <div className="shell grid gap-10 py-16 md:grid-cols-12 md:py-20">
        <div className="md:col-span-5">
          <Wordmark className="h-6 w-auto" />
          <p className="mt-4 max-w-md text-sm leading-6 text-body">
            Educational reference only. Figures come from the included historical dataset. They are not investment
            advice, a forecast, or a claim about the latest published financials.
          </p>
        </div>
        <div className="md:col-span-3">
          <p className="text-sm font-bold text-heading">Explore</p>
          <ul className="mt-4 space-y-2">
            <li>
              <Link href="/" className="text-sm text-body hover:text-primary">
                Home
              </Link>
            </li>
            {primaryNav.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-body hover:text-primary">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="md:col-span-4">
          <p className="text-sm font-bold text-heading">This dataset</p>
          <p className="meta mt-4">
            {stats.companies} companies · {stats.annualRecords} annual records · compiled{" "}
            {formatPeriodEnd(stats.compiledOn)}
          </p>
          <p className="meta mt-2">{dataset.scope.description}</p>
          <p className="mt-4">
            <Link href="/learn/#methodology" className="text-sm text-primary">
              Sources and methodology
            </Link>
          </p>
          {repositoryUrl ? (
            <p className="mt-3">
              <a href={repositoryUrl} className="text-sm text-primary" rel="noreferrer">
                Repository
              </a>
            </p>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
