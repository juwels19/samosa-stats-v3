"use client";

import { useState } from "react";
import { Alert, toast } from "@heroui/react";
import { useMutation } from "convex/react";
import Link from "next/link";

import { getErrorMessage } from "@/lib/get-error-message";
import { getEventResultsRoute } from "@/lib/routes";
import { api } from "../../../convex/_generated/api";
import { arePicksPublic } from "../../../convex/lib/picks/pick_permissions";
import EventStatusChip from "../events/event-status-chip";
import { formatEventDate } from "../events/utils";
import CategorySelection from "./category-selection";
import DisplayNameField from "./display-name-field";
import { getPicksSubmitState } from "./get-picks-submit-state";
import PicksConfirmationDialog from "./picks-confirmation-dialog";
import PicksActionBar from "./picks-action-bar";
import type { PickSubmissionData } from "./pick-submission-types";
import TeamSelection from "./team-selection";
import { getSelectedPickItems } from "./get-selected-pick-items";
import RandomPickDialog from "./random-pick-dialog";
import { usePicksSelection } from "./use-picks-selection";

export default function PicksSubmissionForm({
  eventCode,
  data,
}: {
  eventCode: string;
  data: PickSubmissionData;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openDialog, setOpenDialog] = useState<"manual" | "random" | "randomSaved" | null>(null);
  const submitPicks = useMutation(api.picks.submit);
  const submitRandomPick = useMutation(api.picks.submitRandom);
  const numberOfTeamPicks = Number(data.event.numberOfTeamPicks);
  const numberOfCategoryPicks = Number(data.event.numberOfCategoryPicks);
  const picksSelection = usePicksSelection({
    existingPick: data.existingPick,
    numberOfTeamPicks,
    numberOfCategoryPicks,
  });
  const { selectedTeams, selectedCategories } = getSelectedPickItems({
    teams: data.teams,
    categories: data.categories,
    selectedTeamIds: picksSelection.selectedTeamIds,
    selectedCategoryIds: picksSelection.selectedCategoryIds,
  });
  const savedPicks = getSelectedPickItems({
    teams: data.teams,
    categories: data.categories,
    selectedTeamIds: data.existingPick?.selectedTeamIds ?? [],
    selectedCategoryIds: data.existingPick?.selectedCategoryIds ?? [],
  });
  const fieldsDisabled = !data.canSubmitManual;
  // After submissions close, a player with no picks can still name a random pick.
  const nameDisabled = !data.canSubmitManual && !data.canSubmitRandom;
  const submitState = getPicksSubmitState({
    data,
    hasExactTeamCount: picksSelection.hasExactTeamCount,
    hasExactCategoryCount: picksSelection.hasExactCategoryCount,
  });

  async function save(kind: "manual" | "random") {
    setIsSubmitting(true);

    try {
      if (kind === "random") {
        await submitRandomPick({
          eventCode,
          displayName: picksSelection.displayName,
          replaceExisting: true,
        });
      } else {
        await submitPicks({
          eventCode,
          teamIds: picksSelection.selectedTeamIds,
          categoryIds: picksSelection.selectedCategoryIds,
          displayName: picksSelection.displayName,
        });
      }
      if (kind === "random") {
        // Stay open and show what the server chose.
        setOpenDialog("randomSaved");
      } else {
        setOpenDialog(null);
        toast.success("Picks saved.");
      }
    } catch (error) {
      toast.danger("Picks not saved", { description: getErrorMessage(error) });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 px-4 pt-1 sm:px-6">
      <header className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            {data.event.displayName}
          </h1>
          <EventStatusChip status={data.event.status} />
        </div>
        <p className="text-sm text-muted">
          {data.event.name}
          <span aria-hidden> · </span>
          {formatEventDate(data.event.startDate)} to{" "}
          {formatEventDate(data.event.endDate)}
        </p>
      </header>

      {submitState.disabledReason && !submitState.canRandomize && !submitState.canSubmit ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>
              {submitState.disabledReason}
              {arePicksPublic(data.event.status) ? (
                <>
                  {" "}
                  <Link
                    href={getEventResultsRoute(data.event.eventCode)}
                    className="font-medium text-foreground underline underline-offset-4"
                  >
                    See the results
                  </Link>
                </>
              ) : null}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      <div className="max-w-md">
        <DisplayNameField
          displayName={picksSelection.displayName}
          disabled={nameDisabled}
          onDisplayNameChange={picksSelection.setDisplayName}
          eventCode={eventCode}
          teamIds={picksSelection.selectedTeamIds}
          categoryIds={picksSelection.selectedCategoryIds}
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-6">
        <TeamSelection
          teams={data.teams}
          selectedTeamIds={picksSelection.selectedTeamIds}
          requiredTeamCount={numberOfTeamPicks}
          readOnly={fieldsDisabled}
          onToggleTeam={picksSelection.toggleTeam}
        />
        <CategorySelection
          categories={data.categories}
          selectedCategoryIds={picksSelection.selectedCategoryIds}
          requiredCategoryCount={numberOfCategoryPicks}
          readOnly={fieldsDisabled}
          onToggleCategory={picksSelection.toggleCategory}
        />
      </div>

      <PicksActionBar
        teamCount={picksSelection.selectedTeamIds.length}
        requiredTeamCount={numberOfTeamPicks}
        categoryCount={picksSelection.selectedCategoryIds.length}
        requiredCategoryCount={numberOfCategoryPicks}
        canRandomize={submitState.canRandomize}
        canReview={submitState.canSubmit}
        reviewLabel={data.existingPick !== null ? "Review and update" : "Review and submit"}
        disabledReason={submitState.disabledReason}
        isSubmitting={isSubmitting}
        onRandomize={() => setOpenDialog("random")}
        onReview={() => setOpenDialog("manual")}
      />

      <PicksConfirmationDialog
        open={openDialog === "manual"}
        onOpenChange={(open) => setOpenDialog(open ? "manual" : null)}
        selectedTeams={selectedTeams}
        selectedCategories={selectedCategories}
        displayName={picksSelection.displayName}
        submitLabel={submitState.submitLabel}
        isSubmitting={isSubmitting}
        onConfirm={() => save("manual")}
      />
      <RandomPickDialog
        step={
          openDialog === "random" ? "confirm" : openDialog === "randomSaved" ? "saved" : null
        }
        onClose={() => setOpenDialog(null)}
        teamCount={numberOfTeamPicks}
        categoryCount={numberOfCategoryPicks}
        replacesPicks={data.existingPick !== null}
        savedTeams={savedPicks.selectedTeams}
        savedCategories={savedPicks.selectedCategories}
        savedDisplayName={data.existingPick?.displayName ?? ""}
        isSubmitting={isSubmitting}
        onConfirm={() => void save("random")}
      />
    </div>
  );
}
