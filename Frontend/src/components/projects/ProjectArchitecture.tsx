import type { ArchitectureStep } from "@/lib/projects";

export function ProjectArchitecture({
  intro,
  steps,
}: {
  intro: string;
  steps: ArchitectureStep[];
}) {
  if (!steps.length) return null;

  return (
    <section id="architecture" aria-labelledby="architecture-title" className="mb-16 rounded-[1.75rem] border border-border bg-secondary/45 p-6 sm:p-9 lg:p-11">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1fr)] lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">High-level design</p>
          <h2 id="architecture-title" className="mt-3 text-3xl font-semibold tracking-[-0.055em] sm:text-4xl">How it works.</h2>
        </div>
        <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">{intro}</p>
      </div>
      <ol className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="High-level architecture flow">
        {steps.map((step, index) => (
          <li key={step.title} className="relative flex min-h-44 flex-col rounded-[1.25rem] border border-border bg-card p-5 shadow-[0_16px_40px_-34px_rgba(15,29,34,0.35)]">
            <span className="font-mono text-xs font-medium text-primary">{String(index + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}</span>
            <h3 className="mt-6 text-lg font-semibold tracking-[-0.035em]">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
