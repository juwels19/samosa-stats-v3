import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { categoryContentFields } from "./lib/categories/validators";
import {
  discordMessageFields,
  mockEventValidator,
} from "./lib/mocks/validators";
import {
  categoryPointsResultValidator,
  categoryWinnerResultValidator,
  eventResultsFields,
  eventScoreFields,
} from "./lib/scoring/validators";

export default defineSchema({
  users: defineTable({
    externalId: v.optional(v.string()),
    firstName: v.string(),
    lastName: v.string(),
    email: v.string(),
    normalizedEmail: v.optional(v.string()),
    /** The Clerk profile image. Not set when the user has no uploaded image. */
    imageUrl: v.optional(v.string()),
    isAdmin: v.boolean(),
    isApprover: v.boolean(),
    isApproved: v.boolean(),
    waitlistEntryId: v.optional(v.string()),
    waitlistStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("invited"),
        v.literal("completed"),
        v.literal("rejected"),
      ),
    ),
    invitedAt: v.optional(v.number()),
    approvedAt: v.optional(v.number()),
    rejectedAt: v.optional(v.number()),
    /** A fake player that holds mock picks. Can't sign in. */
    isMock: v.optional(v.boolean()),
  })
    .index("byExternalId", ["externalId"])
    .index("byNormalizedEmail", ["normalizedEmail"])
    .index("byWaitlistEntryId", ["waitlistEntryId"])
    .index("byIsMock", ["isMock"]),
  seasons: defineTable({
    year: v.number(),
    gameName: v.string(),
    isActive: v.boolean(),
    /** TBA award type whose winners give the award deduction. */
    deductionAwardType: v.optional(v.number()),
  })
    .index("byYear", ["year"])
    .index("byIsActive", ["isActive"]),
  events: defineTable({
    name: v.string(),
    displayName: v.string(),
    season: v.id("seasons"),
    eventCode: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    numberOfTeamPicks: v.int64(),
    numberOfCategoryPicks: v.int64(),
    categories: v.array(v.id("categories")),
    status: v.union(
      v.literal("UPCOMING"),
      v.literal("SUBMISSIONS_OPEN"),
      v.literal("SUBMISSIONS_CLOSED"),
      v.literal("ONGOING"),
      v.literal("COMPLETE"),
    ),
    /** The older category versions this event keeps. Other categories use the current version. */
    categoryVersions: v.optional(v.array(v.id("categoryVersions"))),
    /** Set on a test copy of an event. See docs/testing.md. */
    mock: v.optional(mockEventValidator),
  })
    .index("bySeason", ["season"])
    .index("bySeasonAndEventCode", ["season", "eventCode"]),
  teams: defineTable({
    name: v.string(),
    number: v.int64(),
  }).index("byNumber", ["number"]),
  eventTeams: defineTable({
    event: v.id("events"),
    team: v.id("teams"),
  })
    .index("byEvent", ["event"])
    .index("byTeam", ["team"])
    .index("byEventAndTeam", ["event", "team"]),
  /** Each row holds the category's current version. See convex/lib/categories/versions.ts. */
  categories: defineTable({
    ...categoryContentFields,
    season: v.id("seasons"),
    isGlobal: v.boolean(),
    /** The number of the current version. Not set means 1. */
    version: v.optional(v.number()),
    /** When the current version was saved. Not set means when the category was added. */
    versionSavedAt: v.optional(v.number()),
  })
    .index("bySeason", ["season"])
    .index("bySeasonAndIsGlobal", ["season", "isGlobal"]),
  /** The older versions of each category. A row never changes after it is saved. */
  categoryVersions: defineTable({
    ...categoryContentFields,
    category: v.id("categories"),
    version: v.number(),
    savedAt: v.number(),
  }).index("byCategory", ["category"]),
  picks: defineTable({
    event: v.id("events"),
    user: v.id("users"),
    displayName: v.optional(v.string()),
    isRandom: v.boolean(),
    categories: v.array(v.id("categories")),
  })
    .index("byEvent", ["event"])
    .index("byUserAndEvent", ["user", "event"]),
  pickTeams: defineTable({
    pick: v.id("picks"),
    team: v.id("teams"),
  })
    .index("byPick", ["pick"])
    .index("byTeam", ["team"])
    .index("byPickAndTeam", ["pick", "team"]),
  pickCategories: defineTable({
    pick: v.id("picks"),
    category: v.id("categories"),
  })
    .index("byPick", ["pick"])
    .index("byCategory", ["category"])
    .index("byPickAndCategory", ["pick", "category"]),
  /** The current winners of each category at an event. */
  categoryWinners: defineTable({
    event: v.id("events"),
    category: v.id("categories"),
    result: categoryWinnerResultValidator,
  })
    .index("byEvent", ["event"])
    .index("byEventAndCategory", ["event", "category"]),
  /** The points of each global category whose points come from a script, at an event. */
  categoryPoints: defineTable({
    event: v.id("events"),
    category: v.id("categories"),
    result: categoryPointsResultValidator,
  })
    .index("byEvent", ["event"])
    .index("byEventAndCategory", ["event", "category"]),
  /** The results status of an event, its TBA awards and its final values. */
  eventResults: defineTable(eventResultsFields).index("byEvent", ["event"]),
  /** An admin's change to a submission's event score. One row for each submission at most. */
  scoreAdjustments: defineTable({
    event: v.id("events"),
    pick: v.id("picks"),
    amount: v.number(),
  })
    .index("byEvent", ["event"])
    .index("byPick", ["pick"]),
  /** Each submission's score, saved when the results are finalized. */
  eventScores: defineTable(eventScoreFields).index("byEvent", ["event"]),
  /** App-wide AI settings that admins change. One row; defaults when empty. */
  aiSettings: defineTable({
    displayNameSuggestions: v.object({ enabled: v.boolean() }),
  }),
  /** AI display name suggestions each player asked for, by event. */
  displayNameSuggestionCounts: defineTable({
    user: v.id("users"),
    event: v.id("events"),
    count: v.number(),
  }).index("byUserAndEvent", ["user", "event"]),
  /** Each Discord message an event sent, or would have sent. */
  discordMessages: defineTable(discordMessageFields).index("byEvent", ["event"]),
})