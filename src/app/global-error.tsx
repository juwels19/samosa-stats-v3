"use client";

import { useSyncExternalStore } from "react";

import ErrorMessage from "@/components/common/error-message";
import { cn } from "@/lib/utils";
import { FONT_VARIABLES } from "./fonts";
import "./globals.css";

/** Shown when the root layout fails. It replaces the layout, so it sets its own fonts and theme. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const isDark = useSyncExternalStore(subscribe, getIsDark, () => false);

  return (
    <html lang="en-CA" className={cn(FONT_VARIABLES, isDark && "dark")}>
      <body className="min-h-dvh antialiased">
        <title>Error | Samosa Stats</title>
        <ErrorMessage error={error} retry={retry} />
      </body>
    </html>
  );
}

const subscribe = () => () => {};

/** The theme that next-themes saved, or the system theme. */
function getIsDark() {
  const theme = localStorage.getItem("theme");
  if (theme === "dark" || theme === "light") return theme === "dark";
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
