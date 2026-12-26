import { describe, expect, it } from "vitest";

import { getStandings, getStandingsPoints, rankByValue } from "./standings";

describe("rankByValue", () => {
  it("gives tied rows the same rank and skips the next ranks", () => {
    const ranked = rankByValue([5, 9, 9, 2], (value) => value);
    expect(ranked).toEqual([
      { row: 9, rank: 1 },
      { row: 9, rank: 1 },
      { row: 5, rank: 3 },
      { row: 2, rank: 4 },
    ]);
  });
});

describe("getStandingsPoints", () => {
  it("gives 3, 2 and 1 to ranks 1 to 3, and 0 to lower ranks", () => {
    expect([1, 2, 3, 4, 10].map(getStandingsPoints)).toEqual([3, 2, 1, 0, 0]);
  });
});

describe("getStandings", () => {
  it("adds the points of each event and ranks the players", () => {
    const standings = getStandings([
      // a 3, b 2, c 1, d 0
      { scores: [{ user: "a", total: 10 }, { user: "b", total: 8 }, { user: "c", total: 5 }, { user: "d", total: 1 }] },
      // b and c tie for 1st: 3 each. a is 3rd: 1.
      { scores: [{ user: "a", total: 2 }, { user: "b", total: 7 }, { user: "c", total: 7 }] },
    ]);
    expect(standings).toEqual([
      { user: "b", rank: 1, points: 5, events: 2, podiums: [1, 1, 0] },
      { user: "a", rank: 2, points: 4, events: 2, podiums: [1, 0, 1] },
      { user: "c", rank: 2, points: 4, events: 2, podiums: [1, 0, 1] },
      { user: "d", rank: 4, points: 0, events: 1, podiums: [0, 0, 0] },
    ]);
  });

  it("gives no rows when there are no final events", () => {
    expect(getStandings([])).toEqual([]);
  });
});
