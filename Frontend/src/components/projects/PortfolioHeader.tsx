"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useQuipVisibility } from "@/components/quip/QuipVisibility";

const resumeUrl = process.env.NEXT_PUBLIC_RESUME_URL;
const calendarUrl = process.env.NEXT_PUBLIC_CAL_URL;
const mailUrl = process.env.NEXT_PUBLIC_MAIL_URL;

export function PortfolioHeader({ onHome }: { onHome?: () => void }) {
  const { visible, setVisible } = useQuipVisibility();
  return (
    <header className="relative z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
        <Link
          href="/"
          onClick={onHome ? (event) => { event.preventDefault(); onHome(); } : undefined}
          className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          data-quip-anchor="home"
          aria-label="Go to homepage"
        >
          <span aria-hidden="true" className="text-[1.75rem] font-semibold leading-none tracking-[-0.1em] text-foreground">
            N<span className="text-primary">.</span>
          </span>
          <span aria-hidden="true" className="hidden whitespace-nowrap border-l border-border pl-3 text-xs font-medium tracking-[0.01em] text-muted-foreground md:block">
            just a cool headed techy
          </span>
        </Link>
        <nav aria-label="Portfolio" className="flex items-center gap-1 sm:gap-3">
          {visible === false && (
            <button type="button" data-quip-show onClick={() => {
              setVisible(true);
              requestAnimationFrame(() => (document.querySelector<HTMLButtonElement>("[data-quip-trigger]") ?? document.querySelector<HTMLButtonElement>("[aria-label='Hide the guide']"))?.focus());
            }} className="rounded-lg px-2 py-2 text-xs font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:px-3 sm:text-sm">
              Show guide
            </button>
          )}
          <Link href="/projects" className="rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:px-3">
            Work
          </Link>
          {mailUrl && (
            <a href={mailUrl} className="rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:px-3">Contact</a>
          )}
          {resumeUrl && (
            <a href={resumeUrl} target="_blank" rel="noopener noreferrer" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:inline-flex">
              Résumé
            </a>
          )}
          {calendarUrl && (
            <a href={calendarUrl} target="_blank" rel="noopener noreferrer" className="hidden rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:inline-flex">
              Book a call
            </a>
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
