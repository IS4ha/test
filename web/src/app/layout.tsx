import type { Metadata, Viewport } from "next";
import { Manrope, Red_Hat_Display } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { PageFade } from "@/components/page-fade";
import { SmoothWheel } from "@/components/smooth-wheel";
import { StickyReserve } from "@/components/sticky-reserve";
import { site } from "@/config/site";
import "./globals.css";

const display = Red_Hat_Display({ subsets: ["latin"], weight: ["300"], variable: "--font-red-hat-display" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { type: "website", locale: "en_GB", siteName: site.name, title: `${site.name} | ${site.tagline}`, description: site.description },
  robots: site.preview ? { index: false, follow: false } : undefined,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#080808" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${display.variable} ${sans.variable} antialiased`} data-scroll-behavior="smooth">
      <body>
        <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript>
        <a href="#main" className="fixed top-2 left-2 z-50 -translate-y-24 bg-ivory px-4 py-3 text-obsidian focus:translate-y-0">Skip to content</a>
        <Header />
        <main id="main" tabIndex={-1} className="outline-none"><PageFade>{children}</PageFade></main>
        <Footer />
        <StickyReserve />
        <SmoothWheel />
      </body>
    </html>
  );
}
