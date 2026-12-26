"use client";

import ErrorMessage from "@/components/common/error-message";

/** Shown in place of a page that fails. The navigation stays. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorMessage error={error} retry={retry} />;
}
