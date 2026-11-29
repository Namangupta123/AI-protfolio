"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useQuipVisibility } from "@/components/quip/QuipVisibility";
import { OPEN_GUIDE_CHAT_EVENT } from "@/lib/guide-events";

const resumeUrl = process.env.NEXT_PUBLIC_RESUME_URL;
const calendarUrl = process.env.NEXT_PUBLIC_CAL_URL;
const mailUrl = process.env.NEXT_PUBLIC_MAIL_URL;

export function PortfolioHeader({ onHome, onAsk }: { onHome?: () => void; onAsk?: () => void }) {
  const { visible, setVisible } = useQuipVisibility();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeAtDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    closeAtDesktop();
    desktop.addEventListener("change", closeAtDesktop);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus());

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
      if (event.key !== "Tab" || !menuRef.current) return;
      const controls = [...menuRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      desktop.removeEventListener("change", closeAtDesktop);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function showGuide() {
    setVisible(true);
    setMenuOpen(false);
    requestAnimationFrame(() => (document.querySelector<HTMLButtonElement>("[data-quip-trigger]") ?? document.querySelector<HTMLButtonElement>("[aria-label='Hide the guide']"))?.focus());
  }

  function askGuide() {
    setMenuOpen(false);
    if (onAsk) onAsk();
    else window.dispatchEvent(new Event(OPEN_GUIDE_CHAT_EVENT));
  }

  function goHome(event: React.MouseEvent<HTMLAnchorElement>) {
    setMenuOpen(false);
    if (onHome) {
      event.preventDefault();
      onHome();
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl md:relative">
        <div className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <Link href="/" onClick={goHome} className="inline-flex min-h-11 shrink-0 items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" data-quip-anchor="home" aria-label="Go to homepage">
            <span aria-hidden="true" className="text-[1.75rem] font-semibold leading-none tracking-[-0.1em] text-foreground">N<span className="text-primary">.</span></span>
          </Link>

          <nav aria-label="Portfolio" className="hidden items-center gap-3 md:flex">
            {visible === false && <button type="button" data-quip-show onClick={showGuide} className="rounded-lg px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Show guide</button>}
            <Link href="/projects" className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Work</Link>
            {resumeUrl && <a href={resumeUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Résumé</a>}
            {mailUrl && <a href={mailUrl} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Contact</a>}
            {calendarUrl && <a href={calendarUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Book a call</a>}
            <ThemeToggle />
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <button type="button" data-mobile-ask onClick={askGuide} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Ask</button>
            <button ref={menuButtonRef} data-mobile-menu-trigger type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} aria-controls={menuOpen ? "mobile-portfolio-menu" : undefined} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><Menu className="h-5 w-5" aria-hidden="true" /></button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div ref={menuRef} id="mobile-portfolio-menu" role="dialog" aria-modal="true" aria-label="Navigation menu" className="fixed inset-0 z-[80] flex flex-col overflow-y-auto bg-background px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground md:hidden">
          <div className="mx-auto flex min-h-[4.5rem] w-full max-w-7xl items-center justify-between border-b border-border/70 sm:px-2">
            <Link href="/" onClick={goHome} aria-label="Go to homepage" className="inline-flex min-h-11 items-center rounded-lg text-[1.75rem] font-semibold leading-none tracking-[-0.1em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">N<span className="text-primary">.</span></Link>
            <button type="button" onClick={() => { setMenuOpen(false); menuButtonRef.current?.focus(); }} aria-label="Close menu" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><X className="h-5 w-5" aria-hidden="true" /></button>
          </div>
          <nav aria-label="Mobile portfolio" className="mx-auto mt-8 flex w-full max-w-7xl flex-col">
            <Link href="/projects" onClick={() => setMenuOpen(false)} className="flex min-h-16 items-center border-b border-border py-3 text-2xl font-semibold tracking-[-0.04em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Work</Link>
            {resumeUrl && <a href={resumeUrl} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)} className="flex min-h-16 items-center border-b border-border py-3 text-2xl font-semibold tracking-[-0.04em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Résumé</a>}
            {mailUrl && <a href={mailUrl} onClick={() => setMenuOpen(false)} className="flex min-h-16 items-center border-b border-border py-3 text-2xl font-semibold tracking-[-0.04em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Contact</a>}
            {calendarUrl && <a href={calendarUrl} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)} className="mt-8 inline-flex min-h-12 w-fit items-center rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Book a call</a>}
          </nav>
          <div className="mx-auto mt-auto flex w-full max-w-7xl items-center justify-between gap-4 pt-10">
            {visible === false ? <button type="button" data-quip-show onClick={showGuide} className="min-h-11 rounded-lg text-sm font-medium text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Show guide</button> : <span className="text-sm text-muted-foreground">Appearance</span>}
            <ThemeToggle />
          </div>
        </div>
      )}
    </>
  );
}
