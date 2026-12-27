import { ConvexError } from "convex/values";

import type { EventStatus } from "../events/types";

/**
 * Which picks a player can submit now. See "Submission rules" in
 * docs/scoring.md. The server applies these rules, and the picks page uses
 * them to turn its controls on and off.
 */
export function getPickPermissions({
  status,
  existingPick,
}: {
  status: EventStatus;
  /** The player's saved picks for the event. Null when there are none. */
  existingPick: { isRandom: boolean } | null;
}): { canSubmitManual: boolean; canSubmitRandom: boolean } {
  // A random pick is final. A second one would let a player try until they like it.
  if (existingPick?.isRandom) {
    return { canSubmitManual: false, canSubmitRandom: false };
  }
  return {
    canSubmitManual: status === "SUBMISSIONS_OPEN",
    canSubmitRandom:
      status === "SUBMISSIONS_OPEN" ||
      (status === "SUBMISSIONS_CLOSED" && existingPick === null),
  };
}

/** Throws, with the reason, when the player can't submit this kind of pick. */
export function assertCanSubmitPick({
  status,
  existingPick,
  isRandom,
}: {
  status: EventStatus;
  existingPick: { isRandom: boolean } | null;
  isRandom: boolean;
}) {
  const { canSubmitManual, canSubmitRandom } = getPickPermissions({ status, existingPick });
  if (isRandom ? canSubmitRandom : canSubmitManual) return;

  if (status !== "SUBMISSIONS_OPEN" && status !== "SUBMISSIONS_CLOSED") {
    throw new ConvexError("Pick submissions are not open for this event.");
  }
  if (existingPick?.isRandom) {
    throw new ConvexError("You submitted a random pick for this event. You can't change it.");
  }
  if (existingPick !== null) {
    throw new ConvexError("Submissions are closed. You can't change your picks.");
  }
  throw new ConvexError("Only random picks can be submitted after submissions close.");
}

/** Other players' picks are secret until no one can submit any more. */
export function arePicksPublic(status: EventStatus) {
  return status === "ONGOING" || status === "COMPLETE";
}
