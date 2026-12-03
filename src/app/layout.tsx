import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Press_Start_2P } from "next/font/google";
import "./globals.css";

import { Providers } from "@/components/Providers";

export const viewport: Viewport = {
  themeColor: "#020202",
  colorScheme: "dark",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const pressStart = Press_Start_2P({
  variable: "--font-pixel",
  subsets: ["latin"],
  weight: "400",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://www.gateprotocol.xyz";

export const metadata: Metadata = {
  title: "GATE PROTOCOL | NFT Attendance",
  description:
    "Decentralized attendance verification, ticketing, and event management on Stellar. Cryptographic QR check-in and POAP-style proof in the attendee wallet.",
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    title: "GATE PROTOCOL | NFT Attendance",
    description:
      "Decentralized attendance verification, ticketing, and event management on Stellar.",
    url: siteUrl,
    siteName: "GATE PROTOCOL",
    images: [
      {
        url: `${siteUrl}/opengraph-image.png`,
        width: 1200,
        height: 630,
        alt: "GATE PROTOCOL",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GATE PROTOCOL | NFT Attendance",
    description:
      "Decentralized attendance verification, ticketing, and event management on Stellar.",
    images: [`${siteUrl}/opengraph-image.png`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" style={{ colorScheme: "dark" }}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${pressStart.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
