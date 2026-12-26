import { describe, expect, it } from "vitest";

import { getHistoryTotals } from "./get-history-totals";

const entry = (
  eventCode: string,
  score: { rank: number; standingsPoints: number } | null,
  isMock = false,
) => ({ event: { eventCode, isMock }, score });

describe("getHistoryTotals", () => {
  it("adds the points and podiums of final events in all seasons", () => {
    expect(
      getHistoryTotals([
        { entries: [entry("ONNEW", { rank: 1, standingsPoints: 3 }), entry("ONTOR", null)] },
        { entries: [entry("ONNEW", { rank: 4, standingsPoints: 0 })] },
      ]),
    ).toEqual({ events: 3, points: 3, podiums: 1 });
  });

  it("ignores mock events and counts an event one time", () => {
    expect(
      getHistoryTotals([
        {
          entries: [
            entry("ONTOR", null),
            entry("ONTOR", null),
            entry("ONTORMOCK1", { rank: 1, standingsPoints: 0 }, true),
          ],
        },
      ]),
    ).toEqual({ events: 1, points: 0, podiums: 0 });
  });
});
