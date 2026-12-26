"use client";

import { Chip, Disclosure, buttonVariants } from "@heroui/react";
import Link from "next/link";

import EventStatusChip from "@/components/events/event-status-chip";
import { formatDateRange } from "@/components/events/utils";
import ScoreBreakdown, { Points } from "@/components/scores/score-breakdown";
import { formatOrdinal } from "@/lib/format-ordinal";
import { getEventResultsRoute, getPicksRoute } from "@/lib/routes";
import type { HistoryEntry } from "./types";

/** One event of a player: the result, and the picks when it is open. */
export default function HistoryEntryRow({
  entry,
  isActiveSeason,
}: {
  entry: HistoryEntry;
  /** The event pages work only for the active season. */
  isActiveSeason: boolean;
}) {
  const { event, score } = entry;

  return (
    <li>
      <Disclosure>
        <Disclosure.Heading>
          <Disclosure.Trigger className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2">
                <span className="truncate font-medium">{event.displayName}</span>
                {entry.isRandom ? (
                  <Chip size="sm" variant="soft">
                    Random
                  </Chip>
                ) : null}
              </span>
              <span className="truncate text-xs text-muted">
                {formatDateRange(event.startDate, event.endDate)} · {entry.name}
              </span>
            </span>
            {score ? (
              <span className="flex shrink-0 flex-col items-end">
                <Points amount={score.total} className="font-semibold" />
                <span className="text-xs text-muted tabular-nums">
                  {formatOrdinal(score.rank)} of {score.submissionCount}
                </span>
              </span>
            ) : (
              <EventStatusChip status={event.status} />
            )}
            <Disclosure.Indicator />
          </Disclosure.Trigger>
        </Disclosure.Heading>
        <Disclosure.Content>
          <Disclosure.Body className="flex flex-col gap-4 px-4 pb-4">
            <ScoreBreakdown
              teams={entry.teams.map((team) => team.number)}
              categoryIds={entry.categories}
              lineItems={score?.lineItems ?? null}
              categories={entry.eventCategories}
              teamNames={new Map(entry.teams.map((team) => [team.number, team.name]))}
            />
            {isActiveSeason ? <EventLink entry={entry} /> : null}
          </Disclosure.Body>
        </Disclosure.Content>
      </Disclosure>
    </li>
  );
}

/** Picks that are not public yet are always the current player's own. */
function EventLink({ entry }: { entry: HistoryEntry }) {
  const { eventCode } = entry.event;
  return (
    <Link
      href={entry.isPublic ? getEventResultsRoute(eventCode) : getPicksRoute(eventCode)}
      className={buttonVariants({ size: "sm", variant: "secondary", className: "self-start" })}
    >
      {entry.isPublic ? "See event results" : "Go to your picks"}
    </Link>
  );
}
