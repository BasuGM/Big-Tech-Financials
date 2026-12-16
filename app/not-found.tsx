import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell py-24">
      <p className="meta">Missing page</p>
      <h1 className="page-title mt-3">That page is not in this reference.</h1>
      <p className="lead mt-4 max-w-xl">The company or section in the address is not part of the included dataset.</p>
      <Link href="/companies/" className="mt-8 inline-flex h-11 items-center rounded-full bg-primary px-6 text-[15px] font-bold text-white">
        Browse companies
      </Link>
    </div>
  );
}
