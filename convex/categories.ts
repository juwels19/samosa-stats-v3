import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getCurrentUser } from "./users";
import { getCategoryChanges, getVersionUse } from "./lib/categories/version_rules";
import { getEventsWithCategory, getPinnedVersions, saveCategoryVersion } from "./lib/categories/versions";
import { categoryValidator, eventStatusValidator, seasonValidator } from "./lib/events/validators";
import { assertResultsNotFinal } from "./lib/scoring/event_db";
import { findUnknownFields } from "./lib/scoring/field_paths";
import { parseGlobalValueFormula } from "./lib/scoring/global_value";
import { checkScriptCode } from "./lib/scoring/script/contract";
import { pointsSourceValidator, winnerSourceValidator } from "./lib/scoring/validators";
import { winnerConfigSchema } from "./lib/scoring/winner_config";

export const list = query({
  args: {},
  returns: v.object({
    activeSeason: v.union(seasonValidator, v.null()),
    globalCategories: v.array(categoryValidator),
    seasonCategories: v.array(categoryValidator),
  }),
  handler: async (ctx) => {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can view categories.");
    }

    const activeSeason = await getActiveSeason(ctx);
    const categories =
      activeSeason === null
        ? []
        : await ctx.db
            .query("categories")
            .withIndex("bySeason", (q) => q.eq("season", activeSeason._id))
            .collect();
    const globalCategories = categories.filter((category) => category.isGlobal);
    const seasonCategories = categories.filter((category) => !category.isGlobal);

    return {
      activeSeason,
      globalCategories: sortCategoriesByText(globalCategories),
      seasonCategories: sortCategoriesByText(seasonCategories),
    };
  },
});

export const create = mutation({
  args: {
    text: v.string(),
    scoringDescription: v.string(),
    isGlobal: v.boolean(),
  },
  returns: v.id("categories"),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can create categories.");
    }

    const text = args.text.trim();
    const scoringDescription = args.scoringDescription?.trim();

    if (text.length === 0) {
      throw new ConvexError("Category text is required.");
    }

    if (scoringDescription.length > MAX_SCORING_LENGTH) {
      throw new ConvexError(`Scoring description must be ${MAX_SCORING_LENGTH} characters or fewer.`);
    }

    const activeSeason = await getActiveSeason(ctx);

    if (activeSeason === null) {
      throw new ConvexError("Create an active season before adding categories.");
    }

    await assertCategoryDoesNotExistForSeason(ctx, text, activeSeason._id);

    return await ctx.db.insert("categories", {
      text,
      scoringDescription,
      isGlobal: args.isGlobal,
      season: activeSeason._id,
    });
  },
});

/** One category with its season, for the scoring setup page. */
export const get = query({
  args: { categoryId: v.string() },
  returns: v.union(
    v.object({
      category: categoryValidator,
      season: seasonValidator,
      /** The latest finished event of the season, for previews. */
      exampleEventCode: v.union(v.string(), v.null()),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can view categories.");
    }

    const categoryId = ctx.db.normalizeId("categories", args.categoryId);
    const category = categoryId === null ? null : await ctx.db.get(categoryId);
    if (category === null) {
      return null;
    }

    const season = await ctx.db.get(category.season);
    if (season === null) {
      throw new ConvexError("The category's season was not found.");
    }

    const events = await ctx.db
      .query("events")
      .withIndex("bySeason", (q) => q.eq("season", season._id))
      .collect();
    const latest = events
      .filter((event) => event.status === "COMPLETE")
      .toSorted((a, b) => b.endDate.localeCompare(a.endDate))[0];

    return {
      category,
      season,
      exampleEventCode: latest ? latest.eventCode.toLowerCase() : null,
    };
  },
});

/**
 * Sets how a category finds its winners and, for a global category, where
 * its points come from. A config is checked against the schema and against
 * the fields its sources have in the category's season. A script is checked
 * only for its shape here: the page runs it on an example event before save.
 */
export const setWinnerSource = mutation({
  args: {
    categoryId: v.id("categories"),
    winnerSource: winnerSourceValidator,
    /**
     * Global categories only: the value formula, for example
     * `maxCategoryValue - minCategoryValue`. Empty removes it.
     */
    valueFormula: v.optional(v.string()),
    /** Global categories only: where the points come from. */
    pointsSource: v.optional(pointsSourceValidator),
    /** Required when the winners or the points come from a script. */
    script: v.optional(v.object({ code: v.string(), description: v.string() })),
    applyToEventsInProgress: v.boolean(),
  },
  returns: v.null(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can change category scoring.");
    }

    const category = await ctx.db.get(args.categoryId);
    if (category === null) {
      throw new ConvexError("Category not found.");
    }

    const valuePatch =
      args.valueFormula === undefined
        ? {}
        : { valueFormula: checkValueFormula(category.isGlobal, args.valueFormula) };
    if (args.winnerSource.type === "leastUnique" && !category.isGlobal) {
      throw new ConvexError("Only a global category can use the least unique rule: it applies to every submission.");
    }
    if (args.pointsSource !== undefined && !category.isGlobal) {
      throw new ConvexError("Only global categories have a points source.");
    }
    const pointsSource = args.pointsSource ?? category.pointsSource;
    if (pointsSource === "manual" && category.isGlobal && args.winnerSource.type !== "manual") {
      throw new ConvexError("Per-team points need winners that an admin selects.");
    }
    const usesScript =
      args.winnerSource.type === "script" || (category.isGlobal && pointsSource === "script");
    const scriptPatch = checkScript(usesScript, args.script);
    const patch = {
      ...valuePatch,
      ...scriptPatch,
      ...(args.pointsSource === undefined ? {} : { pointsSource: args.pointsSource }),
    };

    const options = { applyToEventsInProgress: args.applyToEventsInProgress };

    if (args.winnerSource.type !== "config") {
      await saveCategoryVersion(
        ctx,
        category,
        { winnerSource: { type: args.winnerSource.type }, ...patch },
        options,
      );
      return null;
    }

    const season = await ctx.db.get(category.season);
    if (season === null) {
      throw new ConvexError("The category's season was not found.");
    }

    const parsed = winnerConfigSchema.safeParse(args.winnerSource.config);
    if (!parsed.success) {
      throw new ConvexError(
        `The scoring config is not valid: ${parsed.error.issues
          .map((issue) => issue.message)
          .join(" ")}`,
      );
    }

    const unknownFields = findUnknownFields(parsed.data, season.year);
    if (unknownFields.length > 0) {
      throw new ConvexError(
        `These fields do not exist in ${season.year}: ${unknownFields
          .map((issue) => `${issue.field} (${issue.measure})`)
          .join(", ")}.`,
      );
    }

    await saveCategoryVersion(
      ctx,
      category,
      { winnerSource: { type: "config", config: parsed.data }, ...patch },
      options,
    );
    return null;
  },
});

/** The script to save. A script that is not used now is kept when it is sent, so it is there to use again. */
function checkScript(
  usesScript: boolean,
  script: { code: string; description: string } | undefined,
) {
  if (script === undefined) {
    if (usesScript) throw new ConvexError("Add a script: the winners or points come from it.");
    return {};
  }
  const issue = checkScriptCode(script.code);
  if (issue !== null) {
    if (usesScript) throw new ConvexError(issue);
    return {};
  }
  return {
    script: {
      code: script.code,
      description: script.description.trim().slice(0, 1000),
      updatedAt: Date.now(),
    },
  };
}

const MAX_FORMULA_LENGTH = 200;

/** Checks a value formula. Saved as written, so the admin sees their own text again. */
function checkValueFormula(isGlobal: boolean, formula: string): string | undefined {
  if (!isGlobal) {
    throw new ConvexError("Only global categories have a value formula.");
  }
  const trimmed = formula.trim();
  if (trimmed === "") return undefined;
  if (trimmed.length > MAX_FORMULA_LENGTH) {
    throw new ConvexError(`The value formula must be ${MAX_FORMULA_LENGTH} characters or fewer.`);
  }
  const parsed = parseGlobalValueFormula(trimmed);
  if (!parsed.ok) {
    throw new ConvexError(`The value formula is not valid: ${parsed.message}`);
  }
  return trimmed;
}

const MAX_TEXT_LENGTH = 150;
const MAX_SCORING_LENGTH = 500;
const MAX_BULK_CATEGORIES = 200;

/**
 * Changes a category's name and scoring description, as a new version. Final
 * events keep the old one. See "Category versions" in docs/scoring.md.
 */
export const update = mutation({
  args: {
    categoryId: v.id("categories"),
    text: v.string(),
    /** Empty removes it. */
    scoringDescription: v.string(),
    applyToEventsInProgress: v.boolean(),
  },
  returns: v.null(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can change categories.");
    }
    const category = await ctx.db.get(args.categoryId);
    if (category === null) {
      throw new ConvexError("Category not found.");
    }
    const text = args.text.trim();
    if (text.length === 0 || text.length > MAX_TEXT_LENGTH) {
      throw new ConvexError(`Category text must be 1 to ${MAX_TEXT_LENGTH} characters.`);
    }
    const scoringDescription = args.scoringDescription.trim();
    if (scoringDescription.length > MAX_SCORING_LENGTH) {
      throw new ConvexError(`Scoring description must be ${MAX_SCORING_LENGTH} characters or fewer.`);
    }
    await assertCategoryDoesNotExistForSeason(ctx, text, category.season, category._id);
    await saveCategoryVersion(
      ctx,
      category,
      { text, scoringDescription },
      { applyToEventsInProgress: args.applyToEventsInProgress },
    );
    return null;
  },
});

const versionEventValidator = v.object({
  _id: v.id("events"),
  displayName: v.string(),
  status: eventStatusValidator,
  use: v.union(v.literal("upcoming"), v.literal("inProgress"), v.literal("final")),
});

/** Every version of a category, newest first, with the events that use each one. */
export const getVersions = query({
  args: { categoryId: v.id("categories") },
  returns: v.array(
    v.object({
      version: v.number(),
      isCurrent: v.boolean(),
      savedAt: v.number(),
      text: v.string(),
      scoringDescription: v.string(),
      /** What changed from the version before it. Empty for the first version. */
      changes: v.array(v.union(v.literal("text"), v.literal("description"), v.literal("scoring"))),
      events: v.array(versionEventValidator),
    }),
  ),
  handler: async (ctx, args) => {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can view category versions.");
    }
    const category = await ctx.db.get(args.categoryId);
    if (category === null) {
      throw new ConvexError("Category not found.");
    }
    const [saved, uses] = await Promise.all([
      ctx.db
        .query("categoryVersions")
        .withIndex("byCategory", (q) => q.eq("category", category._id))
        .collect(),
      getEventsWithCategory(ctx, category),
    ]);
    const current = {
      ...category,
      version: category.version ?? 1,
      savedAt: category.versionSavedAt ?? category._creationTime,
    };
    const versions = [...saved.toSorted((a, b) => a.version - b.version), current];
    return versions
      .map((row, index) => ({
        version: row.version,
        isCurrent: row === current,
        savedAt: row.savedAt,
        text: row.text,
        scoringDescription: row.scoringDescription,
        changes: index === 0 ? [] : getCategoryChanges(versions[index - 1], row),
        events: uses
          .filter(({ pinnedVersion }) => (pinnedVersion?.version ?? current.version) === row.version)
          .toSorted((a, b) => a.event.startDate.localeCompare(b.event.startDate))
          .map(({ event, isFinal }) => ({
            _id: event._id,
            displayName: event.displayName,
            status: event.status,
            use: getVersionUse({ status: event.status, isFinal }),
          })),
      }))
      .toReversed();
  },
});

/** Moves an event from an older version of a category to the current one. */
export const moveEventToCurrentVersion = mutation({
  args: { categoryId: v.id("categories"), eventId: v.id("events") },
  returns: v.null(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);
    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can change categories.");
    }
    const event = await ctx.db.get(args.eventId);
    if (event === null) {
      throw new ConvexError("Event not found.");
    }
    await assertResultsNotFinal(ctx, event._id);
    const pinned = (await getPinnedVersions(ctx, event)).get(args.categoryId);
    if (pinned !== undefined) {
      await ctx.db.patch(event._id, {
        categoryVersions: (event.categoryVersions ?? []).filter((id) => id !== pinned._id),
      });
    }
    return null;
  },
});

/** Adds many categories to the active season. Saves all of them or none. */
export const createMany = mutation({
  args: {
    categories: v.array(
      v.object({
        text: v.string(),
        scoringDescription: v.string(),
        isGlobal: v.boolean(),
      }),
    ),
  },
  returns: v.number(),
  async handler(ctx, args) {
    const currentUser = await getCurrentUser(ctx);

    if (!currentUser?.isAdmin) {
      throw new ConvexError("Only admins can create categories.");
    }

    if (args.categories.length === 0) {
      throw new ConvexError("Add at least one category.");
    }

    if (args.categories.length > MAX_BULK_CATEGORIES) {
      throw new ConvexError(`Import ${MAX_BULK_CATEGORIES} categories or fewer at a time.`);
    }

    const activeSeason = await getActiveSeason(ctx);

    if (activeSeason === null) {
      throw new ConvexError("Create an active season before adding categories.");
    }

    const existing = await ctx.db
      .query("categories")
      .withIndex("bySeason", (q) => q.eq("season", activeSeason._id))
      .collect();
    const seen = new Set(existing.map((category) => normalizeCategoryText(category.text)));

    const rows = args.categories.map((category, index) => {
      const text = category.text.trim();
      const scoringDescription = category.scoringDescription.trim();
      const row = index + 1;

      if (text.length === 0 || text.length > MAX_TEXT_LENGTH) {
        throw new ConvexError(`Row ${row}: category text must be 1 to ${MAX_TEXT_LENGTH} characters.`);
      }
      if (scoringDescription.length > MAX_SCORING_LENGTH) {
        throw new ConvexError(
          `Row ${row}: scoring description must be ${MAX_SCORING_LENGTH} characters or fewer.`,
        );
      }
      const key = normalizeCategoryText(text);
      if (seen.has(key)) {
        throw new ConvexError(`Row ${row}: category "${text}" already exists.`);
      }
      seen.add(key);

      return { text, scoringDescription, isGlobal: category.isGlobal };
    });

    for (const row of rows) {
      await ctx.db.insert("categories", { ...row, season: activeSeason._id });
    }

    return rows.length;
  },
});

async function getActiveSeason(ctx: QueryCtx | MutationCtx) {
  return await ctx.db
    .query("seasons")
    .withIndex("byIsActive", (q) => q.eq("isActive", true))
    .first();
}

async function assertCategoryDoesNotExistForSeason(
  ctx: MutationCtx,
  text: string,
  seasonId: Id<"seasons">,
  /** The category that is renamed, so it does not match itself. */
  exceptId?: Id<"categories">,
) {
  const existingCategories = await ctx.db
    .query("categories")
    .withIndex("bySeason", (q) => q.eq("season", seasonId))
    .collect();

  if (hasCategoryWithText(existingCategories.filter((row) => row._id !== exceptId), text)) {
    throw new ConvexError(`Category "${text}" already exists for the season.`);
  }
}

function hasCategoryWithText(
  categories: Array<{ text: string }>,
  text: string,
) {
  const normalizedText = normalizeCategoryText(text);
  return categories.some(
    (category) => normalizeCategoryText(category.text) === normalizedText,
  );
}

function normalizeCategoryText(text: string) {
  return text.trim().toLowerCase();
}

function sortCategoriesByText<TCategory extends { text: string }>(
  categories: TCategory[],
) {
  return categories.toSorted((a, b) => a.text.localeCompare(b.text));
}
