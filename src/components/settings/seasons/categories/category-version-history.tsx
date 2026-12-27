"use client";

import { Button, Disclosure, toast } from "@heroui/react";
import { useMutation } from "convex/react";
import { format } from "date-fns";
import { useState } from "react";

import { getErrorMessage } from "@/lib/get-error-message";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";
import type { CategoryVersion } from "./use-category-versions";

const USE_LABELS = { upcoming: "upcoming", inProgress: "in progress", final: "final" };

/** Every version of a category and the events that use each one. */
export default function CategoryVersionHistory({
  categoryId,
  versions,
}: {
  categoryId: Id<"categories">;
  versions: CategoryVersion[];
}) {
  if (versions.length < 2) return null;

  return (
    <Disclosure>
      <Disclosure.Heading>
        <Disclosure.Trigger className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted">
          Version history ({versions.length})
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="p-0">
          <ol className="-mx-2 divide-y divide-separator rounded-2xl border border-border">
            {versions.map((version) => (
              <VersionRow key={version.version} categoryId={categoryId} version={version} />
            ))}
          </ol>
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}

function VersionRow({
  categoryId,
  version,
}: {
  categoryId: Id<"categories">;
  version: CategoryVersion;
}) {
  const changes = new Intl.ListFormat("en-CA").format(version.changes);

  return (
    <li className="flex flex-col gap-1 p-3 text-sm">
      <p className="text-xs text-muted">
        <span className="font-medium text-foreground">
          Version {version.version}
          {version.isCurrent ? " (current)" : ""}
        </span>{" "}
        · {format(version.savedAt, "MMM d, yyyy")}
        {changes ? ` · Changed: ${changes}` : ""}
      </p>
      <p className="font-medium text-foreground">{version.text}</p>
      {version.scoringDescription ? (
        <p className="whitespace-pre-wrap text-muted">{version.scoringDescription}</p>
      ) : null}
      {version.events.length === 0 ? (
        <p className="text-xs text-muted">No events use this version.</p>
      ) : (
        <ul aria-label={`Events that use version ${version.version}`} className="flex flex-col">
          {version.events.map((event) => (
            <li key={event._id} className="flex min-h-8 items-center justify-between gap-3 text-xs text-muted">
              <span>
                {event.displayName} ({USE_LABELS[event.use]})
              </span>
              {!version.isCurrent && event.use !== "final" ? (
                <UseCurrentButton categoryId={categoryId} event={event} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function UseCurrentButton({
  categoryId,
  event,
}: {
  categoryId: Id<"categories">;
  event: CategoryVersion["events"][number];
}) {
  const moveEvent = useMutation(api.categories.moveEventToCurrentVersion);
  const [isMoving, setIsMoving] = useState(false);

  async function move() {
    setIsMoving(true);
    try {
      await moveEvent({ categoryId, eventId: event._id });
      toast.success("Version changed", {
        description: `${event.displayName} uses the current version.`,
      });
    } catch (error) {
      toast.danger("Version not changed", {
        description: getErrorMessage(error),
      });
    } finally {
      setIsMoving(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="tertiary"
      aria-label={`Use the current version at ${event.displayName}`}
      isPending={isMoving}
      onPress={() => void move()}
    >
      Use current
    </Button>
  );
}
