"use client";

import { Description, FieldError, Input, Label, TextField } from "@heroui/react";

import { useMultiStepModal } from "@/components/multi-step-modal/use-multi-step-modal";
import {
  editEventDetailsSchema,
  type EditEventModalData,
} from "@/components/events/constants";
import type { Doc } from "../../../../../convex/_generated/dataModel";
import EventPickCountsFields from "./event-pick-counts-fields";
import EventScheduleNote from "./event-schedule-note";

export default function EditEventDetailsStep({ event }: { event: Doc<"events"> }) {
  const { data, updateData } = useMultiStepModal<EditEventModalData>();
  const validationResult = editEventDetailsSchema.safeParse(data);
  const fieldErrors = validationResult.success
    ? {}
    : validationResult.error.flatten().fieldErrors;
  const shouldShowValidation = data.hasSubmittedDetails;
  const isMock = event.mock !== undefined;

  const textField = (
    key: "displayName" | "name" | "startDate" | "endDate",
    label: string,
    type: "text" | "date" = "text",
  ) => {
    const error = shouldShowValidation ? fieldErrors[key]?.[0] : undefined;
    return (
      <TextField
        id={`edit-event-${key}`}
        fullWidth
        value={data[key]}
        onChange={(value) => updateData({ [key]: value })}
        isInvalid={Boolean(error)}
        isDisabled={type === "date" && isMock}
      >
        <Label>{label}</Label>
        <Input type={type} autoComplete="off" />
        {error ? <FieldError>{error}</FieldError> : null}
        {key === "name" ? <Description>Event code: {event.eventCode}</Description> : null}
      </TextField>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {textField("displayName", "Display name")}
        {textField("name", "Official name")}
        {textField("startDate", "Start date", "date")}
        {textField("endDate", "End date", "date")}
      </div>
      <EventScheduleNote event={event} startDate={data.startDate} endDate={data.endDate} />
      <EventPickCountsFields
        numberOfTeamPicks={data.numberOfTeamPicks}
        numberOfCategoryPicks={data.numberOfCategoryPicks}
        onNumberOfTeamPicksChange={(value) =>
          updateData({ numberOfTeamPicks: value })
        }
        onNumberOfCategoryPicksChange={(value) =>
          updateData({ numberOfCategoryPicks: value })
        }
        showValidation={shouldShowValidation}
        teamPicksError={fieldErrors.numberOfTeamPicks?.[0]}
        categoryPicksError={fieldErrors.numberOfCategoryPicks?.[0]}
        idPrefix="edit-event"
      />
    </div>
  );
}
