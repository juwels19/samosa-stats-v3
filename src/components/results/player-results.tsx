"use client";

import { Alert, Chip, Skeleton, buttonVariants } from "@heroui/react";
import { useConvexAuth, useQuery } from "convex/react";
import { CalendarX2Icon, EyeOffIcon, UsersIcon } from "lucide-react";
import Link from "next/link";

import EmptyState from "@/components/common/empty-state";
import EventStatusChip from "@/components/events/event-status-chip";
import { formatDateRange } from "@/components/events/utils";
import { getPicksRoute } from "@/lib/routes";
import { api } from "../../../convex/_generated/api";
import CategoryResults from "./category-results";
import SubmissionsList from "./submissions-list";
import type { PlayerResultsData } from "./types";
import YourResult from "./your-result";

/** Scores, picks and category winners of one event, for players. */
export default function PlayerResults({ eventCode }: { eventCode: string }) {
  const { isAuthenticated } = useConvexAuth();
  const data = useQuery(api.playerResults.getForEvent, isAuthenticated ? { eventCode } : "skip");

  if (data === undefined) {
    return (
      <div className="flex flex-col gap-6 pt-1">
        <Skeleton className="h-9 w-2/3 rounded-xl" />
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (data === null) {
    return (
      <EmptyState
        icon={<CalendarX2Icon />}
        title="Event not found"
        description="This event is not part of the active season."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 pt-1">
      <Header event={data.event} isFinal={data.state === "final"} />
      <Content data={data} />
    </div>
  );
}

function Header({ event, isFinal }: { event: PlayerResultsData["event"]; isFinal: boolean }) {
  return (
    <header className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-balance sm:text-3xl">
          {event.displayName}
        </h1>
        {isFinal ? (
          <Chip size="sm" variant="soft" color="success">
            Final
          </Chip>
        ) : (
          <EventStatusChip status={event.status} />
        )}
      </div>
      <p className="text-sm text-muted">
        {event.name} · {formatDateRange(event.startDate, event.endDate)}
      </p>
    </header>
  );
}

function Content({ data }: { data: PlayerResultsData }) {
  const { event, state, submissions, categories } = data;

  if (state === "hidden") {
    return (
      <EmptyState
        icon={<EyeOffIcon />}
        title="Picks are secret for now"
        description="You can see everyone's picks when the event starts, and scores when the results are final."
        action={
          event.status === "UPCOMING" ? undefined : (
            <Link href={getPicksRoute(event.eventCode)} className={buttonVariants()}>
              Go to your picks
            </Link>
          )
        }
      />
    );
  }

  if (submissions.length === 0) {
    return (
      <EmptyState
        icon={<UsersIcon />}
        title="No submissions"
        description="No one submitted picks for this event."
      />
    );
  }

  const isFinal = state === "final";
  const teamNames = new Map(data.teams.map((team) => [team.number, team.name]));
  const own = submissions.find((submission) => submission.isCurrentUser);

  return (
    <>
      {isFinal ? (
        <YourResult own={own} submissions={submissions} givesStandingsPoints={!event.isMock} />
      ) : (
        <Alert status="accent">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Results are not final yet</Alert.Title>
            <Alert.Description>
              Scores and category winners show here after an admin finalizes the results.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <div className={isFinal ? "grid items-start gap-8 lg:grid-cols-2 lg:gap-6" : undefined}>
        <SubmissionsList
          submissions={submissions}
          categories={categories}
          teamNames={teamNames}
          isFinal={isFinal}
        />
        {isFinal ? (
          <CategoryResults
            categories={categories}
            submissions={submissions}
            own={own}
            teamNames={teamNames}
            deductionAward={data.deductionAward}
          />
        ) : null}
      </div>
    </>
  );
}
