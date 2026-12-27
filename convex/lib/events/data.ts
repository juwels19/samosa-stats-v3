import { ConvexError } from "convex/values";

import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export async function getActiveSeason(ctx: QueryCtx | MutationCtx) {
  return await ctx.db
    .query("seasons")
    .withIndex("byIsActive", (q) => q.eq("isActive", true))
    .first();
}

export async function assertEventDoesNotExistForSeason(
  ctx: MutationCtx,
  eventCode: string,
  seasonId: Id<"seasons">,
) {
  const existingEvent = await ctx.db
    .query("events")
    .withIndex("bySeasonAndEventCode", (q) =>
      q.eq("season", seasonId).eq("eventCode", eventCode),
    )
    .unique();

  if (existingEvent !== null) {
    throw new ConvexError(`Event "${eventCode}" already exists for the active season.`);
  }
}

export async function assertCategoriesBelongToSeason(
  ctx: MutationCtx,
  categoryIds: Id<"categories">[],
  seasonId: Id<"seasons">,
) {
  const uniqueCategoryIds = new Set(categoryIds);

  if (uniqueCategoryIds.size !== categoryIds.length) {
    throw new ConvexError("Selected categories must be unique.");
  }

  for (const categoryId of uniqueCategoryIds) {
    const category = await ctx.db.get(categoryId);

    if (category === null || category.season !== seasonId) {
      throw new ConvexError("Selected categories must belong to the active season.");
    }
  }
}

export async function getTeamSyncDetailsForEvent(
  ctx: QueryCtx,
  eventId: Id<"events">,
) {
  const event = await ctx.db.get(eventId);

  if (event === null) {
    throw new ConvexError("Event not found.");
  }

  const season = await ctx.db.get(event.season);

  if (season === null) {
    throw new ConvexError("Event season not found.");
  }

  return {
    eventCode: getDataEventCode(event),
    seasonYear: season.year,
  };
}

/** The code to fetch event data with. A mock event reads its source event. */
export function getDataEventCode(event: Pick<Doc<"events">, "eventCode" | "mock">) {
  return event.mock?.sourceEventCode ?? event.eventCode;
}
