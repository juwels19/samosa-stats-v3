import { ConvexError } from "convex/values";

import { getUserErrorMessage } from "./get-error-message";

/**
 * What a server action returns. Next.js hides the text of every error that an
 * action throws in production, so an action returns its user errors instead.
 */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** Runs an action on the server. User errors become a result; faults are thrown. */
export async function toActionResult<T>(run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    const message = getUserErrorMessage(error);
    if (message === null) throw error;
    return { ok: false, message };
  }
}

/** Gives the data of an action in the browser, or throws its user error again. */
export async function fromActionResult<T>(result: Promise<ActionResult<T>>): Promise<T> {
  const settled = await result;
  if (!settled.ok) throw new ConvexError(settled.message);
  return settled.data;
}
