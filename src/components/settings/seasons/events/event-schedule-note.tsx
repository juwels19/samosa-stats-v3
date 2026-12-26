import { Alert } from "@heroui/react";
import { useState } from "react";

import { EVENT_STATUS_LABELS } from "@/components/events/constants";
import { formatEasternTime } from "@/components/events/utils";
import type { Doc } from "../../../../../convex/_generated/dataModel";
import {
  getEventStatusTransitionTimestamps,
  getScheduledStatus,
} from "../../../../../convex/lib/events/scheduling";
import { isSameDay } from "../../../../../convex/lib/events/status_rules";

/** Says what new dates do to the event's schedule. Shows nothing when the dates are the same. */
export default function EventScheduleNote({
  event,
  startDate,
  endDate,
}: {
  event: Doc<"events">;
  startDate: string;
  endDate: string;
}) {
  const [now] = useState(() => Date.now());
  const isUnchanged = isSameDay(event.startDate, startDate) && isSameDay(event.endDate, endDate);
  if (isUnchanged || startDate === "" || endDate < startDate) return null;

  const times = getEventStatusTransitionTimestamps({ startDate, endDate });
  const status = getScheduledStatus(times, now);
  if (status === "UPCOMING") {
    return (
      <p className="text-sm text-muted">
        Submissions will open {formatEasternTime(times.submissionsOpen)} and close{" "}
        {formatEasternTime(times.submissionsClosed)}.
      </p>
    );
  }
  return (
    <Alert status="warning">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>The status changes when you save</Alert.Title>
        <Alert.Description>
          With these dates, the event becomes &quot;{EVENT_STATUS_LABELS[status]}&quot; and you
          can&apos;t edit it again. Discord gets no message for the steps that have passed.
        </Alert.Description>
      </Alert.Content>
    </Alert>
  );
}
