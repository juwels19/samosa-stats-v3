import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";

import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";

export type CategoryVersion = FunctionReturnType<typeof api.categories.getVersions>[number];

/** A category's versions, and the events in progress that use the current one. */
export function useCategoryVersions(categoryId: Id<"categories">, isEnabled = true) {
  const versions = useQuery(api.categories.getVersions, isEnabled ? { categoryId } : "skip");
  const current = versions?.find((version) => version.isCurrent);
  return {
    versions,
    eventsInProgress: current?.events.filter((event) => event.use === "inProgress") ?? [],
  };
}
