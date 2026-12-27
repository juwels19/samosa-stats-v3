import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { getActiveSeason } from "./lib/events/data";
import { getEventResultsRow } from "./lib/scoring/event_db";
import { getStandings } from "./lib/standings/standings";
import { getCurrentUser } from "./users";

/**
 * The leaderboard of the active season: each player's standings points from
 * the final events. Mock events do not count. See "Standings" in
 * docs/scoring.md.
 */
export const getLeaderboard = query({
  args: {},
  returns: v.object({
    season: v.union(v.object({ year: v.number(), gameName: v.string() }), v.null()),
    finalEventCount: v.number(),
    rows: v.array(
      v.object({
        user: v.id("users"),
        rank: v.number(),
        name: v.string(),
        imageUrl: v.union(v.string(), v.null()),
        isMock: v.boolean(),
        isCurrentUser: v.boolean(),
        points: v.number(),
        events: v.number(),
        podiums: v.array(v.number()),
      }),
    ),
  }),
  handler: async (ctx) => {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser) {
      throw new ConvexError("Sign in to view the leaderboard.");
    }
    if (!currentUser.isApproved && !currentUser.isAdmin) {
      throw new ConvexError("Approved access is required to view the leaderboard.");
    }

    const season = await getActiveSeason(ctx);
    if (season === null) {
      return { season: null, finalEventCount: 0, rows: [] };
    }

    const events = (
      await ctx.db
        .query("events")
        .withIndex("bySeason", (q) => q.eq("season", season._id))
        .collect()
    ).filter((event) => event.mock === undefined);
    const finalEvents = (
      await Promise.all(
        events.map(async (event) =>
          (await getEventResultsRow(ctx, event._id))?.status === "final" ? event : null,
        ),
      )
    ).filter((event) => event !== null);
    const eventScores = await Promise.all(
      finalEvents.map(async (event) => ({
        scores: await ctx.db
          .query("eventScores")
          .withIndex("byEvent", (q) => q.eq("event", event._id))
          .collect(),
      })),
    );

    const standings = getStandings<Id<"users">>(eventScores);
    const users = new Map(
      (await Promise.all(standings.map(async (row) => await ctx.db.get(row.user))))
        .filter((user) => user !== null)
        .map((user) => [user._id, user]),
    );
    const rows = standings.map((row) => {
      const user = users.get(row.user);
      return {
        user: row.user,
        rank: row.rank,
        name: user === undefined ? "Unknown player" : `${user.firstName} ${user.lastName}`.trim(),
        imageUrl: user?.imageUrl ?? null,
        isMock: user?.isMock === true,
        isCurrentUser: row.user === currentUser._id,
        points: row.points,
        events: row.events,
        podiums: [...row.podiums],
      };
    });

    return {
      season: { year: season.year, gameName: season.gameName },
      finalEventCount: finalEvents.length,
      rows: rows.toSorted((a, b) => a.rank - b.rank || a.name.localeCompare(b.name)),
    };
  },
});
