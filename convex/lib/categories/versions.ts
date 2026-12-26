import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import {
  getCategoryChanges,
  getCategoryContent,
  getEventsThatKeepVersion,
  type CategoryContent,
} from "./version_rules";

/**
 * Category versions. A category's row holds its current version. A change
 * copies the old version to `categoryVersions`, and each event that must keep
 * it gets its id in `events.categoryVersions`. An event with no id for a
 * category uses the current version. See "Category versions" in
 * docs/scoring.md.
 */

/** The older versions an event keeps, by category. */
export async function getPinnedVersions(ctx: QueryCtx, event: Doc<"events">) {
  const versions = await Promise.all(
    (event.categoryVersions ?? []).map(async (id) => await ctx.db.get(id)),
  );
  return new Map(
    versions.filter((version) => version !== null).map((version) => [version.category, version]),
  );
}

/** The category as an event sees it. The id stays the category's id. */
function atVersion(
  category: Doc<"categories">,
  version: Doc<"categoryVersions"> | undefined,
): Doc<"categories"> {
  if (version === undefined) return category;
  return {
    ...category,
    ...getCategoryContent(version),
    version: version.version,
    versionSavedAt: version.savedAt,
  };
}

/** The event's categories, each at the version the event uses. */
export async function getEventCategories(ctx: QueryCtx, event: Doc<"events">) {
  const [categories, pinned] = await Promise.all([
    Promise.all(event.categories.map(async (id) => await ctx.db.get(id))),
    getPinnedVersions(ctx, event),
  ]);
  return categories
    .filter((category) => category !== null)
    .map((category) => atVersion(category, pinned.get(category._id)));
}

/** One category at the version the event uses. Null when the event does not offer it. */
export async function getEventCategory(
  ctx: QueryCtx,
  event: Doc<"events">,
  categoryId: Id<"categories">,
) {
  const category = await ctx.db.get(categoryId);
  if (category === null || !event.categories.includes(categoryId)) return null;
  return atVersion(category, (await getPinnedVersions(ctx, event)).get(categoryId));
}

/** Every event of the season that offers the category. */
export async function getEventsWithCategory(ctx: QueryCtx, category: Doc<"categories">) {
  const events = await ctx.db
    .query("events")
    .withIndex("bySeason", (q) => q.eq("season", category.season))
    .collect();
  return await Promise.all(
    events
      .filter((event) => event.categories.includes(category._id))
      .map(async (event) => {
        const [results, pinned] = await Promise.all([
          ctx.db
            .query("eventResults")
            .withIndex("byEvent", (q) => q.eq("event", event._id))
            .unique(),
          getPinnedVersions(ctx, event),
        ]);
        return {
          event,
          isFinal: results?.status === "final",
          pinnedVersion: pinned.get(category._id) ?? null,
        };
      }),
  );
}

/**
 * Saves a change to a category as a new version. The old version is kept, and
 * the events that must not change stay on it. Does nothing when the change
 * has no effect.
 */
export async function saveCategoryVersion(
  ctx: MutationCtx,
  category: Doc<"categories">,
  changes: Partial<CategoryContent>,
  { applyToEventsInProgress }: { applyToEventsInProgress: boolean },
) {
  const before = getCategoryContent(category);
  if (getCategoryChanges(before, { ...before, ...changes }).length === 0) return;

  const version = category.version ?? 1;
  const versionId = await ctx.db.insert("categoryVersions", {
    ...before,
    category: category._id,
    version,
    savedAt: category.versionSavedAt ?? category._creationTime,
  });

  const uses = await getEventsWithCategory(ctx, category);
  const keep = new Set(
    getEventsThatKeepVersion(
      uses.map(({ event, isFinal, pinnedVersion }) => ({
        id: event._id,
        status: event.status,
        isFinal,
        isPinned: pinnedVersion !== null,
      })),
      applyToEventsInProgress,
    ),
  );
  for (const { event } of uses) {
    if (keep.has(event._id)) {
      await ctx.db.patch(event._id, {
        categoryVersions: [...(event.categoryVersions ?? []), versionId],
      });
    }
  }

  await ctx.db.patch(category._id, {
    ...changes,
    version: version + 1,
    versionSavedAt: Date.now(),
  });
}
