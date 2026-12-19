import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Press_Start_2P } from "next/font/google";
import "./globals.css";

import { MobileTabBar } from "@/components/MobileTabBar";
import { Providers } from "@/components/Providers";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
  metadataBase: new URL(siteUrl),
  title: "Gate Protocol | Event tickets and attendance",
  description:
    "Create events, sell tickets, and verify attendance with a QR code. Guests can register with email or a Stellar wallet, and pay with Stellar or Mobile money.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/logo.jpg", type: "image/jpeg" },
    ],
    apple: [{ url: "/logo.jpg", sizes: "180x180", type: "image/jpeg" }],
  },
  openGraph: {
    title: "Gate Protocol | Event tickets and attendance",
    description:
      "Create events, sell tickets, and verify attendance with a QR code. Guests can register with email or a Stellar wallet, and pay with Stellar or Mobile money.",
    url: siteUrl,
    siteName: "Gate Protocol",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Gate Protocol",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gate Protocol | Event tickets and attendance",
    description:
      "Create events, sell tickets, and verify attendance with a QR code. Guests can register with email or a Stellar wallet, and pay with Stellar or Mobile money.",
    images: ["/og.png"],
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
        <Providers>
          {children}
          <Suspense fallback={null}>
            <MobileTabBar />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
