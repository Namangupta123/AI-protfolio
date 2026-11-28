"use client";

import Link from "next/link";
import { Package } from "lucide-react";
import { PortfolioProject } from "@/lib/projects";
import { capturePortfolioEvent } from "@/lib/analytics";

export function ProjectCard({
  project,
  compact = false,
}: {
  project: PortfolioProject;
  compact?: boolean;
}) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      onClick={() => capturePortfolioEvent("project_opened", { project_slug: project.slug })}
      className={`group block rounded-[1.5rem] border border-border bg-card p-5 text-left shadow-[0_16px_44px_-36px_rgba(15,29,34,0.35)] transition-transform duration-300 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${compact ? "h-full" : "min-h-64 sm:p-7"}`}
    >
      {!compact && (
        <div className="relative mb-6 flex h-36 items-end overflow-hidden rounded-2xl bg-secondary p-5 dark:bg-secondary">
          {project.image ? (
            // Project images are reviewed local assets supplied with the case study.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.image} alt={project.imageAlt} className="absolute inset-0 h-full w-full object-contain" />
          ) : project.kind === "python-library" ? (
            <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between bg-[#173238] p-5 text-[#A9D0C2]">
              <span className="flex items-center gap-2 font-mono text-[0.65rem] uppercase tracking-[0.16em]"><Package className="h-4 w-4" /> Python library</span>
              <div>
                <code className="block font-mono text-base text-[#EEF4F1]">impact-analyzer</code>
                <span className="mt-1 block font-mono text-[0.7rem] text-[#A9D0C2]/75">Git diff → AST → affected tests</span>
              </div>
            </div>
          ) : project.published && project.architecture.steps.length ? (
            <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between bg-[#DDE9E5] p-5 text-[#285D62] dark:bg-[#243B36] dark:text-[#A9D0C2]">
              <span className="font-mono text-[0.65rem] uppercase tracking-[0.16em]">System flow</span>
              <div className="flex flex-wrap gap-2">
                {project.architecture.steps.slice(0, 3).map((step, index) => (
                  <span key={step.title} className="rounded-full border border-[#285D62]/20 bg-white/55 px-2.5 py-1 font-mono text-[0.65rem] dark:border-[#A9D0C2]/20 dark:bg-white/5">{String(index + 1).padStart(2, "0")} {step.title}</span>
                ))}
              </div>
            </div>
          ) : (
            <span aria-hidden="true" className="font-mono text-5xl font-medium tracking-[-0.14em] text-primary/35">{"{ }"}</span>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
          {project.kind === "python-library" ? (project.published ? "Library case study" : "Library outline") : (project.published ? "Case study" : "Project outline")}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{project.slug}</span>
      </div>
      <div className="mt-8 flex min-h-16 items-end">
        <h3 className={`${compact ? "text-xl" : "text-3xl sm:text-4xl"} font-semibold tracking-[-0.055em] text-foreground`}>
          {project.title}
        </h3>
      </div>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
        {project.published ? project.summary : project.kind === "python-library" ? "A Python library. Its purpose, API, and usage examples will be added after review." : "The case study structure is ready. Verified details are being prepared."}
      </p>
      <span className="mt-8 inline-flex min-h-10 items-center border-b border-primary pb-1 text-sm font-semibold text-primary">
        {project.published ? "Read the case study" : "View the outline"}
      </span>
    </Link>
  );
}
