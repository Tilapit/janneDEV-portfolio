import type { Metadata } from "next";
import Link from "next/link";
import Rows from "@/components/Rows";
import Section from "@/components/Section";

const title = "Konteksti · Janne Lappi";
const description =
  "A Mac and iPhone app that records, transcribes and summarises meetings on your own Mac, and my experiment in training a Finnish speech recognition model for it.";

const shareImage = {
  url: "/images/konteksti/share.jpg",
  width: 1200,
  height: 630,
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/projects/konteksti" },
  openGraph: {
    title,
    siteName: "Janne Lappi",
    url: "/projects/konteksti",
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

const todayAlt =
  "Konteksti's Today view on a phone: the day as an arc over a winter fell, the next meeting in 55 minutes, and cards for exercise and wellbeing.";

const wordErrors = [
  { speech: "Read standard Finnish", values: ["7.6%", "7.6%", "7.9%"] },
  { speech: "Parliament speech", values: ["7.3%", "6.9%", "6.2%"] },
];

const training = [
  {
    name: "Setup",
    text: "Two versions of Whisper large-v3, trained on my own Mac at night with PyTorch and LoRA: one on 50 hours of Finnish speech, one on 100.",
  },
  {
    name: "Result",
    text: "The model improved only on the kind of speech it was trained on, so I did not take it into use.",
  },
  {
    name: "My own data",
    text: "When I correct a transcript in the app, the correction is saved on the Mac as training data for my own model.",
  },
  {
    name: "Next experiment",
    text: "Spoken Finnish, and the way people talk about startups and software.",
  },
];

const features = [
  {
    name: "Meetings",
    text: "Records the microphone and the computer's sound on separate tracks, so my speech and others' stay apart. Offers to record when a Google Meet starts.",
  },
  {
    name: "Summaries",
    text: "Whisper large-v3 transcribes and a local language model summarises. Each line of a summary leads back to its source.",
  },
  {
    name: "Second brain",
    text: "Meetings build up a wiki of people, companies, projects and days. Code checks that each claim is found in the source.",
  },
  {
    name: "Today",
    text: "The day's agenda and open items, over a landscape that changes with the time of day.",
  },
  {
    name: "Exercise",
    text: "Goals, a programme and long trends. The week's kilometres draw a fell that lights the northern lights when the week is full. A week that falls short gets no remark.",
  },
  {
    name: "Wellbeing",
    text: "Watch and ring readings against your own usual level, with no invented scores and no health advice.",
  },
  {
    name: "iPhone",
    text: "The same views, and recording. The phone and the Mac connect over the home network.",
  },
  {
    name: "Claude",
    text: "An optional extension, switched on by the user, lets Claude read the workout data.",
  },
];

const decisions = [
  {
    name: "Local first",
    text: "Meeting audio and text are processed on the Mac. The app connects only to a limited set of services, and the keys are kept in the Mac's keychain.",
  },
  {
    name: "Code counts, the model helps",
    text: "Numbers and claims come from code. The language model has a limited role, and its answers are checked.",
  },
  {
    name: "Gentle by design",
    text: "No red, no broken streaks and no guilt in notifications.",
  },
];

const tech = [
  {
    name: "Apps",
    text: "Swift and WKWebView, with an interface in HTML, CSS and JavaScript that makes no external network calls",
  },
  { name: "Local AI", text: "Whisper large-v3, Ollama, Qwen" },
  { name: "Model training", text: "PyTorch, LoRA" },
  { name: "Wiki", text: "A TypeScript pipeline that runs at night" },
  {
    name: "Connections",
    text: "Garmin and Oura APIs, calendar, Claude desktop extension",
  },
  { name: "Tests", text: "331 automated tests pass in Mac version 0.18" },
];

export default function KontekstiPage() {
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
        <h1>Konteksti</h1>
        <p className="case-lead">
          Records, transcribes and summarises meetings on your own Mac, not in
          the cloud.
        </p>
        <p>
          Konteksti is Finnish for &ldquo;context&rdquo;. It&apos;s a Mac and
          iPhone app that keeps meetings in one place with your calendar, notes,
          exercise and wellbeing. I use it myself, and it isn&apos;t publicly
          available.
        </p>
      </div>

      <div className="wrap case-shot case-round-small">
        <picture>
          <source
            media="(max-width: 699px)"
            srcSet="/images/konteksti/today-phone.webp"
            width={780}
            height={1688}
          />
          <img
            src="/images/konteksti/exercise-wide.webp"
            width={1816}
            height={1504}
            alt="Konteksti in Finnish, over a winter fell at dusk, with the day and the week drawn as arcs and hills."
          />
        </picture>
      </div>

      <Section id="why" label="Why I built it">
        <div className="about">
          <p className="about-lead">
            Tools like Granola are pleasant to use, but they process your
            meetings in the cloud.
          </p>
          <p>
            I wanted the same experience with the audio and text handled on my
            own computer. My meeting notes, calendar and watch data were also
            spread over different services.
          </p>
        </div>
      </Section>

      <Section id="model" label="Training my own model">
        <div className="about">
          <p className="about-lead">
            I trained two Finnish speech recognition models on my own Mac, and
            learned that the right data matters more than the number of hours.
          </p>
        </div>
        <table className="case-table">
          <caption>Word error rate, lower is better</caption>
          <thead>
            <tr>
              <th scope="col">Speech</th>
              <th scope="col">Whisper large-v3</th>
              <th scope="col">50 h parliament</th>
              <th scope="col">+ 50 h YouTube</th>
            </tr>
          </thead>
          <tbody>
            {wordErrors.map((row) => (
              <tr key={row.speech}>
                <th scope="row">{row.speech}</th>
                {row.values.map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="case-tech">
          <Rows items={training} />
        </div>
      </Section>

      <Section id="what" label="What it does">
        <Rows items={features} />
        <figure className="case-wide">
          <img
            src="/images/konteksti/meeting-wide.webp"
            width={1920}
            height={1290}
            loading="lazy"
            alt="A meeting summary: decisions with timestamps, a quote from the transcript under one of them, and a player."
          />
          <figcaption>A summary, with the source under a line</figcaption>
        </figure>
        <figure className="case-wide">
          <img
            src="/images/konteksti/recording-wide.webp"
            width={1920}
            height={1290}
            loading="lazy"
            alt="Recording a meeting: a timer under an arc of sound levels, and a live transcript that separates you from the others."
          />
          <figcaption>
            Recording. The top corner says the audio stays on this Mac
          </figcaption>
        </figure>
        <div className="case-phones case-round">
          {/* Phones already see this one at the top of the page. */}
          <figure className="case-phone-answer">
            <img
              src="/images/konteksti/today-phone.webp"
              width={780}
              height={1688}
              loading="lazy"
              alt={todayAlt}
            />
            <figcaption>Today, with the next meeting</figcaption>
          </figure>
          <figure>
            <img
              src="/images/konteksti/wellbeing-phone.webp"
              width={780}
              height={1688}
              loading="lazy"
              alt="The wellbeing view: a night of 7 hours 12 minutes, everything as usual, and a short morning review."
            />
            <figcaption>
              Wellbeing. The morning review is built but not in use yet
            </figcaption>
          </figure>
        </div>
      </Section>

      <Section id="decisions" label="Key decisions">
        <Rows items={decisions} />
      </Section>

      <Section id="learned" label="What I learned">
        <div className="about">
          <p>
            Local AI is good enough for an everyday tool when code limits and
            checks it.
          </p>
          <p>
            Real data and using it myself reveal mistakes that tests don&apos;t
            find.
          </p>
        </div>
      </Section>

      <Section id="next" label="What's next">
        <div className="about">
          <p>An always-on Mac Mini as my own home server.</p>
          <p>
            A morning review written by Claude, which is built and waiting to be
            switched on.
          </p>
          <p>The training experiment with spoken Finnish.</p>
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
            My own product, in development since December 2026. The idea,
            requirements and design decisions are mine, and I test it in my own
            daily life. The design and code were made together with Claude.
          </p>
        </div>
        <div className="case-tech">
          <Rows items={tech} />
        </div>
        <p className="case-credit">
          The meetings and people in the screenshots are made up. Background photo:
          Pallastunturi by Simo Räsänen (Ximonic),{" "}
          <a
            href="https://commons.wikimedia.org/wiki/User:Ximonic"
            target="_blank"
            rel="noopener noreferrer"
            className="ul"
          >
            Wikimedia Commons
          </a>
          ,{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="license noopener noreferrer"
            className="ul"
          >
            CC BY-SA 3.0
          </a>
          . Cropped and toned, with the sky extended.
        </p>
      </Section>
    </main>
  );
}
