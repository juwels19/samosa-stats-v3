import { Geist, Geist_Mono, Instrument_Sans } from "next/font/google";

const instrumentSansHeading = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Class names that set the font variables on <html>. */
export const FONT_VARIABLES = `${instrumentSansHeading.variable} ${geistSans.variable} ${geistMono.variable}`;
