"use client";

import { AlertDialog, Button, Spinner } from "@heroui/react";

/**
 * Asks before a random pick. The server chooses the teams and categories, so
 * the player sees them only after they are saved.
 */
export default function RandomPickDialog({
  open,
  onOpenChange,
  teamCount,
  categoryCount,
  replacesPicks,
  isSubmitting,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamCount: number;
  categoryCount: number;
  /** True when the player has saved picks that the random pick replaces. */
  replacesPicks: boolean;
  isSubmitting: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog.Backdrop isOpen={open} onOpenChange={onOpenChange}>
      <AlertDialog.Container placement="auto">
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Icon status="warning" />
            <AlertDialog.Heading>Submit a random pick?</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>
            <p className="text-sm text-muted">
              Samosa Stats chooses {teamCount} {teamCount === 1 ? "team" : "teams"} and{" "}
              {categoryCount} {categoryCount === 1 ? "category" : "categories"} for you.
              {replacesPicks ? " They replace your saved picks." : ""} You see them after they are
              saved, and you can&apos;t change them.
            </p>
          </AlertDialog.Body>
          <AlertDialog.Footer className="grid grid-cols-2 gap-2 sm:flex">
            <Button slot="close" variant="tertiary" isDisabled={isSubmitting}>
              Cancel
            </Button>
            <Button isPending={isSubmitting} onPress={onConfirm}>
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : null}
                  {isPending ? "Submitting" : "Submit random pick"}
                </>
              )}
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}
