import { ConvexError } from "convex/values";
import {
  addDays,
  format,
  isValid,
  parseISO,
  subDays,
} from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { EVENT_TIME_ZONE } from "./constants";
import type { EventStatus, EventStatusTransitionTimestamps } from "./types";

/** The position of the close step in the ids that the scheduler returns. */
export const CLOSE_STEP_INDEX = 2;

/**
 * Schedules each status change. Returns the scheduled function ids, in step
 * order. Steps before `after` are left out, so an event that is added late
 * does not run its old steps or send their Discord messages.
 */
export async function scheduleEventStatusTransitions(
  ctx: MutationCtx,
  {
    eventId,
    transitionTimestamps: times,
    after = -Infinity,
  }: {
    eventId: Id<"events">;
    transitionTimestamps: EventStatusTransitionTimestamps;
    after?: number;
  },
): Promise<Id<"_scheduled_functions">[]> {
  const { scheduler } = ctx;
  const steps = [
    {
      at: times.submissionsOpen,
      run: () =>
        scheduler.runAt(times.submissionsOpen, internal.events.announceSubmissionsOpen, { eventId }),
    },
    {
      at: times.pickSubmissionReminder,
      run: () =>
        scheduler.runAt(times.pickSubmissionReminder, internal.events.sendPickSubmissionReminder, {
          eventId,
        }),
    },
    {
      at: times.submissionsClosed,
      run: () =>
        scheduler.runAt(times.submissionsClosed, internal.events.announceSubmissionsClosed, {
          eventId,
        }),
    },
    {
      at: times.ongoing,
      run: () => scheduler.runAt(times.ongoing, internal.events.announceOngoing, { eventId }),
    },
    {
      at: times.complete,
      run: () =>
        scheduler.runAt(times.complete, internal.events.setStatus, { eventId, status: "COMPLETE" }),
    },
    {
      at: times.calculateScores,
      run: () =>
        scheduler.runAt(times.calculateScores, internal.scoring.autoCalculateEventWinners, {
          eventId,
        }),
    },
  ];

  const jobIds: Id<"_scheduled_functions">[] = [];
  for (const step of steps) {
    if (step.at > after) jobIds.push(await step.run());
  }
  return jobIds;
}

/** The status a scheduled step sets. Null for a step that sets none, for example the reminder. */
export function getJobStatus(job: { name: string }): EventStatus | null {
  switch (job.name.split(":").at(-1)) {
    case "announceSubmissionsOpen":
      return "SUBMISSIONS_OPEN";
    case "announceSubmissionsClosed":
      return "SUBMISSIONS_CLOSED";
    case "announceOngoing":
      return "ONGOING";
    case "setStatus":
      return "COMPLETE";
    default:
      return null;
  }
}

/** The status an event has at a time, from its schedule. */
export function getScheduledStatus(
  times: EventStatusTransitionTimestamps,
  now: number,
): EventStatus {
  if (now >= times.complete) return "COMPLETE";
  if (now >= times.ongoing) return "ONGOING";
  if (now >= times.submissionsClosed) return "SUBMISSIONS_CLOSED";
  if (now >= times.submissionsOpen) return "SUBMISSIONS_OPEN";
  return "UPCOMING";
}

export function getEventStatusTransitionTimestamps({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}): EventStatusTransitionTimestamps {
  const startDateOnly = parseEventDate(startDate, "start date");
  const endDateOnly = parseEventDate(endDate, "end date");
  const weekBeforeStartDate = subDays(startDateOnly, 7);
  const dayBeforeStartDate = subDays(startDateOnly, 1);
  const dayAfterStartDate = addDays(startDateOnly, 1);
  const dayAfterEndDate = addDays(endDateOnly, 1);

  return {
    submissionsOpen: zonedDateTimeToTimestamp(weekBeforeStartDate, 10, 0),
    pickSubmissionReminder: zonedDateTimeToTimestamp(dayBeforeStartDate, 10, 0),
    submissionsClosed: zonedDateTimeToTimestamp(dayAfterStartDate, 9, 0),
    ongoing: zonedDateTimeToTimestamp(dayAfterStartDate, 12, 0),
    complete: zonedDateTimeToTimestamp(endDateOnly, 22, 0),
    calculateScores: zonedDateTimeToTimestamp(dayAfterEndDate, 9, 0),
  };
}

function parseEventDate(date: string, label: string) {
  const parsedDate = parseISO(date.trim().slice(0, 10));

  if (!isValid(parsedDate)) {
    throw new ConvexError(`Invalid event ${label}.`);
  }

  return parsedDate;
}

function zonedDateTimeToTimestamp(date: Date, hour: number, minute: number) {
  const zonedDateTime = `${format(date, "yyyy-MM-dd")}T${formatTimePart(
    hour,
  )}:${formatTimePart(minute)}:00`;

  return fromZonedTime(zonedDateTime, EVENT_TIME_ZONE).getTime();
}

function formatTimePart(value: number) {
  return String(value).padStart(2, "0");
}
