"use client";

import { Chip, Skeleton } from "@heroui/react";
import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { TrophyIcon } from "lucide-react";
import Link from "next/link";

import EmptyState from "@/components/common/empty-state";
import PlayerAvatar from "@/components/common/player-avatar";
import { getPlayerRoute } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { api } from "../../../convex/_generated/api";

type Row = FunctionReturnType<typeof api.standings.getLeaderboard>["rows"][number];

/** Season standings: players ranked by standings points from the final events. */
export default function Leaderboard() {
  const { isAuthenticated } = useConvexAuth();
  const data = useQuery(api.standings.getLeaderboard, isAuthenticated ? {} : "skip");

  if (data === undefined) {
    return (
      <Shell subtitle="Loading standings">
        <Skeleton className="h-96 rounded-2xl" />
      </Shell>
    );
  }

  const subtitle =
    data.season === null
      ? "No active season"
      : `${data.season.year} ${data.season.gameName} · ${data.finalEventCount} final ${
          data.finalEventCount === 1 ? "event" : "events"
        }`;

  if (data.rows.length === 0) {
    return (
      <Shell subtitle={subtitle}>
        <EmptyState
          icon={<TrophyIcon />}
          title="No standings yet"
          description="Standings show here after an admin finalizes the results of an event."
        />
      </Shell>
    );
  }

  return (
    <Shell subtitle={subtitle}>
      <ol className="divide-y divide-separator overflow-hidden rounded-2xl border border-border bg-surface">
        <li
          aria-hidden
          className="hidden items-center gap-3 px-4 py-2 text-xs font-medium text-muted sm:flex"
        >
          <span className="w-8 text-center">Rank</span>
          <span className="flex-1">Player</span>
          <span className="w-24 text-center">1st · 2nd · 3rd</span>
          <span className="w-14 text-right">Events</span>
          <span className="w-14 text-right">Points</span>
        </li>
        {data.rows.map((row) => (
          <LeaderboardRow key={row.user} row={row} />
        ))}
      </ol>
      <p className="text-xs text-muted">
        Each final event gives 3 points for 1st, 2 for 2nd and 1 for 3rd. Tied players share a rank.
        Select a player to see all their picks.
      </p>
    </Shell>
  );
}

function LeaderboardRow({ row }: { row: Row }) {
  return (
    <li className={cn(row.isCurrentUser && "bg-accent-soft")}>
      <Link
        href={getPlayerRoute(row.user)}
        className="flex min-h-16 items-center gap-3 px-4 py-2 transition-colors duration-150 ease-out hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <span
          className={cn(
            "w-8 shrink-0 text-center font-heading text-lg font-bold tabular-nums",
            row.rank > 3 && "text-muted",
          )}
        >
          {row.rank}
        </span>
        <PlayerAvatar name={row.name} imageUrl={row.imageUrl} className="size-9" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium">{row.name}</span>
            {row.isCurrentUser ? <span className="shrink-0 text-xs text-muted">(you)</span> : null}
            {row.isMock ? (
              <Chip size="sm" variant="soft">
                Mock
              </Chip>
            ) : null}
          </span>
          <span className="text-xs text-muted tabular-nums sm:hidden">
            {row.events} {row.events === 1 ? "event" : "events"} · 1st {row.podiums[0]} · 2nd{" "}
            {row.podiums[1]} · 3rd {row.podiums[2]}
          </span>
        </div>
        <span className="hidden w-24 text-center text-sm text-muted tabular-nums sm:block">
          {row.podiums.join(" · ")}
        </span>
        <span className="hidden w-14 text-right text-sm text-muted tabular-nums sm:block">
          {row.events}
        </span>
        <span className="w-14 shrink-0 text-right text-lg font-semibold tabular-nums">
          {row.points}
        </span>
      </Link>
    </li>
  );
}

function Shell({ subtitle, children }: { subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-5 pb-10 sm:px-6 sm:pt-8">
      <header className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
          Leaderboard
        </h1>
        <p className="text-sm text-muted">{subtitle}</p>
      </header>
      {children}
    </div>
  );
}
