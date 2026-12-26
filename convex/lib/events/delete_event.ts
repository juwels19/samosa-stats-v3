import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { replacePickSelections } from "../picks/replace_pick_selections";

/** Deletes picks with their teams, categories and score adjustments. */
export async function deletePicks(ctx: MutationCtx, picks: readonly Doc<"picks">[]) {
  for (const pick of picks) {
    await replacePickSelections(ctx, { pickId: pick._id, teamIds: [], categoryIds: [] });
    const adjustments = await ctx.db
      .query("scoreAdjustments")
      .withIndex("byPick", (q) => q.eq("pick", pick._id))
      .collect();
    for (const adjustment of adjustments) {
      await ctx.db.delete(adjustment._id);
    }
    await ctx.db.delete(pick._id);
  }
}

/** True when a scheduled function was called with this event. */
export function isJobForEvent(args: readonly unknown[], eventId: Id<"events">) {
  return args.some(
    (arg) =>
      typeof arg === "object" && arg !== null && "eventId" in arg && arg.eventId === eventId,
  );
}

/** The event's scheduled steps that have not run. */
export async function getPendingEventJobs(ctx: QueryCtx, eventId: Id<"events">) {
  // Convex deletes old jobs by itself, so this table stays small.
  const jobs = await ctx.db.system.query("_scheduled_functions").collect();
  return jobs.filter((job) => job.state.kind === "pending" && isJobForEvent(job.args, eventId));
}

/** Cancels the event's scheduled steps that have not run. Returns how many. */
export async function cancelEventJobs(ctx: MutationCtx, eventId: Id<"events">) {
  const jobs = await getPendingEventJobs(ctx, eventId);
  for (const job of jobs) {
    await ctx.scheduler.cancel(job._id);
  }
  return jobs.length;
}

/**
 * Deletes an event with its scheduled steps, teams, picks, winners and
 * results. The Discord log stays. The caller checks if it is allowed.
 */
export async function deleteEventWithData(ctx: MutationCtx, eventId: Id<"events">) {
  await cancelEventJobs(ctx, eventId);

  const [teams, picks, winners, points, results, scores, adjustments, suggestions] =
    await Promise.all([
      ctx.db.query("eventTeams").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db.query("picks").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db.query("categoryWinners").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db.query("categoryPoints").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db.query("eventResults").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db.query("eventScores").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db.query("scoreAdjustments").withIndex("byEvent", (q) => q.eq("event", eventId)).collect(),
      ctx.db
        .query("displayNameSuggestionCounts")
        .filter((q) => q.eq(q.field("event"), eventId))
        .collect(),
    ]);
  const pickIds = new Set(picks.map((pick) => pick._id));
  await deletePicks(ctx, picks);
  const rows = [
    ...teams,
    ...winners,
    ...points,
    ...results,
    ...scores,
    // deletePicks deleted the other adjustments.
    ...adjustments.filter((row) => !pickIds.has(row.pick)),
    ...suggestions,
  ];
  for (const row of rows) {
    await ctx.db.delete(row._id);
  }
  await ctx.db.delete(eventId);
}
