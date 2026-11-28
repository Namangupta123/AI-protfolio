import content from "@/content/projects.json";

export type ProofLink = { label: string; url: string };
export type ArchitectureStep = { title: string; detail: string };

export type PortfolioProject = {
  slug: string;
  title: string;
  kind: "project" | "python-library";
  published: boolean;
  summary: string;
  problem: string;
  role: string;
  approach: string;
  tradeoff: string;
  outcome: string;
  topics: string[];
  stack: string[];
  highlights: string[];
  architecture: { intro: string; steps: ArchitectureStep[] };
  usage: { label: string; code: string } | null;
  image: string;
  imageAlt: string;
  imageCaption: string;
  proof: ProofLink[];
};

// The sync script validates kind before copying this JSON into the frontend.
export const projects: PortfolioProject[] = content.projects as PortfolioProject[];

export function getProject(slug: string): PortfolioProject | undefined {
  return projects.find((project) => project.slug === slug);
}

function includesPhrase(haystack: string, phrase: string): boolean {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const normalized = normalize(phrase);
  if (!normalized) return false;
  return ` ${normalize(haystack)} `.includes(` ${normalized} `);
}

export function relatedProjects(question: string): {
  label: "Related work" | "Featured work";
  items: PortfolioProject[];
} {
  const query = question.toLowerCase();
  const ranked = projects
    .map((project) => {
      const terms = [project.title, project.slug, project.title.replace(/\s+/g, ""), ...(project.kind === "python-library" ? ["Python library"] : []), ...project.topics];
      const inQuestion = terms.some((term) => includesPhrase(query, term));
      return { project, score: inQuestion ? 1 : 0 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length > 0) {
    return { label: "Related work", items: ranked.slice(0, 2).map(({ project }) => project) };
  }
  return { label: "Featured work", items: projects };
}
