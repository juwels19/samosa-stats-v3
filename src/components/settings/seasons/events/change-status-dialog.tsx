"use client";

import {
  Alert,
  Button,
  Chip,
  Description,
  Label,
  Modal,
  Radio,
  RadioGroup,
  Spinner,
  Switch,
  toast,
} from "@heroui/react";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";

import { DIALOG_FOOTER_CLASS } from "@/components/common/dialog-footer";
import { EVENT_STATUS_LABELS } from "@/components/events/constants";
import { formatEasternTime } from "@/components/events/utils";
import { getErrorMessage } from "@/lib/get-error-message";
import { api } from "../../../../../convex/_generated/api";
import type { Doc } from "../../../../../convex/_generated/dataModel";
import { getStatusChangeIssue, isAnnouncedStatus } from "../../../../../convex/lib/events/status_rules";
import type { EventStatus } from "../../../../../convex/lib/events/types";
import { isStatusAdvance } from "../../../../../convex/lib/mocks/mock_events";

const STATUSES: { value: EventStatus; description: string }[] = [
  { value: "UPCOMING", description: "Players can't submit picks. You can edit the event." },
  { value: "SUBMISSIONS_OPEN", description: "Players can submit and change picks." },
  { value: "SUBMISSIONS_CLOSED", description: "Players with no picks can still get a random pick." },
  { value: "ONGOING", description: "Players can see everyone's picks." },
  { value: "COMPLETE", description: "You can finalize the results." },
];

/** Sets an event's status by hand. The rest of its schedule still runs. */
export default function ChangeStatusDialog({
  event,
  onClose,
}: {
  event: Doc<"events"> & { pickCount?: number; hasFinalResults?: boolean };
  onClose: () => void;
}) {
  const overrideStatus = useMutation(api.events.overrideStatus);
  const schedule = useQuery(api.events.getScheduledStatusChanges, { eventId: event._id });
  const [status, setStatus] = useState<EventStatus>(event.status);
  const [announce, setAnnounce] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const getIssue = (next: EventStatus) =>
    getStatusChangeIssue({
      current: event.status,
      next,
      isFinal: event.hasFinalResults === true,
      isMock: event.mock !== undefined,
      pickCount: event.pickCount ?? 0,
    });
  const nextChange = schedule?.find((change) => isStatusAdvance(status, change.status));
  const picksWereVisible = event.status === "ONGOING" || event.status === "COMPLETE";
  const hidesPicks = status === "SUBMISSIONS_OPEN" || status === "SUBMISSIONS_CLOSED";

  const save = async () => {
    setIsSaving(true);
    try {
      await overrideStatus({
        eventId: event._id,
        status,
        announce: announce && isAnnouncedStatus(status),
      });
      toast.success("Status changed", {
        description: `${event.displayName}: ${EVENT_STATUS_LABELS[status]}.`,
      });
      onClose();
    } catch (error) {
      toast.danger("Status not changed", {
        description: getErrorMessage(error),
      });
      setIsSaving(false);
    }
  };

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => !open && !isSaving && onClose()} isDismissable={!isSaving}>
      <Modal.Container placement="auto" scroll="inside">
        <Modal.Dialog className="sm:max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Change status</Modal.Heading>
            <p className="text-sm text-muted">{event.displayName}</p>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <RadioGroup
              aria-label="Status"
              value={status}
              onChange={(next) => {
                const match = STATUSES.find((option) => option.value === next);
                if (match) setStatus(match.value);
              }}
            >
              <div className="flex flex-col gap-2">
                {STATUSES.map(({ value, description }) => {
                  const isCurrent = value === event.status;
                  const issue = isCurrent ? null : getIssue(value);
                  return (
                    <Radio key={value} value={value} isDisabled={issue !== null} className="mt-0 w-full">
                      <Radio.Content className="w-full cursor-pointer items-start rounded-2xl border border-border p-3 transition-colors duration-150 ease-out not-data-[selected]:hover:bg-default data-[selected]:border-accent data-[selected]:bg-accent-soft">
                        <Radio.Control className="mt-0.5">
                          <Radio.Indicator />
                        </Radio.Control>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="flex items-center justify-between gap-2 text-sm font-medium">
                            {EVENT_STATUS_LABELS[value]}
                            {isCurrent ? (
                              <Chip size="sm" variant="soft">
                                Now
                              </Chip>
                            ) : null}
                          </span>
                          <span className="text-sm text-muted">{issue ?? description}</span>
                        </span>
                      </Radio.Content>
                    </Radio>
                  );
                })}
              </div>
            </RadioGroup>

            {status !== event.status && isAnnouncedStatus(status) ? (
              <Switch isSelected={announce} onChange={setAnnounce}>
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                  <Label>Post to Discord</Label>
                </Switch.Content>
                <Description>Sends the usual message for this status.</Description>
              </Switch>
            ) : null}

            {picksWereVisible && hidesPicks ? (
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>
                    Players could already see everyone&apos;s picks. This hides them again.
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {schedule === undefined ? null : (
              <p className="text-sm text-muted">
                {nextChange === undefined
                  ? "No more status changes are scheduled. Change the next status by hand."
                  : `The schedule still runs. Next: ${EVENT_STATUS_LABELS[nextChange.status]}, ${formatEasternTime(nextChange.at)}.`}
              </p>
            )}
          </Modal.Body>
          <Modal.Footer className={DIALOG_FOOTER_CLASS}>
            <Button size="lg" variant="secondary" isDisabled={isSaving} onPress={onClose}>
              Cancel
            </Button>
            <Button
              size="lg"
              isDisabled={getIssue(status) !== null}
              isPending={isSaving}
              onPress={() => void save()}
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : null}
                  {isPending ? "Saving" : "Change status"}
                </>
              )}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
