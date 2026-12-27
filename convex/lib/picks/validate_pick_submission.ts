import { ConvexError } from "convex/values";

import type { Doc, Id } from "../../_generated/dataModel";
import { MAX_PICK_DISPLAY_NAME_LENGTH } from "./constants";

/** Checks the picks. `assertCanSubmitPick` checks if the player can submit now. */
export function validatePickSubmission({
  event,
  eventTeamIds,
  selectableCategoryIds,
  globalCategoryIds,
  teamIds,
  categoryIds,
  displayName,
}: {
  event: Pick<
    Doc<"events">,
    "numberOfTeamPicks" | "numberOfCategoryPicks"
  >;
  eventTeamIds: Id<"teams">[];
  selectableCategoryIds: Id<"categories">[];
  globalCategoryIds: Id<"categories">[];
  teamIds: Id<"teams">[];
  categoryIds: Id<"categories">[];
  displayName?: string;
}) {
  validateExactCount({
    label: "team",
    selectedCount: teamIds.length,
    requiredCount: event.numberOfTeamPicks,
  });
  validateExactCount({
    label: "season category",
    selectedCount: categoryIds.length,
    requiredCount: event.numberOfCategoryPicks,
  });
  validateUniqueIds(teamIds, "Team picks must be unique.");
  validateUniqueIds(categoryIds, "Category picks must be unique.");
  validateIdsBelongToEvent(
    teamIds,
    eventTeamIds,
    "Selected teams must belong to this event.",
  );
  validateIdsBelongToEvent(
    categoryIds,
    selectableCategoryIds,
    "Selected categories must belong to this event.",
  );
  validateNoGlobalCategoriesSelected(categoryIds, globalCategoryIds);

  if (
    displayName !== undefined &&
    displayName.length > MAX_PICK_DISPLAY_NAME_LENGTH
  ) {
    throw new ConvexError("Display name must be 250 characters or fewer.");
  }
}

function validateExactCount({
  label,
  selectedCount,
  requiredCount,
}: {
  label: string;
  selectedCount: number;
  requiredCount: bigint;
}) {
  if (BigInt(selectedCount) !== requiredCount) {
    throw new ConvexError(
      `Select exactly ${requiredCount.toString()} ${label} ${
        requiredCount === BigInt(1) ? "pick" : "picks"
      }.`,
    );
  }
}

function validateUniqueIds<TId extends string>(ids: TId[], message: string) {
  if (new Set(ids).size !== ids.length) {
    throw new ConvexError(message);
  }
}

function validateIdsBelongToEvent<TId extends string>(
  selectedIds: TId[],
  availableIds: TId[],
  message: string,
) {
  const availableIdSet = new Set(availableIds);

  if (selectedIds.some((selectedId) => !availableIdSet.has(selectedId))) {
    throw new ConvexError(message);
  }
}

function validateNoGlobalCategoriesSelected(
  categoryIds: Id<"categories">[],
  globalCategoryIds: Id<"categories">[],
) {
  const globalCategoryIdSet = new Set(globalCategoryIds);

  if (categoryIds.some((categoryId) => globalCategoryIdSet.has(categoryId))) {
    throw new ConvexError("Global categories cannot be selected.");
  }
}
