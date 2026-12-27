"use client";

import { useMultiStepModal } from "@/components/multi-step-modal/use-multi-step-modal";
import { Button, toast } from "@heroui/react";
import { useMutation } from "convex/react";
import { useState } from "react";

import { api } from "../../../../../convex/_generated/api";
import type { Doc } from "../../../../../convex/_generated/dataModel";
import {
  editEventDetailsSchema,
  type EditEventModalData,
} from "@/components/events/constants";
import { getErrorMessage } from "@/lib/get-error-message";

export default function EditEventFooter({
  event,
  onOpenChange,
}: {
  event: Doc<"events">;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    data,
    currentStepIndex,
    isFirstStep,
    isLastStep,
    goToNextStep,
    goToPreviousStep,
    updateData,
  } = useMultiStepModal<EditEventModalData>();
  const [isSaving, setIsSaving] = useState(false);
  const updateEvent = useMutation(api.events.update);
  const canContinueFromDetails =
    editEventDetailsSchema.safeParse(data).success;
  const canContinueFromCategories = data.selectedCategoryIds.length > 0;
  const canSave = canContinueFromDetails && canContinueFromCategories;

  const handleContinue = () => {
    if (currentStepIndex === 0) {
      updateData({ hasSubmittedDetails: true });

      if (!canContinueFromDetails) {
        return;
      }
    }

    if (currentStepIndex === 1) {
      updateData({ hasSubmittedCategories: true });

      if (!canContinueFromCategories) {
        return;
      }
    }

    goToNextStep();
  };

  const handleSave = async () => {
    updateData({
      hasSubmittedDetails: true,
      hasSubmittedCategories: true,
    });

    if (!canSave) {
      return;
    }

    setIsSaving(true);

    try {
      await updateEvent({
        eventId: event._id,
        displayName: data.displayName,
        name: data.name,
        startDate: data.startDate,
        endDate: data.endDate,
        numberOfTeamPicks: BigInt(data.numberOfTeamPicks),
        numberOfCategoryPicks: BigInt(data.numberOfCategoryPicks),
        categories: data.selectedCategoryIds,
      });
      toast.success("Event updated", {
        description: `${data.displayName.trim()} is saved.`,
      });
      onOpenChange(false);
    } catch (error) {
      toast.danger("Event not updated", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {isFirstStep ? (
        <Button
          size="lg"
          variant="secondary"
          onPress={() => onOpenChange(false)}
        >
          Cancel
        </Button>
      ) : (
        <Button
          size="lg"
          variant="secondary"
          isDisabled={isSaving}
          onPress={goToPreviousStep}
        >
          Back
        </Button>
      )}
      {isLastStep ? (
        <Button size="lg" isPending={isSaving} onPress={handleSave}>
          {isSaving ? "Saving" : "Save changes"}
        </Button>
      ) : (
        <Button size="lg" isDisabled={isSaving} onPress={handleContinue}>
          Continue
        </Button>
      )}
    </>
  );
}
