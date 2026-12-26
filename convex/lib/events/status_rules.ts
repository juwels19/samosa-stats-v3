import type { EventStatus } from "./types";

/** An event can be edited until its submissions open. */
export function canEditEvent(status: EventStatus) {
  return status === "UPCOMING";
}

/** Why an admin can't set this status, or null when they can. */
export function getStatusChangeIssue({
  current,
  next,
  isFinal,
  isMock,
  pickCount,
}: {
  current: EventStatus;
  next: EventStatus;
  isFinal: boolean;
  isMock: boolean;
  pickCount: number;
}): string | null {
  if (isMock) return "Change a mock event's status on the Testing page.";
  if (isFinal) return "The results are final. Reopen them before you change the status.";
  if (current === next) return "The event already has this status.";
  if (next === "UPCOMING" && pickCount > 0) {
    return "Players have submitted picks, so the event can't go back to Upcoming.";
  }
  return null;
}

/** The statuses that have a Discord message. */
export type AnnouncedStatus = "SUBMISSIONS_OPEN" | "SUBMISSIONS_CLOSED" | "ONGOING";

export function isAnnouncedStatus(status: EventStatus): status is AnnouncedStatus {
  return status === "SUBMISSIONS_OPEN" || status === "SUBMISSIONS_CLOSED" || status === "ONGOING";
}

/** True when both dates are the same day. Saved dates can have a time after the day. */
export function isSameDay(a: string, b: string) {
  return a.slice(0, 10) === b.slice(0, 10);
}
