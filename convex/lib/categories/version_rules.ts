import type { Infer } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { EventStatus } from "../events/types";
import type { categoryContentValidator } from "./validators";

/** The parts of a category that an admin can change. Each change makes a new version. */
export type CategoryContent = Infer<typeof categoryContentValidator>;

export type CategoryChange = "text" | "description" | "scoring";

/** Only the versioned parts of a category or a saved version. */
export function getCategoryContent(row: CategoryContent): CategoryContent {
  const { text, scoringDescription, winnerSource, valueFormula, pointsSource, script } = row;
  return { text, scoringDescription, winnerSource, valueFormula, pointsSource, script };
}

/** What is different between two versions. Empty when nothing is. */
export function getCategoryChanges(before: CategoryContent, after: CategoryContent): CategoryChange[] {
  const changes: CategoryChange[] = [];
  if (before.text !== after.text) changes.push("text");
  if (before.scoringDescription !== after.scoringDescription) changes.push("description");
  if (toScoringKey(before) !== toScoringKey(after)) changes.push("scoring");
  return changes;
}

function toScoringKey({ winnerSource, valueFormula, pointsSource, script }: CategoryContent) {
  return toKey({
    winnerSource,
    valueFormula,
    pointsSource,
    // Each save sets a new time, also when the script is the same.
    script: script && { code: script.code, description: script.description },
  });
}

/** JSON with sorted keys, because the database can change the key order. */
function toKey(value: unknown): string {
  return JSON.stringify(value, (_, inner: unknown) =>
    typeof inner === "object" && inner !== null && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).toSorted(([a], [b]) => (a < b ? -1 : 1)))
      : inner,
  );
}

/** How an event uses a category: it follows new versions, or it keeps the one it has. */
export function getVersionUse({ status, isFinal }: { status: EventStatus; isFinal: boolean }) {
  if (isFinal) return "final" as const;
  return status === "UPCOMING" ? ("upcoming" as const) : ("inProgress" as const);
}

/**
 * The events that must keep the old version when a category changes. Final
 * events always keep it. Events in progress keep it unless the admin applies
 * the change to them. Upcoming events get the new version.
 */
export function getEventsThatKeepVersion(
  events: readonly {
    id: Id<"events">;
    status: EventStatus;
    isFinal: boolean;
    /** True when the event is on an older version already. */
    isPinned: boolean;
  }[],
  applyToEventsInProgress: boolean,
) {
  return events
    .filter((event) => {
      if (event.isPinned) return false;
      const use = getVersionUse(event);
      return use === "final" || (use === "inProgress" && !applyToEventsInProgress);
    })
    .map((event) => event.id);
}
