import type { Metadata, Viewport } from "next";
import Providers from "@/providers";
import TopNav from "@/components/navigation/top-nav";
import BottomNav from "@/components/navigation/bottom-nav";

import { FONT_VARIABLES } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    template: "%s | Samosa Stats",
    default: "Samosa Stats",
  },
  description: "Degenerate FRC fantasy",
  appleWebApp: {
    capable: true,
    title: "Samosa Stats",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0d" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-CA"
      suppressHydrationWarning
      className={FONT_VARIABLES}
    >
      <body className="min-h-dvh antialiased">
        <Providers>
          <TopNav />
          <main className="mx-auto w-full max-w-screen-2xl pb-(--bottom-nav-height)">
            {children}
          </main>
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
