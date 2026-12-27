import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  SUGGESTIONS_PER_SUBMISSION,
  generateDisplayName,
  type DisplayNameContext,
} from "./lib/picks/display_name";
import {
  getEventSubmissionData,
  getGlobalCategoryIdsForEvent,
} from "./lib/picks/get_event_submission_data";
import { assertCanSubmitPick } from "./lib/picks/pick_permissions";
import { randomizePickSelections } from "./lib/picks/randomize_pick_selections";
import { replacePickSelections } from "./lib/picks/replace_pick_selections";
import { validatePickSubmission } from "./lib/picks/validate_pick_submission";
import { pickSubmissionDataValidator } from "./lib/picks/validators";
import { getDisplayNameSuggestionSettings } from "./lib/ai_settings";
import { getCurrentUser } from "./users";

export const getForEventSubmission = query({
  args: {
    eventCode: v.string(),
  },
  returns: pickSubmissionDataValidator,
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser) {
      throw new ConvexError("Sign in to submit picks.");
    }

    if (!currentUser.isApproved && !currentUser.isAdmin) {
      throw new ConvexError("Approved access is required to submit picks.");
    }

    return await getEventSubmissionData(ctx, {
      eventCode: args.eventCode,
      userId: currentUser._id,
    });
  },
});

/** Saves the picks a player chose. Replaces the player's earlier picks. */
export const submit = mutation({
  args: {
    eventCode: v.string(),
    teamIds: v.array(v.id("teams")),
    categoryIds: v.array(v.id("categories")),
    displayName: v.optional(v.string()),
  },
  returns: v.id("picks"),
  handler: async (ctx, args) => {
    const submission = await getSubmissionOrThrow(ctx, args.eventCode);
    assertCanSubmitPick({
      status: submission.data.event.status,
      existingPick: submission.data.existingPick,
      isRandom: false,
    });
    return await savePick(ctx, submission, {
      teamIds: args.teamIds,
      categoryIds: args.categoryIds,
      displayName: args.displayName,
      isRandom: false,
    });
  },
});

/**
 * Makes and saves a random pick. The server chooses the teams and categories,
 * so a player can't choose them and call the pick random.
 */
export const submitRandom = mutation({
  args: {
    eventCode: v.string(),
    displayName: v.optional(v.string()),
    /** False refuses when the player already has picks for the event. */
    replaceExisting: v.boolean(),
  },
  returns: v.id("picks"),
  handler: async (ctx, args) => {
    const submission = await getSubmissionOrThrow(ctx, args.eventCode);
    const { event, teams, categories, existingPick } = submission.data;
    assertCanSubmitPick({ status: event.status, existingPick, isRandom: true });
    if (existingPick !== null && !args.replaceExisting) {
      throw new ConvexError("You already have picks for this event.");
    }

    const numberOfTeamPicks = Number(event.numberOfTeamPicks);
    const numberOfCategoryPicks = Number(event.numberOfCategoryPicks);
    if (teams.length < numberOfTeamPicks || categories.length < numberOfCategoryPicks) {
      throw new ConvexError("This event does not have enough teams or categories yet.");
    }

    return await savePick(ctx, submission, {
      teamIds: randomizePickSelections({
        ids: teams.map((team) => team._id),
        count: numberOfTeamPicks,
      }),
      categoryIds: randomizePickSelections({
        ids: categories.map((category) => category._id),
        count: numberOfCategoryPicks,
      }),
      displayName: args.displayName,
      isRandom: true,
    });
  },
});

/** The signed-in player and the event they submit picks for. */
async function getSubmissionOrThrow(ctx: MutationCtx, eventCode: string) {
  const currentUser = await getCurrentUser(ctx);

  if (!currentUser) {
    throw new ConvexError("Sign in to submit picks.");
  }

  if (!currentUser.isApproved && !currentUser.isAdmin) {
    throw new ConvexError("Approved access is required to submit picks.");
  }

  const data = await getEventSubmissionData(ctx, { eventCode, userId: currentUser._id });
  const event = data === null ? null : await ctx.db.get(data.event._id);

  if (data === null || event === null) {
    throw new ConvexError("Event not found.");
  }

  return { userId: currentUser._id, event, data };
}

/** Checks and saves a pick. A player has one pick for each event at most. */
async function savePick(
  ctx: MutationCtx,
  { userId, event, data }: Awaited<ReturnType<typeof getSubmissionOrThrow>>,
  picks: {
    teamIds: Id<"teams">[];
    categoryIds: Id<"categories">[];
    displayName: string | undefined;
    isRandom: boolean;
  },
) {
  const displayName = normalizeDisplayName(picks.displayName);
  const globalCategoryIds = await getGlobalCategoryIdsForEvent(ctx, event.categories);

  validatePickSubmission({
    event: data.event,
    eventTeamIds: data.teams.map((team) => team._id),
    selectableCategoryIds: data.categories.map((category) => category._id),
    globalCategoryIds,
    teamIds: picks.teamIds,
    categoryIds: picks.categoryIds,
    displayName,
  });

  // Globals are always applied; only season picks count toward numberOfCategoryPicks.
  const categoryIds = [...globalCategoryIds, ...picks.categoryIds];
  const fields = { displayName, isRandom: picks.isRandom, categories: categoryIds };
  let pickId = data.existingPick?._id;
  if (pickId === undefined) {
    pickId = await ctx.db.insert("picks", { event: event._id, user: userId, ...fields });
  } else {
    await ctx.db.patch(pickId, fields);
  }

  await replacePickSelections(ctx, { pickId, teamIds: picks.teamIds, categoryIds });
  return pickId;
}

function normalizeDisplayName(displayName: string | undefined) {
  const trimmedDisplayName = displayName?.trim();

  return trimmedDisplayName === "" ? undefined : trimmedDisplayName;
}

const displayNameContextValidator = v.object({
  eventName: v.string(),
  teams: v.array(v.object({ number: v.number(), name: v.string() })),
  categories: v.array(v.string()),
});

async function getDisplayNameContext(
  ctx: QueryCtx,
  {
    event,
    teamIds,
    categoryIds,
  }: {
    event: Doc<"events">;
    teamIds: Id<"teams">[];
    categoryIds: Id<"categories">[];
  },
): Promise<DisplayNameContext> {
  const [teams, categories] = await Promise.all([
    Promise.all(teamIds.map(async (id) => await ctx.db.get(id))),
    Promise.all(categoryIds.map(async (id) => await ctx.db.get(id))),
  ]);
  return {
    eventName: event.name,
    teams: teams
      .filter((team) => team !== null)
      .map((team) => ({ number: Number(team.number), name: team.name })),
    categories: categories
      .filter((category) => category !== null)
      .map((category) => category.text),
  };
}

/**
 * Counts one suggestion for the player's submission and gets what the model
 * needs. Throws when the player can't submit picks or used all suggestions
 * for this event.
 */
export const startDisplayNameSuggestion = internalMutation({
  args: {
    eventCode: v.string(),
    teamIds: v.array(v.id("teams")),
    categoryIds: v.array(v.id("categories")),
  },
  returns: displayNameContextValidator,
  handler: async (ctx, args) => {
    const settings = await getDisplayNameSuggestionSettings(ctx);
    if (!settings.enabled) {
      throw new ConvexError("Name suggestions are turned off.");
    }
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser) {
      throw new ConvexError("Sign in to get a name suggestion.");
    }
    if (!currentUser.isApproved && !currentUser.isAdmin) {
      throw new ConvexError("Approved access is required to get a name suggestion.");
    }

    const submissionData = await getEventSubmissionData(ctx, {
      eventCode: args.eventCode,
      userId: currentUser._id,
    });
    const event =
      submissionData === null ? null : await ctx.db.get(submissionData.event._id);
    if (event === null) {
      throw new ConvexError("Event not found.");
    }

    const usage = await ctx.db
      .query("displayNameSuggestionCounts")
      .withIndex("byUserAndEvent", (q) => q.eq("user", currentUser._id).eq("event", event._id))
      .unique();
    if ((usage?.count ?? 0) >= SUGGESTIONS_PER_SUBMISSION) {
      throw new ConvexError(
        `You used all ${SUGGESTIONS_PER_SUBMISSION} name suggestions for this event. Type a name instead.`,
      );
    }
    if (usage === null) {
      await ctx.db.insert("displayNameSuggestionCounts", {
        user: currentUser._id,
        event: event._id,
        count: 1,
      });
    } else {
      await ctx.db.patch(usage._id, { count: usage.count + 1 });
    }

    const context = await getDisplayNameContext(ctx, {
      event,
      teamIds: args.teamIds,
      categoryIds: args.categoryIds,
    });
    return context;
  },
});

/** An AI display name for the picks the player has selected so far. */
export const suggestDisplayName = action({
  args: {
    eventCode: v.string(),
    teamIds: v.array(v.id("teams")),
    categoryIds: v.array(v.id("categories")),
  },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    const context = await ctx.runMutation(internal.picks.startDisplayNameSuggestion, args);
    return await generateDisplayName(context);
  },
});

export const getDisplayNameSettings = internalQuery({
  args: {},
  returns: v.object({ enabled: v.boolean() }),
  handler: async (ctx) => await getDisplayNameSuggestionSettings(ctx),
});

export const getPickNameContext = internalQuery({
  args: { pickId: v.id("picks") },
  returns: v.union(displayNameContextValidator, v.null()),
  handler: async (ctx, args) => {
    const pick = await ctx.db.get(args.pickId);
    const event = pick === null ? null : await ctx.db.get(pick.event);
    if (pick === null || event === null) return null;
    const pickTeams = await ctx.db
      .query("pickTeams")
      .withIndex("byPick", (q) => q.eq("pick", pick._id))
      .collect();
    return await getDisplayNameContext(ctx, {
      event,
      teamIds: pickTeams.map((row) => row.team),
      categoryIds: pick.categories,
    });
  },
});

export const setPickDisplayName = internalMutation({
  args: { pickId: v.id("picks"), displayName: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if ((await ctx.db.get(args.pickId)) !== null) {
      await ctx.db.patch(args.pickId, { displayName: args.displayName });
    }
    return null;
  },
});

/**
 * Gives AI names to picks, for example new mock picks. A pick keeps its old
 * name when the model fails or suggestions are off.
 */
export const nameGeneratedPicks = internalAction({
  args: { pickIds: v.array(v.id("picks")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const settings = await ctx.runQuery(internal.picks.getDisplayNameSettings, {});
    if (!settings.enabled) return null;
    const results = await Promise.allSettled(
      args.pickIds.map(async (pickId) => {
        const context = await ctx.runQuery(internal.picks.getPickNameContext, { pickId });
        if (context === null) return;
        const displayName = await generateDisplayName(context);
        await ctx.runMutation(internal.picks.setPickDisplayName, { pickId, displayName });
      }),
    );
    for (const result of results) {
      if (result.status === "rejected") {
        console.warn("A pick did not get an AI name.", result.reason);
      }
    }
    return null;
  },
});
