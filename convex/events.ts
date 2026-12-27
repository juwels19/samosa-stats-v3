import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  type ActionCtx,
  type QueryCtx,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import {
  type DiscordMessageKind,
  type EventDiscordMessage,
  getEventDiscordMessage,
  getResultsDiscordMessage,
  postDiscordMessage,
} from "./lib/events/discord";
import type { EventStatusNotification } from "./lib/events/types";
import { isStatusAdvance } from "./lib/mocks/mock_events";
import { discordMessageFields } from "./lib/mocks/validators";
import {
  assertCategoriesBelongToSeason,
  assertEventDoesNotExistForSeason,
  getActiveSeason,
  getTeamSyncDetailsForEvent,
} from "./lib/events/data";
import { cancelEventJobs, deleteEventWithData, getPendingEventJobs } from "./lib/events/delete_event";
import { normalizeEventCode } from "./lib/events/normalize_event_code";
import {
  CLOSE_STEP_INDEX,
  getEventStatusTransitionTimestamps,
  getJobStatus,
  getScheduledStatus,
  scheduleEventStatusTransitions,
} from "./lib/events/scheduling";
import { canEditEvent, getStatusChangeIssue, isAnnouncedStatus } from "./lib/events/status_rules";
import { moveEventDates } from "./lib/events/update_event";
import {
  sortCategoriesByText,
  sortEventsByStartDate,
  sortEventsForDashboard,
} from "./lib/events/sort";
import {
  canRefreshTeamsForEvent,
  syncEventTeams,
} from "./lib/events/team_sync";
import {
  categoryValidator,
  dashboardEventValidator,
  eventStatusNotificationValidator,
  eventStatusValidator,
  adminEventValidator,
  frcEventTeamValidator,
  seasonValidator,
  teamSyncDetailsValidator,
  teamSyncResultValidator,
  validateEventFields,
} from "./lib/events/validators";
import { getResultsStatus } from "./lib/scoring/event_db";
import { getCurrentUser } from "./users";
import { getTeamsForYearAndCode } from "../src/lib/fetch/frc-events";

export const list = query({
  args: {},
  returns: v.object({
    activeSeason: v.union(seasonValidator, v.null()),
    globalCategories: v.array(categoryValidator),
    seasonCategories: v.array(categoryValidator),
    events: v.array(adminEventValidator),
    approvedPlayerCount: v.optional(v.number()),
  }),
  handler: async (ctx) => {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can view events.");
    }

    const activeSeason = await getActiveSeason(ctx);

    if (activeSeason === null) {
      return {
        activeSeason,
        globalCategories: [],
        seasonCategories: [],
        events: [],
        approvedPlayerCount: 0,
      };
    }

    const categories = await ctx.db
      .query("categories")
      .withIndex("bySeason", (q) => q.eq("season", activeSeason._id))
      .collect();
    const events = await ctx.db
      .query("events")
      .withIndex("bySeason", (q) => q.eq("season", activeSeason._id))
      .collect();

    return {
      activeSeason,
      globalCategories: sortCategoriesByText(
        categories.filter((category) => category.isGlobal),
      ),
      seasonCategories: sortCategoriesByText(
        categories.filter((category) => !category.isGlobal),
      ),
      events: await Promise.all(
        sortEventsByStartDate(events).map(async (event) => {
          const [eventTeams, picks, resultsStatus] = await Promise.all([
            ctx.db
              .query("eventTeams")
              .withIndex("byEvent", (q) => q.eq("event", event._id))
              .collect(),
            ctx.db
              .query("picks")
              .withIndex("byEvent", (q) => q.eq("event", event._id))
              .collect(),
            getResultsStatus(ctx, event._id),
          ]);
          return {
            ...event,
            teamCount: eventTeams.length,
            pickCount: picks.length,
            hasFinalResults: resultsStatus === "final",
          };
        }),
      ),
      approvedPlayerCount: (await ctx.db.query("users").collect()).filter(
        (user) => user.isApproved && user.isMock !== true,
      ).length,
    };
  },
});

export const listForDashboard = query({
  args: {},
  returns: v.object({
    activeSeason: v.union(seasonValidator, v.null()),
    events: v.array(dashboardEventValidator),
  }),
  handler: async (ctx) => {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser) {
      throw new ConvexError("Sign in to view dashboard events.");
    }

    if (!currentUser.isApproved && !currentUser.isAdmin) {
      throw new ConvexError("Approved access is required to view dashboard events.");
    }

    const activeSeason = await getActiveSeason(ctx);

    if (activeSeason === null) {
      return {
        activeSeason,
        events: [],
      };
    }

    const events = await ctx.db
      .query("events")
      .withIndex("bySeason", (q) => q.eq("season", activeSeason._id))
      .collect();

    const eventsWithSubmittedPicks = await Promise.all(
      events.map(async (event) => {
        const pick = await ctx.db
          .query("picks")
          .withIndex("byUserAndEvent", (q) =>
            q.eq("user", currentUser._id).eq("event", event._id),
          )
          .first();

        return {
          ...event,
          hasSubmittedPicks: pick !== null,
        };
      }),
    );

    return {
      activeSeason,
      events: sortEventsForDashboard(eventsWithSubmittedPicks),
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    displayName: v.string(),
    eventCode: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    numberOfTeamPicks: v.int64(),
    numberOfCategoryPicks: v.int64(),
    categories: v.array(v.id("categories")),
    teams: v.array(frcEventTeamValidator),
  },
  returns: v.id("events"),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can create events.");
    }

    const activeSeason = await getActiveSeason(ctx);

    if (activeSeason === null) {
      throw new ConvexError("Choose an active season before adding events.");
    }

    const name = args.name.trim();
    const displayName = args.displayName.trim();
    const eventCode = normalizeEventCode(args.eventCode);
    const startDate = args.startDate.trim();
    const endDate = args.endDate.trim();

    validateEventFields({
      name,
      displayName,
      eventCode,
      startDate,
      endDate,
      numberOfTeamPicks: args.numberOfTeamPicks,
      numberOfCategoryPicks: args.numberOfCategoryPicks,
      categories: args.categories,
    });

    await assertEventDoesNotExistForSeason(ctx, eventCode, activeSeason._id);
    await assertCategoriesBelongToSeason(ctx, args.categories, activeSeason._id);

    const transitionTimestamps = getEventStatusTransitionTimestamps({
      startDate,
      endDate,
    });
    const now = Date.now();
    const eventId = await ctx.db.insert("events", {
      name,
      displayName,
      season: activeSeason._id,
      eventCode,
      startDate,
      endDate,
      numberOfTeamPicks: args.numberOfTeamPicks,
      numberOfCategoryPicks: args.numberOfCategoryPicks,
      categories: args.categories,
      status: getScheduledStatus(transitionTimestamps, now),
    });

    await scheduleEventStatusTransitions(ctx, {
      eventId,
      transitionTimestamps,
      after: now,
    });
    await syncEventTeams(ctx, eventId, args.teams);

    return eventId;
  },
});

/**
 * Deletes an event with its scheduled steps, picks, winners and draft results.
 * Refused while the results are final, because they count on the leaderboard.
 */
export const deleteEvent = mutation({
  args: { eventId: v.id("events") },
  returns: v.null(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can delete events.");
    }
    if ((await ctx.db.get(args.eventId)) === null) {
      throw new ConvexError("Event not found.");
    }
    if ((await getResultsStatus(ctx, args.eventId)) === "final") {
      throw new ConvexError("The results are final. Reopen them before you delete the event.");
    }

    await deleteEventWithData(ctx, args.eventId);
    return null;
  },
});

/**
 * Cancels an event's scheduled steps and keeps the event. Run it from the CLI.
 * After this, the event's status changes only when you run `setStatus`.
 */
export const cancelScheduledSteps = internalMutation({
  args: { eventId: v.id("events") },
  returns: v.object({ cancelledCount: v.number() }),
  async handler(ctx, args) {
    return { cancelledCount: await cancelEventJobs(ctx, args.eventId) };
  },
});

/** Edits an event before its submissions open. New dates schedule its steps again. */
export const update = mutation({
  args: {
    eventId: v.id("events"),
    name: v.string(),
    displayName: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    numberOfTeamPicks: v.int64(),
    numberOfCategoryPicks: v.int64(),
    categories: v.array(v.id("categories")),
  },
  returns: v.null(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can update events.");
    }

    const event = await ctx.db.get(args.eventId);

    if (event === null) {
      throw new ConvexError("Event not found.");
    }

    if (!canEditEvent(event.status)) {
      throw new ConvexError("An event can only be edited before its submissions open.");
    }

    const name = args.name.trim();
    const displayName = args.displayName.trim();
    const { numberOfTeamPicks, numberOfCategoryPicks, categories } = args;
    const startDate = args.startDate.trim();
    const endDate = args.endDate.trim();

    validateEventFields({
      name,
      displayName,
      eventCode: event.eventCode,
      startDate,
      endDate,
      numberOfTeamPicks,
      numberOfCategoryPicks,
      categories,
    });
    await assertCategoriesBelongToSeason(ctx, categories, event.season);

    await ctx.db.patch(event._id, {
      name,
      displayName,
      numberOfTeamPicks,
      numberOfCategoryPicks,
      categories,
    });
    await moveEventDates(ctx, event, { startDate, endDate });

    return null;
  },
});

/** The status changes an event still has scheduled, in order. */
export const getScheduledStatusChanges = query({
  args: { eventId: v.id("events") },
  returns: v.array(v.object({ status: eventStatusValidator, at: v.number() })),
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can view an event's schedule.");
    }
    return (await getPendingEventJobs(ctx, args.eventId))
      .flatMap((job) => {
        const status = getJobStatus(job);
        return status === null ? [] : [{ status, at: job.scheduledTime }];
      })
      .toSorted((a, b) => a.at - b.at);
  },
});

/**
 * Sets an event's status by hand, forward or back. The schedule stays: a
 * later scheduled step still runs when it moves the status forward.
 */
export const overrideStatus = mutation({
  args: {
    eventId: v.id("events"),
    status: eventStatusValidator,
    /** Post the status's message to Discord. */
    announce: v.boolean(),
  },
  returns: v.null(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can change an event's status.");
    }
    const event = await ctx.db.get(args.eventId);
    if (event === null) {
      throw new ConvexError("Event not found.");
    }
    const [resultsStatus, picks] = await Promise.all([
      getResultsStatus(ctx, event._id),
      ctx.db
        .query("picks")
        .withIndex("byEvent", (q) => q.eq("event", event._id))
        .collect(),
    ]);
    const issue = getStatusChangeIssue({
      current: event.status,
      next: args.status,
      isFinal: resultsStatus === "final",
      isMock: event.mock !== undefined,
      pickCount: picks.length,
    });
    if (issue !== null) {
      throw new ConvexError(issue);
    }

    await ctx.db.patch(event._id, {
      status: args.status,
      // An upcoming event uses the current version of each category.
      ...(args.status === "UPCOMING" ? { categoryVersions: undefined } : {}),
    });

    // The scheduled close step refreshes the teams, so this does too.
    const refreshTeams =
      args.status === "SUBMISSIONS_CLOSED" && isStatusAdvance(event.status, args.status);
    const announce = args.announce && isAnnouncedStatus(args.status) ? args.status : null;
    if (refreshTeams || announce !== null) {
      await ctx.scheduler.runAfter(0, internal.events.finishStatusOverride, {
        eventId: event._id,
        refreshTeams,
        announce,
      });
    }
    return null;
  },
});

/** The slow work after `overrideStatus`: the team refresh and the Discord message. */
export const finishStatusOverride = internalAction({
  args: {
    eventId: v.id("events"),
    refreshTeams: v.boolean(),
    announce: v.union(
      v.literal("SUBMISSIONS_OPEN"),
      v.literal("SUBMISSIONS_CLOSED"),
      v.literal("ONGOING"),
      v.null(),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (args.refreshTeams) await refreshTeamsFromFrcEvents(ctx, args.eventId);
    if (args.announce === null) return null;
    const event = await ctx.runQuery(internal.events.getForNotification, { eventId: args.eventId });
    if (event !== null) await notifyDiscord(ctx, event, args.announce);
    return null;
  },
});

export const refreshTeams = mutation({
  args: {
    eventId: v.id("events"),
    teams: v.array(frcEventTeamValidator),
  },
  returns: teamSyncResultValidator,
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can refresh event teams.");
    }

    const event = await ctx.db.get(args.eventId);

    if (event === null) {
      throw new ConvexError("Event not found.");
    }

    if (!canRefreshTeamsForEvent(event.status)) {
      throw new ConvexError(
        "Teams can only be refreshed for upcoming events or open submissions.",
      );
    }

    return await syncEventTeams(ctx, args.eventId, args.teams);
  },
});

export const announceSubmissionsOpen = internalAction({
  args: {
    eventId: v.id("events"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const event = await ctx.runMutation(internal.events.setStatus, {
      eventId: args.eventId,
      status: "SUBMISSIONS_OPEN",
    });
    if (event === null) return null;

    await notifyDiscord(ctx, event, "SUBMISSIONS_OPEN");
    return null;
  },
});

export const announceSubmissionsClosed = internalAction({
  args: {
    eventId: v.id("events"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const event = await ctx.runMutation(internal.events.setStatus, {
      eventId: args.eventId,
      status: "SUBMISSIONS_CLOSED",
    });
    if (event === null) return null;

    await refreshTeamsFromFrcEvents(ctx, args.eventId);
    await notifyDiscord(ctx, event, "SUBMISSIONS_CLOSED");
    return null;
  },
});

/** Gets the final team list when submissions close. A failure does not stop the close. */
async function refreshTeamsFromFrcEvents(ctx: ActionCtx, eventId: Id<"events">) {
  try {
    const teamSyncDetails = await ctx.runQuery(internal.events.getTeamSyncDetails, { eventId });
    const teams = await getTeamsForYearAndCode({
      year: teamSyncDetails.seasonYear,
      eventCode: teamSyncDetails.eventCode,
    });
    await ctx.runMutation(internal.events.syncTeams, { eventId, teams });
  } catch (error) {
    console.warn("Unable to refresh event teams before closing submissions.", { eventId, error });
  }
}

export const announceOngoing = internalAction({
  args: {
    eventId: v.id("events"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const event = await ctx.runMutation(internal.events.setStatus, {
      eventId: args.eventId,
      status: "ONGOING",
    });
    if (event === null) return null;

    await notifyDiscord(ctx, event, "ONGOING");
    return null;
  },
});

export const sendPickSubmissionReminder = internalAction({
  args: {
    eventId: v.id("events"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const event = await ctx.runQuery(internal.events.getForNotification, {
      eventId: args.eventId,
    });
    if (event === null) return null;
    // An admin can open or close submissions by hand before the reminder.
    if (event.status !== "SUBMISSIONS_OPEN" && !event.isMock) return null;

    await notifyDiscord(ctx, event, "PICK_REMINDER");
    return null;
  },
});

/**
 * Sends a message to DISCORD_WEBHOOK_URL and logs it. Mock events use the
 * same webhook. A failed send still throws, so the scheduler shows it.
 */
async function notifyDiscord(
  ctx: ActionCtx,
  event: EventStatusNotification,
  kind: Exclude<DiscordMessageKind, "RESULTS_FINAL">,
) {
  await sendDiscordMessage(ctx, event, kind, getEventDiscordMessage(kind, event));
}

/** Posts a message to the Discord webhook and logs it. Throws when the post fails. */
async function sendDiscordMessage(
  ctx: ActionCtx,
  event: EventStatusNotification,
  kind: DiscordMessageKind,
  message: EventDiscordMessage,
) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  let error: string | undefined;

  if (url === undefined) {
    error = "DISCORD_WEBHOOK_URL is not configured.";
  } else {
    try {
      await postDiscordMessage(url, message);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "The Discord webhook failed.";
    }
  }

  await ctx.runMutation(internal.events.logDiscordMessage, {
    event: event._id,
    eventName: event.displayName,
    kind,
    content: message.content,
    title: message.embeds[0].title,
    description: message.embeds[0].description,
    isMock: event.isMock,
    status: error === undefined ? "sent" : "failed",
    ...(error === undefined ? {} : { error }),
  });

  if (error !== undefined) {
    throw new Error(error);
  }
}

/**
 * Posts the top 3 scores of an event to Discord. Finalize schedules this, so a
 * failed post does not undo the final results.
 */
export const announceFinalResults = internalAction({
  args: { eventId: v.id("events") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const data = await ctx.runQuery(internal.events.getFinalResultsForNotification, {
      eventId: args.eventId,
    });
    if (data === null) return null;
    await sendDiscordMessage(
      ctx,
      data.event,
      "RESULTS_FINAL",
      getResultsDiscordMessage(data.event, data.scores),
    );
    return null;
  },
});

export const getFinalResultsForNotification = internalQuery({
  args: { eventId: v.id("events") },
  returns: v.union(
    v.object({
      event: eventStatusNotificationValidator,
      scores: v.array(v.object({ name: v.string(), total: v.number() })),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    if (event === null) return null;
    const scores = await ctx.db
      .query("eventScores")
      .withIndex("byEvent", (q) => q.eq("event", event._id))
      .collect();
    return {
      event: await toNotification(ctx, event),
      scores: scores.map((score) => ({ name: score.name, total: score.total })),
    };
  },
});

export const logDiscordMessage = internalMutation({
  args: discordMessageFields,
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.insert("discordMessages", args);
    return null;
  },
});

/**
 * Moves an event forward to a status. Returns null, and changes nothing, when
 * the event was deleted or is already at or after that status.
 */
export const setStatus = internalMutation({
  args: {
    eventId: v.id("events"),
    status: eventStatusValidator,
  },
  returns: v.union(eventStatusNotificationValidator, v.null()),
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);

    if (event === null || !isStatusAdvance(event.status, args.status)) {
      return null;
    }

    await ctx.db.patch(args.eventId, {
      status: args.status,
    });

    return await toNotification(ctx, { ...event, status: args.status });
  },
});

export const getForNotification = internalQuery({
  args: {
    eventId: v.id("events"),
  },
  returns: v.union(eventStatusNotificationValidator, v.null()),
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    return event === null ? null : await toNotification(ctx, event);
  },
});

async function toNotification(
  ctx: QueryCtx,
  event: Doc<"events">,
): Promise<EventStatusNotification> {
  return {
    name: event.name,
    submissionsCloseAt: await getSubmissionsCloseAt(ctx, event),
    _id: event._id,
    displayName: event.displayName,
    eventCode: event.eventCode,
    startDate: event.startDate,
    endDate: event.endDate,
    status: event.status,
    isMock: event.mock !== undefined,
  };
}

/**
 * When submissions close. A mock event closes at its scheduled close step.
 * A real event closes at its normal time.
 */
async function getSubmissionsCloseAt(ctx: QueryCtx, event: Doc<"events">) {
  const closeJobId = event.mock?.scheduledJobs[CLOSE_STEP_INDEX];
  const closeJob = closeJobId === undefined ? null : await ctx.db.system.get(closeJobId);
  return (
    closeJob?.scheduledTime ??
    getEventStatusTransitionTimestamps({
      startDate: event.startDate,
      endDate: event.endDate,
    }).submissionsClosed
  );
}

export const getTeamSyncDetails = internalQuery({
  args: {
    eventId: v.id("events"),
  },
  returns: teamSyncDetailsValidator,
  handler: async (ctx, args) => {
    return await getTeamSyncDetailsForEvent(ctx, args.eventId);
  },
});

export const syncTeams = internalMutation({
  args: {
    eventId: v.id("events"),
    teams: v.array(frcEventTeamValidator),
  },
  returns: teamSyncResultValidator,
  handler: async (ctx, args) => {
    return await syncEventTeams(ctx, args.eventId, args.teams);
  },
});
