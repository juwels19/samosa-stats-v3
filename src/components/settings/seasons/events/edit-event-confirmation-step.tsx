"use client";

import { useMultiStepModal } from "@/components/multi-step-modal/use-multi-step-modal";
import type { Doc } from "../../../../../convex/_generated/dataModel";

import type { EditEventModalData } from "@/components/events/constants";
import { formatEventDate } from "@/components/events/utils";
import EventScheduleNote from "./event-schedule-note";
import EventSetupSummary from "./event-setup-summary";

export default function EditEventConfirmationStep({
  event,
  categories,
}: {
  event: Doc<"events">;
  categories: Doc<"categories">[];
}) {
  const { data } = useMultiStepModal<EditEventModalData>();
  const selectedCategories = categories.filter((category) =>
    data.selectedCategoryIds.includes(category._id),
  );

  return (
    <div className="flex flex-col gap-4">
    <EventSetupSummary
      title={data.displayName.trim()}
      subtitle={`${data.name.trim()} (${event.eventCode})`}
      dates={`${formatEventDate(data.startDate)} to ${formatEventDate(data.endDate)}`}
      numberOfTeamPicks={data.numberOfTeamPicks}
      numberOfCategoryPicks={data.numberOfCategoryPicks}
      selectedCategories={selectedCategories}
    />
    <EventScheduleNote event={event} startDate={data.startDate} endDate={data.endDate} />
    </div>
  );
}
