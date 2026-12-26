import type { PickSubmissionData } from "./pick-submission-types";

export function getPicksSubmitState({
  data,
  hasExactTeamCount,
  hasExactCategoryCount,
}: {
  data: PickSubmissionData;
  hasExactTeamCount: boolean;
  hasExactCategoryCount: boolean;
}) {
  const hasEnoughTeams =
    data.teams.length >= Number(data.event.numberOfTeamPicks);
  const hasEnoughCategories =
    data.categories.length >= Number(data.event.numberOfCategoryPicks);
  const hasExactCounts = hasExactTeamCount && hasExactCategoryCount;

  if (!hasEnoughTeams || !hasEnoughCategories) {
    return {
      canSubmit: false,
      canRandomize: false,
      submitLabel: getSubmitLabel(data.existingPick !== null),
      disabledReason:
        "This event does not have enough teams or categories yet.",
    };
  }

  if (!data.canSubmitManual && !data.canSubmitRandom) {
    return {
      canSubmit: false,
      canRandomize: false,
      submitLabel: getSubmitLabel(data.existingPick !== null),
      disabledReason: getLockedReason(data),
    };
  }

  if (!data.canSubmitManual) {
    return {
      canSubmit: false,
      canRandomize: true,
      submitLabel: getSubmitLabel(data.existingPick !== null),
      disabledReason:
        "Only random picks can be submitted after submissions close.",
    };
  }

  if (!hasExactCounts) {
    return {
      canSubmit: false,
      canRandomize: data.canSubmitRandom,
      submitLabel: getSubmitLabel(data.existingPick !== null),
      disabledReason:
        "Select the required number of teams and categories.",
    };
  }

  return {
    canSubmit: true,
    canRandomize: data.canSubmitRandom,
    submitLabel: getSubmitLabel(data.existingPick !== null),
    disabledReason: null,
  };
}

function getLockedReason({ event, existingPick }: PickSubmissionData) {
  if (event.status === "SUBMISSIONS_OPEN" || event.status === "SUBMISSIONS_CLOSED") {
    return existingPick?.isRandom
      ? "Your random pick is saved. You can't change it."
      : "Submissions are closed. Your picks are saved.";
  }
  return "Pick submissions are not open for this event.";
}

function getSubmitLabel(hasExistingPick: boolean) {
  return hasExistingPick ? "Update picks" : "Submit picks";
}
