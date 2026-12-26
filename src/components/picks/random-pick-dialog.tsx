"use client";

import { Button, Modal, Spinner } from "@heroui/react";
import { CircleCheckIcon, ShuffleIcon } from "lucide-react";

import type { PickSubmissionCategory, PickSubmissionTeam } from "./pick-submission-types";
import PicksSummaryContent from "./picks-summary-content";

export type RandomPickStep = "confirm" | "saved";

/**
 * Asks before a random pick, then shows it. The server chooses the teams and
 * categories, so the player sees them only after they are saved.
 */
export default function RandomPickDialog({
  step,
  onClose,
  teamCount,
  categoryCount,
  replacesPicks,
  savedTeams,
  savedCategories,
  savedDisplayName,
  isSubmitting,
  onConfirm,
}: {
  /** Null while the dialog is closed. */
  step: RandomPickStep | null;
  onClose: () => void;
  teamCount: number;
  categoryCount: number;
  /** True when the player has saved picks that the random pick replaces. */
  replacesPicks: boolean;
  /** The player's saved picks. Shown in the "saved" step. */
  savedTeams: PickSubmissionTeam[];
  savedCategories: PickSubmissionCategory[];
  savedDisplayName: string;
  isSubmitting: boolean;
  onConfirm: () => void;
}) {
  const isSaved = step === "saved";

  return (
    <Modal.Backdrop
      isOpen={step !== null}
      onOpenChange={(open) => !open && onClose()}
      isDismissable={!isSubmitting}
    >
      <Modal.Container placement="auto" scroll="inside">
        <Modal.Dialog className="sm:max-w-lg">
          {isSubmitting ? null : <Modal.CloseTrigger />}
          <Modal.Header>
            <Modal.Heading className="flex items-center gap-2">
              {isSaved ? (
                <CircleCheckIcon className="size-5 shrink-0 text-success" aria-hidden />
              ) : null}
              {isSaved ? "Your random pick is saved" : "Submit a random pick?"}
            </Modal.Heading>
            <p className="text-sm text-muted">
              {isSaved
                ? "These are your picks for this event. You can't change them."
                : `Samosa Stats chooses ${count(teamCount, "team", "teams")} and ${count(
                    categoryCount,
                    "category",
                    "categories",
                  )} for you.${
                    replacesPicks ? " They replace your saved picks." : ""
                  } You see them after they are saved, and you can't change them.`}
            </p>
          </Modal.Header>
          {isSaved ? (
            <Modal.Body className="pt-2">
              <PicksSummaryContent
                selectedTeams={savedTeams}
                selectedCategories={savedCategories}
                displayName={savedDisplayName}
              />
            </Modal.Body>
          ) : null}
          <Modal.Footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {isSaved ? (
              <Button size="lg" className="w-full sm:w-auto" onPress={onClose}>
                Done
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto"
                  isDisabled={isSubmitting}
                  onPress={onClose}
                >
                  Cancel
                </Button>
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  isPending={isSubmitting}
                  onPress={onConfirm}
                >
                  {({ isPending }) => (
                    <>
                      {isPending ? (
                        <Spinner color="current" size="sm" />
                      ) : (
                        <ShuffleIcon className="size-4" aria-hidden />
                      )}
                      {isPending ? "Submitting" : "Submit random pick"}
                    </>
                  )}
                </Button>
              </>
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}
