import { readFile, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sourcePath = join(root, "portfolio", "projects.json");
const destinations = [
  join(root, "Frontend", "src", "content", "projects.json"),
  join(root, "Backend", "data", "projects.json"),
];
const check = process.argv.includes("--check");
const raw = await readFile(sourcePath, "utf8");
const data = JSON.parse(raw);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(data.version === 2 && Array.isArray(data.projects), "Expected version 2 with a projects array.");
assert(data.projects.length === 3, "The first release must contain three project records.");
const slugs = new Set();
for (const project of data.projects) {
  assert(typeof project.slug === "string" && /^[a-z0-9-]+$/.test(project.slug), "Invalid project slug.");
  assert(!slugs.has(project.slug), `Duplicate slug: ${project.slug}`);
  slugs.add(project.slug);
  assert(typeof project.title === "string" && project.title.trim(), `Missing title: ${project.slug}`);
  assert(["project", "python-library"].includes(project.kind), `Invalid project kind: ${project.slug}`);
  assert(typeof project.published === "boolean", `Missing published flag: ${project.slug}`);
  for (const key of ["summary", "problem", "role", "approach", "tradeoff", "outcome", "image", "imageAlt", "imageCaption"]) {
    assert(typeof project[key] === "string", `Invalid ${key}: ${project.slug}`);
  }
  if (project.image) {
    assert(/^\/projects\/[a-z0-9][a-z0-9-]*\.(png|jpe?g|webp)$/i.test(project.image) && project.imageAlt.trim(), `Project image needs a local /projects/ path and alt text: ${project.slug}`);
    assert(project.imageCaption.trim(), `Project image needs a caption: ${project.slug}`);
    const imagePath = join(root, "Frontend", "public", project.image.slice(1));
    await access(imagePath).catch(() => { throw new Error(`Missing project image: ${imagePath}`); });
  }
  assert(Array.isArray(project.topics) && project.topics.every((topic) => typeof topic === "string"), `Invalid topics: ${project.slug}`);
  assert(Array.isArray(project.stack) && project.stack.every((item) => typeof item === "string" && item.trim()), `Invalid stack: ${project.slug}`);
  assert(Array.isArray(project.highlights) && project.highlights.every((item) => typeof item === "string" && item.trim()), `Invalid highlights: ${project.slug}`);
  assert(project.architecture && typeof project.architecture.intro === "string" && Array.isArray(project.architecture.steps) &&
    project.architecture.steps.every((step) => typeof step.title === "string" && step.title.trim() && typeof step.detail === "string" && step.detail.trim()),
  `Invalid architecture: ${project.slug}`);
  assert(project.usage === null || (typeof project.usage?.label === "string" && project.usage.label.trim() &&
    typeof project.usage?.code === "string" && project.usage.code.trim()), `Invalid usage: ${project.slug}`);
  assert(Array.isArray(project.proof) && project.proof.every((item) =>
    typeof item.label === "string" && typeof item.url === "string" &&
    (item.url.startsWith("https://") || item.url.startsWith("/"))
  ), `Invalid proof: ${project.slug}`);
  if (project.published) {
    for (const key of ["summary", "problem", "role", "approach", "tradeoff", "outcome"]) {
      assert(project[key].trim(), `Published project ${project.slug} needs ${key}.`);
    }
    assert(project.stack.length > 0 && project.highlights.length > 0 && project.architecture.intro.trim() &&
      project.architecture.steps.length >= 3, `Published project ${project.slug} needs stack, highlights, and an architecture flow.`);
  }
}
assert(["chefgpt", "gramify", "git-commit-tracker"].every((slug) => slugs.has(slug)), "Expected ChefGPT, Gramify, and Git Commit Tracker.");

const deployed = {
  ...data,
  projects: data.projects.map((project) => project.published ? project : {
    ...project,
    summary: "",
    problem: "",
    role: "",
    approach: "",
    tradeoff: "",
    outcome: "",
    topics: [],
    stack: [],
    highlights: [],
    architecture: { intro: "", steps: [] },
    usage: null,
    image: "",
    imageAlt: "",
    imageCaption: "",
    proof: [],
  }),
};
const output = `${JSON.stringify(deployed, null, 2)}\n`;
for (const destination of destinations) {
  if (check) {
    const current = await readFile(destination, "utf8").catch(() => "");
    assert(current === output, `${destination} is out of sync. Run node scripts/sync-portfolio-content.mjs.`);
  } else {
    await writeFile(destination, output);
  }
}
console.log(check ? "Portfolio content copies are in sync." : "Portfolio content copies updated.");
