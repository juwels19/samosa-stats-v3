import type { HistoryEntry } from "./types";

type TotalsEntry = {
  event: Pick<HistoryEntry["event"], "eventCode" | "isMock">;
  score: Pick<NonNullable<HistoryEntry["score"]>, "rank" | "standingsPoints"> | null;
};

/** A player's totals. Mock events do not count, the same as on the leaderboard. */
export function getHistoryTotals(seasons: readonly { entries: readonly TotalsEntry[] }[]) {
  // An event counts one time, also when it has two submissions.
  let events = 0;
  let points = 0;
  let podiums = 0;
  for (const season of seasons) {
    const entries = season.entries.filter((entry) => !entry.event.isMock);
    events += new Set(entries.map((entry) => entry.event.eventCode)).size;
    for (const { score } of entries) {
      if (score === null) continue;
      points += score.standingsPoints;
      if (score.rank <= 3) podiums += 1;
    }
  }
  return { events, points, podiums };
}
