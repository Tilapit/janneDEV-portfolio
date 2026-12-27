import type { Metadata } from "next";
import Link from "next/link";
import Rows from "@/components/Rows";
import Section from "@/components/Section";

const title = "VES San Francisco trip · Janne Lappi";
const description =
  "I organized a ten-day Bay Area trip for 12 people from Vaasa Entrepreneurship Society: 340+ people contacted, around 30 meetings in one week.";

const shareImage = {
  url: "/images/sea/poster-wide.jpg",
  width: 1920,
  height: 940,
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/experience/ves-san-francisco" },
  openGraph: {
    title,
    siteName: "Janne Lappi",
    url: "/experience/ves-san-francisco",
    description,
    type: "article",
    locale: "en_GB",
    images: [shareImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [shareImage.url],
  },
};

const facts = [
  { name: "Role", text: "Lead organizer, Vaasa Entrepreneurship Society (VES)" },
  { name: "Dates", text: "5–14 December 2026" },
  { name: "Location", text: "San Francisco and the Bay Area" },
];

const work = [
  {
    name: "Planning",
    text: "Planned the trip from spring to December with a co-organizer: a budget of about €18k, group flights, a shared house in San Bruno and rental cars.",
  },
  {
    name: "Choosing the group",
    text: "Helped run an open application round with scoring and interviews. Seven spots went to board members and five to applicants, out of 20+ who applied.",
  },
  {
    name: "Outreach system",
    text: "Set up the shared outreach CRM and follow-up process the whole group used.",
  },
  {
    name: "Outreach meetings",
    text: "Led meetings on outreach every two weeks before the trip.",
  },
  {
    name: "Cold outreach",
    text: "Did cold outreach myself, mostly to YC founders and people building AI agents.",
  },
];

const numbers = [
  { value: "340+", text: "people contacted by the group, mostly cold on LinkedIn and by email" },
  { value: "~30", text: "meetings in one week" },
];

export default function VesSanFranciscoPage() {
  return (
    <main>
      <header className="wrap hero-header">
        <Link href="/" className="hero-home">
          Janne Lappi
        </Link>
        <nav aria-label="Site" className="hero-nav">
          <Link href="/#experience">All experience</Link>
        </nav>
      </header>

      <div className="wrap case-head">
        <h1>San Francisco</h1>
        <p className="case-lead">
          I organized a ten-day trip for 12 people from VES, a student-run
          entrepreneurship society in Finland.
        </p>
        <p>
          The goal was to meet founders, investors and operators in the Bay Area
          and see how companies there get built. I was also on the 2025 trip,
          and this time I was the lead organizer.
        </p>
      </div>

      <Section id="trip" label="The trip">
        <Rows items={facts} />
      </Section>

      <Section id="work" label="What I did">
        <Rows items={work} />
      </Section>

      <Section
        id="results"
        label="How it went"
        after={
          <footer className="wrap site-footer">
            <Link href="/#experience" className="ul">
              ← All experience
            </Link>
            <span>2026</span>
          </footer>
        }
      >
        <dl className="case-numbers">
          {numbers.map((n) => (
            <div key={n.value}>
              <dt>{n.value}</dt>
              <dd>{n.text}</dd>
            </div>
          ))}
        </dl>
        <div className="about case-after">
          <p>
            We met people from OpenAI, Discord, Google, Oura, Listen Labs, AGI
            House and Meru Health, plus Tesla co-founder Marc Tarpenning and
            several early-stage YC founders.
          </p>
          <p>
            The meetings I set up myself were mostly about AI agents, including
            agent memory with the founder of Memorable at Stanford.
          </p>
        </div>
      </Section>
    </main>
  );
}
