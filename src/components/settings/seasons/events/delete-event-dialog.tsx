"use client";

import { AlertDialog, Button, Spinner, buttonVariants, toast } from "@heroui/react";
import { useMutation } from "convex/react";
import Link from "next/link";
import { useState } from "react";

import { DIALOG_FOOTER_CLASS } from "@/components/common/dialog-footer";
import { getErrorMessage } from "@/lib/get-error-message";
import { getEventScoresRoute } from "@/lib/routes";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";

/** Asks before an event is deleted. An event with final results can't be deleted. */
export default function DeleteEventDialog({
  event,
  onClose,
}: {
  event: { _id: Id<"events">; displayName: string; pickCount?: number; hasFinalResults?: boolean };
  onClose: () => void;
}) {
  const deleteEvent = useMutation(api.events.deleteEvent);
  const [isDeleting, setIsDeleting] = useState(false);
  const picks = event.pickCount ?? 0;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteEvent({ eventId: event._id });
      toast.success("Event deleted", { description: `${event.displayName} is deleted.` });
      onClose();
    } catch (error) {
      toast.danger("Event not deleted", {
        description: getErrorMessage(error),
      });
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog.Backdrop isOpen onOpenChange={(open) => !open && !isDeleting && onClose()}>
      <AlertDialog.Container placement="auto">
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Icon status={event.hasFinalResults ? "warning" : "danger"} />
            <AlertDialog.Heading>
              {event.hasFinalResults
                ? `${event.displayName} has final results`
                : `Delete ${event.displayName}?`}
            </AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>
            <p className="text-sm text-muted">
              {event.hasFinalResults
                ? "Its scores count on the leaderboard. Reopen the results before you delete the event."
                : `This deletes the event${
                    picks === 0
                      ? ""
                      : `, its ${picks} ${picks === 1 ? "submission" : "submissions"}`
                  } and all of its winners. It also cancels its scheduled Discord messages. You can't undo this.`}
            </p>
          </AlertDialog.Body>
          <AlertDialog.Footer className={DIALOG_FOOTER_CLASS}>
            <Button size="lg" variant="secondary" isDisabled={isDeleting} onPress={onClose}>
              Cancel
            </Button>
            {event.hasFinalResults ? (
              <Link href={getEventScoresRoute(event._id)} className={buttonVariants({ size: "lg" })}>
                Go to scores
              </Link>
            ) : (
              <Button
                size="lg"
                variant="danger"
                isPending={isDeleting}
                onPress={() => void handleDelete()}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {isPending ? "Deleting" : "Delete event"}
                  </>
                )}
              </Button>
            )}
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}
