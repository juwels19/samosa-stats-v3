"use client";

import { Chip, Skeleton } from "@heroui/react";
import { useConvexAuth, useQuery } from "convex/react";
import { HistoryIcon, UserXIcon } from "lucide-react";

import EmptyState from "@/components/common/empty-state";
import PlayerAvatar from "@/components/common/player-avatar";
import { api } from "../../../convex/_generated/api";
import { getHistoryTotals } from "./get-history-totals";
import HistoryEntryRow from "./history-entry-row";
import type { HistorySeason, PlayerHistoryData } from "./types";

/** Every event a player submitted picks for, by season. */
export default function PlayerHistory({ playerId }: { playerId: string }) {
  const { isAuthenticated } = useConvexAuth();
  const data = useQuery(api.playerHistory.get, isAuthenticated ? { playerId } : "skip");

  if (data === undefined) {
    return (
      <div className="flex flex-col gap-6 pt-1">
        <Skeleton className="h-14 w-2/3 rounded-xl" />
        <Skeleton className="h-20 rounded-3xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (data === null) {
    return (
      <EmptyState
        icon={<UserXIcon />}
        title="Player not found"
        description="The link is wrong, or the player does not exist."
      />
    );
  }

  const { player, seasons } = data;

  return (
    <div className="flex flex-col gap-8 pt-1">
      <Header player={player} />
      {seasons.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon />}
          title="No picks yet"
          description={
            player.isCurrentUser
              ? "Your picks show here after you submit them for an event."
              : "This player's picks show here when an event starts."
          }
        />
      ) : (
        <>
          <Totals seasons={seasons} />
          {seasons.map((season) => (
            <Season key={season.year} season={season} />
          ))}
        </>
      )}
    </div>
  );
}

function Header({ player }: { player: PlayerHistoryData["player"] }) {
  return (
    <header className="flex items-center gap-4">
      <PlayerAvatar name={player.name} imageUrl={player.imageUrl} className="size-14" />
      <div className="flex min-w-0 flex-col">
        <h1 className="flex items-center gap-2 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
          <span className="min-w-0 text-balance">{player.name}</span>
          {player.isMock ? (
            <Chip size="sm" variant="soft">
              Mock
            </Chip>
          ) : null}
        </h1>
        <p className="text-sm text-muted">{player.isCurrentUser ? "Your pick history" : "Pick history"}</p>
      </div>
    </header>
  );
}

function Totals({ seasons }: { seasons: readonly HistorySeason[] }) {
  const { events, points, podiums } = getHistoryTotals(seasons);
  return (
    <dl className="grid grid-cols-3 gap-3 rounded-3xl bg-surface p-5">
      <Stat label="Events" value={events} />
      <Stat label="Top 3 finishes" value={podiums} />
      <Stat label="Leaderboard points" value={points} />
    </dl>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-heading text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function Season({ season }: { season: HistorySeason }) {
  const { points } = getHistoryTotals([season]);
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">
          {season.year} <span className="font-normal text-muted">{season.gameName}</span>
        </h2>
        <p className="shrink-0 text-sm text-muted tabular-nums">
          {points} {points === 1 ? "point" : "points"}
        </p>
      </div>
      <ol className="divide-y divide-separator overflow-hidden rounded-2xl border border-border bg-surface">
        {season.entries.map((entry) => (
          <HistoryEntryRow key={entry.pick} entry={entry} isActiveSeason={season.isActive} />
        ))}
      </ol>
    </section>
  );
}
