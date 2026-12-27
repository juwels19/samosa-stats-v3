import { ConvexError } from "convex/values";

import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { cancelEventJobs } from "./delete_event";
import {
  getEventStatusTransitionTimestamps,
  getScheduledStatus,
  scheduleEventStatusTransitions,
} from "./scheduling";
import { isSameDay } from "./status_rules";

/**
 * Moves an event to new dates: cancels its scheduled steps, schedules them
 * again and sets the status the new dates give. Does nothing when the dates
 * are the same, so an event whose steps were cancelled stays without steps.
 */
export async function moveEventDates(
  ctx: MutationCtx,
  event: Doc<"events">,
  { startDate, endDate }: { startDate: string; endDate: string },
) {
  if (isSameDay(event.startDate, startDate) && isSameDay(event.endDate, endDate)) return;
  if (event.mock !== undefined) {
    throw new ConvexError("A mock event's dates can't change.");
  }

  const transitionTimestamps = getEventStatusTransitionTimestamps({ startDate, endDate });
  const now = Date.now();
  await cancelEventJobs(ctx, event._id);
  await ctx.db.patch(event._id, {
    // The same format that FRC Events uses.
    startDate: `${startDate.slice(0, 10)}T00:00:00`,
    endDate: `${endDate.slice(0, 10)}T23:59:59`,
    status: getScheduledStatus(transitionTimestamps, now),
  });
  await scheduleEventStatusTransitions(ctx, {
    eventId: event._id,
    transitionTimestamps,
    after: now,
  });
}
