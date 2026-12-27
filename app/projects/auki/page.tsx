import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/Section";

const webUrl = "https://auki.vercel.app";
const codeUrl = "https://github.com/Tilapit/auki";

const title = "Auki · Janne Lappi";
const description =
  "Auki finds the nearest open pharmacy, shows the walking time and says if you'll get there before it closes.";

const shareImage = {
  url: "/images/auki/share.jpg",
  width: 1200,
  height: 630,
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/projects/auki" },
  openGraph: {
    title,
    siteName: "Janne Lappi",
    url: "/projects/auki",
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

const answerAlt =
  "Auki in Riga at 16:38. The nearest open pharmacy is Apotheka, 5 minutes on foot. Arrive 16:43, closes 17:00, 17 minutes to spare.";

const features = [
  {
    name: "Nearest open first",
    text: "Shows the nearest open pharmacy with walking time and route. If nothing nearby is open, it looks further away and shows what opens first.",
  },
  {
    name: "Will I make it?",
    text: "If a pharmacy closes within the hour, shows when you'd arrive, when it closes and how many minutes you have to spare. If you won't make it, it suggests the next open one.",
  },
  {
    name: "Prescriptions abroad",
    text: "Tells you if an electronic or paper prescription from your home country works where you are, with official sources and dates.",
  },
  {
    name: "Counter card",
    text: "A card to show at the counter in the local language, in 24 languages. Most translations have not been checked by a native speaker, and the card says so.",
  },
  {
    name: "Nights and stock",
    text: "Points to the official on-duty information in 12 countries where pharmacies take turns at night, and to the national medicine stock search in five.",
  },
  {
    name: "Visitor reports",
    text: "Visitors can leave short anonymous reports, such as whether English was spoken.",
  },
];

const numbers = [
  { value: "~122,000", text: "pharmacies in 31 countries: the EU, the EEA and Switzerland" },
  { value: "~44%", text: "have opening hours in OpenStreetMap. Of those, 99.9% can be read" },
  { value: "2.6 s", text: "to the first result on a slow phone connection" },
  { value: "~750", text: "unit tests on the web app" },
];

const decisions = [
  {
    name: "Never guess",
    text: "If the hours are unknown or old, the app says so. An early version skipped closer pharmacies because their hours were unknown and sent you to a farther one. I changed that, because the closer ones might have been open.",
  },
  {
    name: "Privacy first",
    text: "No account and no analytics. Your position is sent only to get walking times, and is never stored on a server.",
  },
  {
    name: "Nothing unnecessary",
    text: "No unnecessary notices or clicks. If something needs explaining, the design isn't clear enough yet.",
  },
];

const tech = [
  {
    name: "Web",
    text: "Next.js, React, TypeScript, MapLibre, Supabase, Vercel, GitHub Actions, Vitest, Playwright",
  },
  { name: "iOS", text: "SwiftUI, Apple Maps" },
];

function Rows({ items }: { items: { name: string; text: string }[] }) {
  return (
    <dl className="list case-rows">
      {items.map((i) => (
        <div key={i.name} className="row">
          <dt>{i.name}</dt>
          <dd>{i.text}</dd>
        </div>
      ))}
    </dl>
  );
}

function CaseLinks() {
  return (
    <div className="contact-links">
      <a href={webUrl} target="_blank" rel="noopener noreferrer" className="ul">
        Open Auki ↗
      </a>
      <a href={codeUrl} target="_blank" rel="noopener noreferrer" className="ul">
        Code on GitHub ↗
      </a>
    </div>
  );
}

export default function AukiPage() {
  return (
    <main>
      <header className="wrap hero-header">
        <Link href="/" className="hero-home">
          Janne Lappi
        </Link>
        <nav aria-label="Site" className="hero-nav">
          <Link href="/#projects">All projects</Link>
        </nav>
      </header>

      <div className="wrap case-head">
        <h1>Auki</h1>
        <p className="case-lead">
          Finds the nearest open pharmacy, shows the walking time and says if
          you&apos;ll get there before it closes.
        </p>
        <p>
          Auki is Finnish for &ldquo;open&rdquo;. It&apos;s a web app and an iOS
          app for someone in an unfamiliar city in the evening, maybe with a
          prescription from another country.
        </p>
        <CaseLinks />
      </div>

      <div className="wrap case-shot">
        <picture>
          <source
            media="(max-width: 699px)"
            srcSet="/images/auki/answer-phone.webp"
            width={780}
            height={1688}
          />
          <img
            src="/images/auki/answer-wide.webp"
            width={2400}
            height={1500}
            alt={answerAlt}
          />
        </picture>
      </div>

      <Section id="why" label="Why I built it">
        <div className="about">
          <p className="about-lead">
            Map apps tell you where a pharmacy is, but not whether your
            prescription works there or what to say at the counter.
          </p>
          <p>
            In November 2026 three of us travelled around Europe, each alone
            with a different set of countries, to test whether Finnish
            prescriptions work in local pharmacies. The answer often depended on the country, the city
            or even the person at the counter.
          </p>
        </div>
      </Section>

      <Section id="what" label="What it does">
        <Rows items={features} />
        <p className="case-note">
          Works in Finnish and English, light and dark, phone and desktop.
        </p>
        <div className="case-phones">
          {/* Phones already see this one at the top of the page. */}
          <figure className="case-phone-answer">
            <img
              src="/images/auki/answer-phone.webp"
              width={780}
              height={1688}
              loading="lazy"
              alt={answerAlt}
            />
            <figcaption>The answer: when you arrive, when it closes</figcaption>
          </figure>
          <figure>
            <img
              src="/images/auki/counter-card.webp"
              width={780}
              height={1688}
              loading="lazy"
              alt="The counter card in Latvian, with the same text in English under it."
            />
            <figcaption>The counter card, here in Latvian</figcaption>
          </figure>
        </div>
      </Section>

      <Section id="how" label="How it works">
        <div className="about">
          <p>
            Once a day, a pipeline collects pharmacy data from OpenStreetMap for
            31 countries and cuts it into small map squares. The app loads only
            the squares near you, and works out opening status and ranking on
            your own device.
          </p>
          <p>
            If a country&apos;s update fails, the previous data stays in use.
            Data older than seven days is never shown as open.
          </p>
          <p>
            Walking times come from openrouteservice on the web and from Apple
            on iOS. If they&apos;re missing, the app shows straight-line distance
            and says so.
          </p>
        </div>
      </Section>

      <Section id="numbers" label="Numbers">
        <dl className="case-numbers">
          {numbers.map((n) => (
            <div key={n.value}>
              <dt>{n.value}</dt>
              <dd>{n.text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="decisions" label="Decisions I'm happy with">
        <Rows items={decisions} />
      </Section>

      <Section id="wrong" label="What went wrong">
        <div className="about">
          <p className="about-lead">A fallback also needs an alert.</p>
          <p>
            The walking time service changed its address, and every distance
            quietly turned into a straight line. Nothing crashed, so it
            wasn&apos;t obvious. The fallback worked so well that it hid the
            problem.
          </p>
        </div>
      </Section>

      <Section id="limits" label="Limits">
        <div className="about">
          <p>
            It&apos;s only as good as OpenStreetMap. Coverage of opening hours is
            79% in Finland but 18% in Spain.
          </p>
          <p>It can&apos;t tell you if a pharmacy has your medicine in stock.</p>
          <p>The iOS app is not in the App Store.</p>
        </div>
      </Section>

      <Section
        id="built"
        label="How I built it"
        after={
          <footer className="wrap site-footer">
            <Link href="/#projects" className="ul">
              ← All projects
            </Link>
            <span>2026</span>
          </footer>
        }
      >
        <div className="about">
          <p>
            Solo project, started on 22 November 2026. The first versions took
            under two weeks. I decided the problem, scope and design, and tested
            it on my own phone. Claude Code wrote almost all of the code, a
            second agent reviewed it, and automated tests ran on every change.
          </p>
        </div>
        <div className="case-tech">
          <Rows items={tech} />
        </div>
        <CaseLinks />
      </Section>
    </main>
  );
}
