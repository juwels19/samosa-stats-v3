/**
 * An id that finds the error in the logs: the digest of a Next.js server
 * error, or the request id in a Convex error message. Null when there is none.
 */
export function getErrorReference(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  if ("digest" in error && typeof error.digest === "string") return error.digest;
  return /\[Request ID: ([^\]]+)\]/.exec(error.message)?.[1] ?? null;
}
