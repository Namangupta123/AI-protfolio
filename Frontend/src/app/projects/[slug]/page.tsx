import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Package } from "lucide-react";
import { PortfolioHeader } from "@/components/projects/PortfolioHeader";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectChatDock } from "@/components/projects/ProjectChatDock";
import { ProjectArchitecture } from "@/components/projects/ProjectArchitecture";
import { PortfolioFooter } from "@/components/projects/PortfolioFooter";
import { getProject, projects } from "@/lib/projects";
import { pageMetadata, SITE_NAME, SITE_URL } from "@/lib/seo";

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) return { title: `Project | ${SITE_NAME}`, robots: { index: false } };
  const metadata = pageMetadata({
    title: `${project.title} Case Study | ${SITE_NAME}`,
    description: project.summary,
    path: `/projects/${project.slug}`,
  });
  return project.published ? metadata : { ...metadata, robots: { index: false, follow: false } };
}

function StorySection({ label, text }: { label: string; text: string }) {
  return (
    <section className="grid gap-4 border-t border-border py-8 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8 sm:py-10">
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{label}</h2>
      {text ? (
        <p className="max-w-2xl whitespace-pre-line text-base leading-8 text-foreground sm:text-lg">{text}</p>
      ) : (
        <div className="max-w-2xl" aria-label={`${label} details pending`}>
          <div className="h-3 w-4/5 rounded-full bg-secondary" />
          <div className="mt-3 h-3 w-3/5 rounded-full bg-secondary" />
        </div>
      )}
    </section>
  );
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  const more = projects.filter((item) => item.slug !== project.slug);
  const library = project.kind === "python-library";
  const preview = project.architecture.steps.slice(0, 3);
  const projectStructuredData = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.summary,
    url: `${SITE_URL}/projects/${project.slug}`,
    author: { "@id": `${SITE_URL}/#naman-gupta` },
    keywords: project.topics.join(", "),
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {project.published && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(projectStructuredData).replace(/</g, "\\u003c") }} />}
      <PortfolioHeader />
      <main className="mx-auto w-full max-w-7xl px-4 pb-32 sm:px-6 lg:px-10">
        <div className="pb-12 pt-8 sm:pb-16 sm:pt-12">
          <Link href="/projects" className="inline-flex min-h-10 items-center text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">All work</Link>
          <p className="mt-12 text-xs font-semibold uppercase tracking-[0.18em] text-primary">{library ? (project.published ? "Python library" : "Python library outline") : (project.published ? "Case study" : "Case study outline")} by {SITE_NAME}</p>
          <h1 className="mt-4 max-w-4xl text-6xl font-semibold leading-[0.95] tracking-[-0.07em] sm:text-8xl">{project.title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">{project.published ? project.summary : library ? "The library profile is ready for its verified purpose, API, usage examples, and outcomes." : "The structure for this story is ready. Verified project details and artifacts will be added here."}</p>
          {project.published && <a href="#architecture" className="mt-7 inline-flex min-h-10 items-center border-b border-primary text-sm font-semibold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Explore the system design</a>}
        </div>
        {project.image ? (
          <figure className="mb-12 overflow-hidden rounded-[1.75rem] border border-border bg-card">
            <div className="flex min-h-48 items-center justify-center bg-[#E6EEEA] p-3 sm:p-6 dark:bg-[#1E2B2A]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={project.image} alt={project.imageAlt} className="max-h-[42rem] w-full rounded-lg object-contain shadow-[0_18px_50px_-35px_rgba(15,29,34,0.5)]" />
            </div>
            {project.imageCaption && <figcaption className="border-t border-border px-5 py-4 text-sm leading-6 text-muted-foreground sm:px-7">{project.imageCaption}</figcaption>}
          </figure>
        ) : library ? (
          <div className="coastal-stage mb-12 grid min-h-64 gap-8 overflow-hidden rounded-[1.75rem] border border-[#A9D0C2]/20 p-7 sm:min-h-72 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.85fr)] sm:items-center sm:p-10">
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#A9D0C2]/30 bg-[#A9D0C2]/10 text-[#A9D0C2]"><Package className="h-6 w-6" /></span>
              <p className="mt-5 font-mono text-xs uppercase tracking-[0.18em] text-[#A9D0C2]">Python library</p>
              <p className="mt-2 max-w-md text-2xl font-semibold tracking-[-0.04em] text-[#EEF4F1]">{project.title}</p>
            </div>
            <div className="min-w-0 overflow-hidden rounded-2xl border border-[#A9D0C2]/20 bg-[#0F1D22]/50 p-5">
              <div aria-hidden="true" className="flex items-center gap-1.5 border-b border-[#A9D0C2]/15 pb-4"><span className="h-2 w-2 rounded-full bg-[#A9D0C2]/50" /><span className="h-2 w-2 rounded-full bg-[#A9D0C2]/30" /><span className="h-2 w-2 rounded-full bg-[#A9D0C2]/20" /></div>
              {project.usage ? (
                <div className="mt-5">
                  <p className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-[#A9D0C2]">{project.usage.label}</p>
                  <pre className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#EEF4F1]"><code>{project.usage.code}</code></pre>
                </div>
              ) : (
                <div aria-hidden="true" className="mt-5 space-y-3"><span className="block h-2 w-2/3 rounded-full bg-[#A9D0C2]/45" /><span className="block h-2 w-5/6 rounded-full bg-[#A9D0C2]/20" /><span className="block h-2 w-3/5 rounded-full bg-[#A9D0C2]/20" /></div>
              )}
            </div>
          </div>
        ) : project.published && preview.length ? (
          <div className="coastal-stage mb-12 overflow-hidden rounded-[1.75rem] border border-[#A9D0C2]/20 p-7 sm:p-10">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#A9D0C2]">System preview</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {preview.map((step, index) => (
                <div key={step.title} className="rounded-2xl border border-[#A9D0C2]/20 bg-[#0F1D22]/35 p-5">
                  <span className="font-mono text-xs text-[#A9D0C2]">{String(index + 1).padStart(2, "0")}</span>
                  <p className="mt-6 text-lg font-semibold tracking-[-0.03em] text-[#EEF4F1]">{step.title}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="coastal-stage mb-12 flex min-h-56 items-end justify-between overflow-hidden rounded-[1.75rem] border border-[#A9D0C2]/20 p-7 sm:min-h-72 sm:p-10">
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-[#B1C4C1]">{project.published ? "Project record" : "Story framework"}</span>
            <span aria-hidden="true" className="font-mono text-7xl leading-none tracking-[-0.16em] text-[#A9D0C2]/65 sm:text-9xl">{"{ }"}</span>
          </div>
        )}
        {project.highlights.length > 0 && (
          <section className="mb-16">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Engineering focus</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">The decisions behind it.</h2>
            <ul className="mt-7 grid gap-3 md:grid-cols-3">
              {project.highlights.map((highlight, index) => (
                <li key={highlight} className="rounded-[1.25rem] border border-border bg-card p-5 text-sm leading-7 text-foreground">
                  <span className="mb-4 block font-mono text-xs text-primary">{String(index + 1).padStart(2, "0")}</span>
                  {highlight}
                </li>
              ))}
            </ul>
          </section>
        )}
        <ProjectArchitecture intro={project.architecture.intro} steps={project.architecture.steps} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-16">
          <div>
            <StorySection label={library ? "Why it exists" : "The problem"} text={project.problem} />
            <StorySection label="My role" text={project.role} />
            <StorySection label={library ? "Library design" : "The approach"} text={project.approach} />
            <StorySection label="The trade-off" text={project.tradeoff} />
            <StorySection label="The outcome" text={project.outcome} />
          </div>
          <aside className="h-fit space-y-4 lg:sticky lg:top-8">
            {project.stack.length > 0 && (
              <div className="rounded-[1.5rem] border border-border bg-card p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Built with</p>
                <ul className="mt-5 flex flex-wrap gap-2">{project.stack.map((item) => <li key={item} className="rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-medium text-foreground">{item}</li>)}</ul>
              </div>
            )}
            <div className="rounded-[1.5rem] border border-border bg-card p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{library ? "Source and package" : "Proof and artifacts"}</p>
              {project.proof.length || project.image ? (
                <ul className="mt-5 space-y-3">
                  {project.proof.map((item) => <li key={item.url}><a href={item.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary">{item.label}</a></li>)}
                  {project.image && <li><a href={project.image} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary">Open screenshot</a></li>}
                </ul>
              ) : (
                <p className="mt-4 text-sm leading-6 text-muted-foreground">{library ? "Approved repository, package, and documentation links will appear here when available." : "Screenshots and project links will appear here when available."}</p>
              )}
            </div>
          </aside>
        </div>
        <div className="mt-20 border-t border-border pt-10">
          <h2 className="text-3xl font-semibold tracking-[-0.05em]">Keep exploring</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">{more.map((item) => <ProjectCard key={item.slug} project={item} compact />)}</div>
        </div>
      </main>
      <PortfolioFooter />
      <ProjectChatDock projectTitle={project.title} />
    </div>
  );
}
