import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { eventStatusValidator } from "./lib/events/validators";
import { getEventByCode } from "./lib/picks/get_event_submission_data";
import { arePicksPublic } from "./lib/picks/pick_permissions";
import { getCategoryResults } from "./lib/results/category_results";
import { getEventCategories } from "./lib/categories/versions";
import {
  getEventResultsRow,
  getEventTeams,
  resultMatchesSource,
} from "./lib/scoring/event_db";
import { getTbaAwardType } from "./lib/scoring/sources/tba_award_types";
import { scoreLineItemValidator } from "./lib/scoring/validators";
import { getStandingsPoints, rankByValue } from "./lib/standings/standings";
import { getCurrentUser } from "./users";

/**
 * Event results for players. Draft scores and winners are for admins only:
 * players see them after an admin finalizes the results. See "Player results
 * page" in docs/scoring.md.
 */

const submissionValidator = v.object({
  pick: v.id("picks"),
  /** The name of the submission. */
  name: v.string(),
  /** The player's own name. */
  playerName: v.string(),
  imageUrl: v.union(v.string(), v.null()),
  isMock: v.boolean(),
  isRandom: v.boolean(),
  isCurrentUser: v.boolean(),
  teams: v.array(v.number()),
  /** The categories the player chose. Global categories are not in this list. */
  categories: v.array(v.id("categories")),
  /** Null until the results are final. */
  score: v.union(
    v.object({
      rank: v.number(),
      total: v.number(),
      standingsPoints: v.number(),
      lineItems: v.array(scoreLineItemValidator),
    }),
    v.null(),
  ),
});

const categoryValidator = v.object({
  _id: v.id("categories"),
  text: v.string(),
  scoringDescription: v.string(),
  isGlobal: v.boolean(),
  /** Null until the results are final. */
  result: v.union(
    v.object({
      picks: v.union(v.number(), v.null()),
      value: v.union(v.number(), v.null()),
      winners: v.array(v.object({ team: v.number(), points: v.union(v.number(), v.null()) })),
      leastUnique: v.array(v.object({ pick: v.id("picks"), points: v.number() })),
    }),
    v.null(),
  ),
});

type Submission = {
  pick: Id<"picks">;
  name: string;
  playerName: string;
  imageUrl: string | null;
  isMock: boolean;
  isRandom: boolean;
  isCurrentUser: boolean;
  teams: number[];
  categories: Id<"categories">[];
  score: {
    rank: number;
    total: number;
    standingsPoints: number;
    lineItems: Doc<"eventScores">["lineItems"];
  } | null;
};

export const getForEvent = query({
  args: { eventCode: v.string() },
  returns: v.union(
    v.object({
      event: v.object({
        name: v.string(),
        displayName: v.string(),
        eventCode: v.string(),
        startDate: v.string(),
        endDate: v.string(),
        status: eventStatusValidator,
        /** A mock event gives no standings points. */
        isMock: v.boolean(),
      }),
      /** "hidden": players can still submit, so all picks are secret. */
      state: v.union(v.literal("hidden"), v.literal("picks"), v.literal("final")),
      finalizedAt: v.union(v.number(), v.null()),
      deductionAward: v.union(
        v.object({ name: v.string(), winners: v.array(v.number()), amount: v.number() }),
        v.null(),
      ),
      teams: v.array(v.object({ number: v.number(), name: v.string() })),
      categories: v.array(categoryValidator),
      submissions: v.array(submissionValidator),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser) {
      throw new Error("Sign in to view event results.");
    }
    if (!currentUser.isApproved && !currentUser.isAdmin) {
      throw new Error("Approved access is required to view event results.");
    }

    const event = await getEventByCode(ctx, args.eventCode);
    if (event === null) return null;

    const eventInfo = {
      name: event.name,
      displayName: event.displayName,
      eventCode: event.eventCode,
      startDate: event.startDate,
      endDate: event.endDate,
      status: event.status,
      isMock: event.mock !== undefined,
    };
    if (!arePicksPublic(event.status)) {
      return {
        event: eventInfo,
        state: "hidden" as const,
        finalizedAt: null,
        deductionAward: null,
        teams: [],
        categories: [],
        submissions: [],
      };
    }

    const [categories, teams, resultsRow] = await Promise.all([
      getEventCategories(ctx, event),
      getEventTeams(ctx, event._id),
      getEventResultsRow(ctx, event._id),
    ]);
    const globalIds = new Set(
      categories.filter((category) => category.isGlobal).map((category) => category._id),
    );
    const base = {
      event: eventInfo,
      teams: teams.toSorted((a, b) => a.number - b.number),
    };
    const toCategory = (category: Doc<"categories">) => ({
      _id: category._id,
      text: category.text,
      scoringDescription: category.scoringDescription,
      isGlobal: category.isGlobal,
    });
    const sortedCategories = categories.toSorted(
      (a, b) => Number(a.isGlobal) - Number(b.isGlobal) || a.text.localeCompare(b.text),
    );

    const final = resultsRow?.status === "final" ? resultsRow.final : undefined;
    if (final === undefined) {
      return {
        ...base,
        state: "picks" as const,
        finalizedAt: null,
        deductionAward: null,
        categories: sortedCategories.map((category) => ({ ...toCategory(category), result: null })),
        submissions: await getPicks(ctx, event._id, currentUser._id, globalIds),
      };
    }

    const [submissions, winnerRows] = await Promise.all([
      getFinalSubmissions(ctx, event, currentUser._id, globalIds),
      ctx.db
        .query("categoryWinners")
        .withIndex("byEvent", (q) => q.eq("event", event._id))
        .collect(),
    ]);
    const winnerResults = new Map(winnerRows.map((row) => [row.category, row.result]));
    const categoryResults = getCategoryResults({
      categories: categories.map((category) => {
        const result = winnerResults.get(category._id) ?? null;
        return {
          id: category._id,
          isGlobal: category.isGlobal,
          winners:
            result !== null &&
            result.type !== "error" &&
            resultMatchesSource(result, category.winnerSource)
              ? result.winners
              : null,
        };
      }),
      scores: submissions.map((submission) => ({
        pick: submission.pick,
        categories: submission.categories,
        lineItems: submission.score?.lineItems ?? [],
      })),
    });

    return {
      ...base,
      state: "final" as const,
      finalizedAt: final.finalizedAt,
      deductionAward: {
        name:
          getTbaAwardType(final.deductionAwardType)?.label ??
          `Award type ${final.deductionAwardType}`,
        winners: final.awardWinners,
        amount: -final.topCatValue,
      },
      categories: sortedCategories.map((category) => ({
        ...toCategory(category),
        result: categoryResults.get(category._id) ?? null,
      })),
      submissions,
    };
  },
});

function getPlayer(user: Doc<"users"> | null) {
  const name = user === null ? "" : `${user.firstName} ${user.lastName}`.trim();
  return {
    playerName: name || "Unknown player",
    imageUrl: user?.imageUrl ?? null,
    isMock: user?.isMock === true,
  };
}

/** The picks before the results are final: the current player first, then by name. */
async function getPicks(
  ctx: QueryCtx,
  eventId: Id<"events">,
  currentUserId: Id<"users">,
  globalIds: ReadonlySet<Id<"categories">>,
): Promise<Submission[]> {
  const picks = await ctx.db
    .query("picks")
    .withIndex("byEvent", (q) => q.eq("event", eventId))
    .collect();
  const submissions = await Promise.all(
    picks.map(async (pick): Promise<Submission> => {
      const [user, pickTeams] = await Promise.all([
        ctx.db.get(pick.user),
        ctx.db
          .query("pickTeams")
          .withIndex("byPick", (q) => q.eq("pick", pick._id))
          .collect(),
      ]);
      const teams = await Promise.all(pickTeams.map(async (row) => await ctx.db.get(row.team)));
      const player = getPlayer(user);
      return {
        pick: pick._id,
        name: pick.displayName?.trim() || player.playerName,
        ...player,
        isRandom: pick.isRandom,
        isCurrentUser: pick.user === currentUserId,
        teams: teams
          .filter((team) => team !== null)
          .map((team) => Number(team.number))
          .toSorted((a, b) => a - b),
        categories: pick.categories.filter((id) => !globalIds.has(id)),
        score: null,
      };
    }),
  );
  return submissions.toSorted(
    (a, b) =>
      Number(b.isCurrentUser) - Number(a.isCurrentUser) || a.name.localeCompare(b.name),
  );
}

/** The scores that Finalize saved, best first. */
async function getFinalSubmissions(
  ctx: QueryCtx,
  event: Doc<"events">,
  currentUserId: Id<"users">,
  globalIds: ReadonlySet<Id<"categories">>,
): Promise<Submission[]> {
  const scores = await ctx.db
    .query("eventScores")
    .withIndex("byEvent", (q) => q.eq("event", event._id))
    .collect();
  return await Promise.all(
    rankByValue(
      scores.toSorted((a, b) => a.name.localeCompare(b.name)),
      (score) => score.total,
    ).map(async ({ row, rank }): Promise<Submission> => {
      const [user, pick] = await Promise.all([ctx.db.get(row.user), ctx.db.get(row.pick)]);
      return {
        pick: row.pick,
        name: row.name,
        ...getPlayer(user),
        isRandom: pick?.isRandom === true,
        isCurrentUser: row.user === currentUserId,
        teams: row.teams,
        // Scores saved before `categories` existed use the pick.
        categories:
          row.categories ?? (pick?.categories ?? []).filter((id) => !globalIds.has(id)),
        score: {
          rank,
          total: row.total,
          standingsPoints: event.mock === undefined ? getStandingsPoints(rank) : 0,
          lineItems: row.lineItems,
        },
      };
    }),
  );
}
