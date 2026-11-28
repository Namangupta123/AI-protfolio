import type { Metadata } from "next";
import { PortfolioHeader } from "@/components/projects/PortfolioHeader";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectChatDock } from "@/components/projects/ProjectChatDock";
import { PortfolioFooter } from "@/components/projects/PortfolioFooter";
import { projects } from "@/lib/projects";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Selected Projects | Naman Gupta",
  description: "Explore Naman Gupta's case studies: ChefGPT, Gramify, and Git Commit Tracker. See the engineering problems, system designs, trade-offs, and outcomes.",
  path: "/projects",
});

export default function ProjectsPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PortfolioHeader />
      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-12 sm:px-6 sm:pt-20 lg:px-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Selected work</p>
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
          <h1 className="max-w-3xl text-5xl font-semibold leading-[0.98] tracking-[-0.065em] sm:text-7xl">Work worth asking about.</h1>
          <p className="max-w-md text-base leading-7 text-muted-foreground">Explore the engineering decisions and system flows behind three projects. Ask questions to connect the work.</p>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => <ProjectCard key={project.slug} project={project} />)}
        </div>
      </main>
      <PortfolioFooter />
      <ProjectChatDock />
    </div>
  );
}
