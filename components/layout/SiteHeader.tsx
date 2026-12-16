"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { Wordmark } from "@/components/layout/Wordmark";
import { primaryNav } from "@/lib/routing/nav";

function active(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md">
      <div className="shell flex h-16 items-center justify-between gap-4 md:h-[72px]">
        <Link href="/" className="shrink-0">
          <Wordmark className="h-[22px] w-auto" />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {primaryNav.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-full px-4 py-2 text-[15px] transition-colors duration-200 ${
                active(pathname, link.href) ? "bg-secondary font-bold text-heading" : "text-body hover:bg-surface"
              }`}
              aria-current={active(pathname, link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            className="inline-flex size-11 items-center justify-center rounded-full text-heading hover:bg-surface md:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent side="right" className="w-[min(100%,20rem)] border-line bg-white p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <nav className="flex flex-col gap-2 px-6 pt-16" aria-label="Mobile">
              <Link href="/" onClick={() => setOpen(false)} className="rounded-full px-4 py-3 text-base hover:bg-surface">
                Home
              </Link>
              {primaryNav.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-full px-4 py-3 text-base hover:bg-surface"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}