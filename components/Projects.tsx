import Link from "next/link";
import Section from "@/components/Section";

type Project = {
  name: string;
  description: string;
  status: string;
  /** The project's own site or repository. */
  href?: string;
  /** A page about the project on this site; wins over href. */
  page?: string;
};

const projects: Project[] = [
  {
    name: "Konteksti",
    description:
      "Records, transcribes and summarises meetings on your own Mac, next to your calendar, notes and exercise. I also trained my own Finnish speech recognition models for it.",
    status: "Personal use",
    page: "/projects/konteksti",
  },
  {
    name: "Auki",
    description:
      "Finds the nearest open pharmacy in 31 European countries and says if you'll get there before it closes. Web and iOS app.",
    status: "Live",
    page: "/projects/auki",
  },
  {
    name: "mindy.fi",
    description:
      "The new home of Mindy's therapy services, built around matching people with the right therapist.",
    status: "In progress",
  },
  {
    name: "Warm Paths",
    description:
      "Ranks your own LinkedIn network for a goal you describe to Claude: clients, investors or a job. Open-source version of the Velho Network hackathon project.",
    status: "Open source",
    href: "https://github.com/Tilapit/warm-paths",
  },
  {
    name: "Myötä",
    description:
      "Therapist matching through a guided quiz. Built with a VES team, 10 therapists onboarded.",
    status: "Paused",
    href: "https://www.myota.app/fi",
  },
  {
    name: "Juristimo",
    description: "Personal site for a Finnish lawyer and entrepreneur.",
    status: "Live",
    href: "https://juristimo.com",
  },
  {
    name: "Startup Window",
    description: "Site for VES's annual startup event.",
    status: "Live",
    href: "https://www.startupwindow-ves.com",
  },
  {
    name: "Folio",
    description:
      "Tracks invoices and payment deadlines from email. Internal tool for VES.",
    status: "Internal",
  },
];

export default function Projects() {
  return (
    <Section id="projects" label="Projects">
      <div className="list" role="list">
        {projects.map((p) => {
          const cells = (
            <>
              <span className="project-name">
                {p.page
                  ? `${p.name}\u00a0→`
                  : p.href
                    ? `${p.name}\u00a0↗`
                    : p.name}
              </span>
              <span className="project-desc">{p.description}</span>
              <span className="project-status">{p.status}</span>
            </>
          );
          // role="listitem" lives on a wrapper so links keep their link role.
          return (
            <div key={p.name} className="row-item" role="listitem">
              {p.page ? (
                <Link href={p.page} className="row">
                  {cells}
                </Link>
              ) : p.href ? (
                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="row"
                >
                  {cells}
                </a>
              ) : (
                <div className="row">{cells}</div>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
