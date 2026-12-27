import { ConvexError } from "convex/values";

import { getErrorReference } from "./get-error-reference";

/**
 * The text of an error that is meant for the user, or null. The server throws
 * these as `ConvexError` with a string. All other errors are faults, and
 * production hides their text. See docs/errors.md.
 */
export function getUserErrorMessage(error: unknown): string | null {
  return error instanceof ConvexError && typeof error.data === "string" ? error.data : null;
}

/** What to tell the user about an error. A fault gets a reference for the logs. */
export function getErrorMessage(error: unknown): string {
  const message = getUserErrorMessage(error);
  if (message !== null) return message;
  const reference = getErrorReference(error);
  return reference === null
    ? "Something went wrong. Try again."
    : `Something went wrong. Try again. Reference for the admin: ${reference}`;
}
