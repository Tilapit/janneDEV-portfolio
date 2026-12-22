import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const schibsted = Schibsted_Grotesk({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
});

const title = "Janne Lappi";
const siteUrl = "https://janne-dev-portfolio.vercel.app";
const description =
  "Product Development at Mindy. Information and Service Management and Computer Science at Aalto. Head of Finance at VES.";
const ogImage = {
  url: "/images/sea/poster-wide.jpg",
  width: 1920,
  height: 940,
};

export const metadata: Metadata = {
  title,
  description,
  applicationName: title,
  metadataBase: new URL(siteUrl),
  alternates: { canonical: "/" },
  openGraph: {
    title,
    siteName: title,
    url: "/",
    description,
    type: "website",
    locale: "en_GB",
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [ogImage.url],
  },
};

const siteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: title,
  alternateName: ["Janne Lappi portfolio", "janneDEV"],
  url: `${siteUrl}/`,
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={schibsted.className}>
        {children}
        {/* Tells search engines what to call the site, instead of the host's name. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteSchema) }}
        />
      </body>
    </html>
  );
}
