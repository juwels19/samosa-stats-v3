import { ConvexError, type Infer, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { getEventCategories } from "./lib/categories/versions";
import { eventStatusValidator } from "./lib/events/validators";
import { arePicksPublic } from "./lib/picks/pick_permissions";
import { getPickTeams, getPlayer, getRankedScores } from "./lib/results/submissions";
import { getEventResultsRow } from "./lib/scoring/event_db";
import { scoreLineItemValidator } from "./lib/scoring/validators";
import { getCurrentUser } from "./users";

/**
 * Every event a player submitted picks for, in all seasons. The same rules as
 * the event results page: other players' picks are secret until the event
 * starts, and scores show after the results are final.
 */

const entryValidator = v.object({
  pick: v.id("picks"),
  /** The name of the submission. */
  name: v.string(),
  isRandom: v.boolean(),
  event: v.object({
    displayName: v.string(),
    eventCode: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    status: eventStatusValidator,
    /** A mock event gives no standings points. */
    isMock: v.boolean(),
  }),
  /** False when only the player can see these picks. */
  isPublic: v.boolean(),
  teams: v.array(v.object({ number: v.number(), name: v.string() })),
  /** The categories the player chose. Global categories are not in this list. */
  categories: v.array(v.id("categories")),
  /** The event's categories, for their text. */
  eventCategories: v.array(
    v.object({ _id: v.id("categories"), text: v.string(), isGlobal: v.boolean() }),
  ),
  /** Null until the results are final. */
  score: v.union(
    v.object({
      rank: v.number(),
      submissionCount: v.number(),
      total: v.number(),
      standingsPoints: v.number(),
      lineItems: v.array(scoreLineItemValidator),
    }),
    v.null(),
  ),
});

type Entry = Infer<typeof entryValidator>;

export const get = query({
  /** A user id, or "me" for the current player. */
  args: { playerId: v.string() },
  returns: v.union(
    v.object({
      player: v.object({
        name: v.string(),
        imageUrl: v.union(v.string(), v.null()),
        isMock: v.boolean(),
        isCurrentUser: v.boolean(),
      }),
      /** Newest first. Only seasons with picks. */
      seasons: v.array(
        v.object({
          year: v.number(),
          gameName: v.string(),
          isActive: v.boolean(),
          entries: v.array(entryValidator),
        }),
      ),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser) {
      throw new ConvexError("Sign in to view a player's history.");
    }
    if (!currentUser.isApproved && !currentUser.isAdmin) {
      throw new ConvexError("Approved access is required to view a player's history.");
    }

    const userId =
      args.playerId === "me" ? currentUser._id : ctx.db.normalizeId("users", args.playerId);
    const user = userId === null ? null : await ctx.db.get(userId);
    if (user === null) return null;
    const isCurrentUser = user._id === currentUser._id;

    const picks = await ctx.db
      .query("picks")
      .withIndex("byUserAndEvent", (q) => q.eq("user", user._id))
      .collect();
    const rows = (
      await Promise.all(
        picks.map(async (pick) => {
          const event = await ctx.db.get(pick.event);
          if (event === null || (!isCurrentUser && !arePicksPublic(event.status))) return null;
          return { seasonId: event.season, entry: await getEntry(ctx, { pick, event, user }) };
        }),
      )
    ).filter((row) => row !== null);

    // A person on the waitlist is not a player yet.
    if (rows.length === 0 && !isCurrentUser && !user.isApproved && !user.isAdmin) return null;

    const seasonIds = [...new Set(rows.map((row) => row.seasonId))];
    const seasons = (await Promise.all(seasonIds.map(async (id) => await ctx.db.get(id)))).filter(
      (season) => season !== null,
    );
    const player = getPlayer(user);
    return {
      player: {
        name: player.playerName,
        imageUrl: player.imageUrl,
        isMock: player.isMock,
        isCurrentUser,
      },
      seasons: seasons
        .toSorted((a, b) => b.year - a.year)
        .map((season) => ({
          year: season.year,
          gameName: season.gameName,
          isActive: season.isActive,
          entries: rows
            .filter((row) => row.seasonId === season._id)
            .map((row) => row.entry)
            .toSorted(
              (a, b) =>
                b.event.startDate.localeCompare(a.event.startDate) ||
                a.event.displayName.localeCompare(b.event.displayName),
            ),
        })),
    };
  },
});

async function getEntry(
  ctx: QueryCtx,
  { pick, event, user }: { pick: Doc<"picks">; event: Doc<"events">; user: Doc<"users"> },
): Promise<Entry> {
  const [categories, teams, results] = await Promise.all([
    getEventCategories(ctx, event),
    getPickTeams(ctx, pick._id),
    getEventResultsRow(ctx, event._id),
  ]);
  const scores = results?.status === "final" ? await getRankedScores(ctx, event) : [];
  const saved = scores.find(({ row }) => row.pick === pick._id);
  const globalIds = new Set<Id<"categories">>(
    categories.filter((category) => category.isGlobal).map((category) => category._id),
  );

  return {
    pick: pick._id,
    name: saved?.row.name ?? (pick.displayName?.trim() || getPlayer(user).playerName),
    isRandom: pick.isRandom,
    event: {
      displayName: event.displayName,
      eventCode: event.eventCode,
      startDate: event.startDate,
      endDate: event.endDate,
      status: event.status,
      isMock: event.mock !== undefined,
    },
    isPublic: arePicksPublic(event.status),
    teams,
    // Scores saved before `categories` existed use the pick.
    categories: saved?.row.categories ?? pick.categories.filter((id) => !globalIds.has(id)),
    eventCategories: categories.map(({ _id, text, isGlobal }) => ({ _id, text, isGlobal })),
    score: saved === undefined ? null : { ...saved.score, submissionCount: scores.length },
  };
}
