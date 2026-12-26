import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { getStandingsPoints, rankByValue } from "../standings/standings";

/** Reads of picks and saved scores that the player pages share. */

export function getPlayer(user: Doc<"users"> | null) {
  const name = user === null ? "" : `${user.firstName} ${user.lastName}`.trim();
  return {
    playerName: name || "Unknown player",
    imageUrl: user?.imageUrl ?? null,
    isMock: user?.isMock === true,
  };
}

/** The teams of a pick, by team number. */
export async function getPickTeams(ctx: QueryCtx, pickId: Id<"picks">) {
  const rows = await ctx.db
    .query("pickTeams")
    .withIndex("byPick", (q) => q.eq("pick", pickId))
    .collect();
  const teams = await Promise.all(rows.map(async (row) => await ctx.db.get(row.team)));
  return teams
    .filter((team) => team !== null)
    .map((team) => ({ number: Number(team.number), name: team.name }))
    .toSorted((a, b) => a.number - b.number);
}

/** The scores that Finalize saved, best first, with their event rank. */
export async function getRankedScores(ctx: QueryCtx, event: Doc<"events">) {
  const scores = await ctx.db
    .query("eventScores")
    .withIndex("byEvent", (q) => q.eq("event", event._id))
    .collect();
  return rankByValue(
    scores.toSorted((a, b) => a.name.localeCompare(b.name)),
    (score) => score.total,
  ).map(({ row, rank }) => ({
    row,
    score: {
      rank,
      total: row.total,
      standingsPoints: event.mock === undefined ? getStandingsPoints(rank) : 0,
      lineItems: row.lineItems,
    },
  }));
}
