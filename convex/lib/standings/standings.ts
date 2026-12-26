/**
 * Season standings from final event scores. See "Standings" in
 * docs/scoring.md. Pure, so the rules are tested without a database.
 */

/** Standings points for event ranks 1, 2 and 3. Rank 4 or lower gives 0. */
export const STANDINGS_POINTS = [3, 2, 1] as const;

export function getStandingsPoints(rank: number): number {
  return STANDINGS_POINTS[rank - 1] ?? 0;
}

/**
 * Ranks rows by `value`, highest first. Tied rows share a rank, and the next
 * rank skips the shared positions: 1, 1, 3.
 */
export function rankByValue<Row>(rows: readonly Row[], value: (row: Row) => number) {
  const sorted = rows.toSorted((a, b) => value(b) - value(a));
  let rank = 0;
  return sorted.map((row, index) => {
    if (index === 0 || value(row) !== value(sorted[index - 1])) rank = index + 1;
    return { row, rank };
  });
}

export type StandingsRow<UserId extends string> = {
  user: UserId;
  rank: number;
  points: number;
  events: number;
  /** The number of events with event rank 1, 2 and 3. */
  podiums: [number, number, number];
};

/**
 * Adds the standings points of each final event for each player, then ranks
 * the players. Tied players share a rank.
 */
export function getStandings<UserId extends string>(
  events: readonly { scores: readonly { user: UserId; total: number }[] }[],
): StandingsRow<UserId>[] {
  const totals = new Map<UserId, Omit<StandingsRow<UserId>, "rank">>();
  for (const event of events) {
    for (const { row, rank } of rankByValue(event.scores, (score) => score.total)) {
      const current = totals.get(row.user) ?? {
        user: row.user,
        points: 0,
        events: 0,
        podiums: [0, 0, 0],
      };
      const podiums: [number, number, number] = [...current.podiums];
      if (rank <= 3) podiums[rank - 1] += 1;
      totals.set(row.user, {
        user: row.user,
        points: current.points + getStandingsPoints(rank),
        events: current.events + 1,
        podiums,
      });
    }
  }
  return rankByValue([...totals.values()], (row) => row.points).map(({ row, rank }) => ({
    ...row,
    rank,
  }));
}
