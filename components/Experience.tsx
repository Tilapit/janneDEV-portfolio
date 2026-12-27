import Link from "next/link";
import Section from "@/components/Section";

type Role = {
  date: string;
  title: string;
  org: string;
  description: string;
  /** A page about it on this site. */
  page?: string;
};

const roles: Role[] = [
  {
    date: "Sep 2026 – Now",
    title: "Product Development",
    org: "Mindy",
    description:
      "Building the new mindy.fi from the ground up, including the matching that connects people with the right therapist, and whatever else the team needs built.",
  },
  {
    date: "Sep 2026 – Now",
    title: "Crew",
    org: "Founders House, Helsinki",
    description:
      "Volunteer crew at Founders House, a highly selective workspace and community for Finland's most ambitious startup founders.",
  },
  {
    date: "Jan 2026 – Now",
    title: "Head of Finance",
    org: "VES, Vaasa Entrepreneurship Society",
    description:
      "Running the society's finances and fundraising. Grew the annual budget by over 20%, to nearly €70k.",
  },
  {
    date: "Dec 2026",
    title: "Lead Organizer",
    org: "VES San Francisco trip",
    description:
      "Led the planning of a ten-day Bay Area trip for 12 people, on a budget of about €18k. The group contacted 340+ people, mostly cold, and had around 30 meetings in one week.",
    page: "/experience/ves-san-francisco",
  },
  {
    date: "Nov 2026",
    title: "Research",
    org: "Treat Health",
    description:
      "Travelled alone through nine European countries in 11 days for a Helsinki health-tech startup. Interviewed around 45 founders, investors and employers, tested cross-border prescriptions at around 24 pharmacies, and wrote a report on each country.",
  },
  {
    date: "Sep – Nov 2026",
    title: "Volunteer Lead",
    org: "Slush",
    description:
      "Led a volunteer team in the Production Help Office, the crew that keeps the event running behind the scenes.",
  },
  {
    date: "May – Aug 2026",
    title: "Applied AI Trainee",
    org: "Fondia, Stockholm",
    description:
      "Power Automate workflows for legal operations, a compliance self-assessment tool for the Swedish market, and a supplier contract and spend analysis presented to management.",
  },
  {
    date: "Nov 2024 – Feb 2025",
    title: "Reconnaissance Group Leader",
    org: "Reserve Officer School",
    description: "Leading a team and making decisions under pressure.",
  },
  {
    date: "2022 – 2024",
    title: "Co-founder",
    org: "Grandpa's Closet",
    description:
      "Online vintage store with international customers, 10K+ followers on TikTok and a pop-up in Hanko.",
  },
];

const education = [
  {
    date: "Aug 2026 – Now",
    name: "Aalto University",
    details: "Information and Service Management, minor in Computer Science",
  },
  {
    date: "Aug 2025 – Aug 2026",
    name: "University of Vaasa",
    details: "Business and Economics, transferred to Aalto",
  },
];

export default function Experience() {
  return (
    <Section id="experience" label="Experience">
      <div className="experience">
        <div className="list">
          {roles.map((r) => (
            <div key={`${r.title}-${r.org}`} className="row">
              <span className="row-date">{r.date}</span>
              <div className="role">
                <span className="role-title">
                  {r.title}
                  <span className="muted"> · {r.org}</span>
                </span>
                <span className="role-desc">{r.description}</span>
                {r.page && (
                  <Link
                    href={r.page}
                    className="ul role-link"
                    aria-label={`Read more about the ${r.org}`}
                  >
                    Read more →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="education">
          <h3>Education</h3>
          <div>
            {education.map((e) => (
              <div key={e.name} className="row">
                <span className="row-date">{e.date}</span>
                <div className="role">
                  <span className="role-title">{e.name}</span>
                  <span className="role-desc">{e.details}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}
