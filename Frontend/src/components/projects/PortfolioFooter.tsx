const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL;
const linkedinUrl = process.env.NEXT_PUBLIC_LINKEDIN_URL;
const mailUrl = process.env.NEXT_PUBLIC_MAIL_URL;
const resumeUrl = process.env.NEXT_PUBLIC_RESUME_URL;

export function PortfolioFooter() {
  return (
    <footer data-portfolio-footer className="border-t border-border px-4 pb-24 pt-7 text-sm text-muted-foreground sm:px-6 sm:pb-7 lg:px-10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <span>Built for a closer look.</span>
        <nav aria-label="Contact and profile links" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {resumeUrl && <a href={resumeUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Résumé</a>}
          {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">GitHub</a>}
          {linkedinUrl && <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">LinkedIn</a>}
          {mailUrl && <a href={mailUrl} className="hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Email</a>}
        </nav>
      </div>
    </footer>
  );
}
