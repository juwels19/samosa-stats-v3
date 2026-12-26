import { describe, expect, it } from "vitest";

import { getCategoryResults } from "./category_results";

describe("getCategoryResults", () => {
  const results = getCategoryResults({
    categories: [
      { id: "a", isGlobal: false, winners: [30, 10] },
      { id: "b", isGlobal: false, winners: [20] },
      { id: "c", isGlobal: false, winners: null },
      { id: "global", isGlobal: true, winners: [10, 99] },
      { id: "least", isGlobal: true, winners: null },
    ],
    scores: [
      {
        pick: "p1",
        categories: ["a", "b"],
        lineItems: [
          { type: "category", category: "b", team: 20, amount: 2 },
          { type: "category", category: "global", team: 10, amount: 5 },
          { type: "leastUnique", category: "least", amount: -3 },
          { type: "adjustment", amount: 4 },
        ],
      },
      // "removed" is a category the event no longer offers.
      { pick: "p2", categories: ["a", "removed"], lineItems: [] },
    ],
  });

  it("gives each chosen category its picks, value and sorted winners", () => {
    // "a" is the only top category, so its value is 0.
    expect(results.get("a")).toEqual({
      picks: 2,
      value: 0,
      winners: [
        { team: 10, points: 0 },
        { team: 30, points: 0 },
      ],
      leastUnique: [],
    });
    expect(results.get("b")).toEqual({
      picks: 1,
      value: 2,
      winners: [{ team: 20, points: 2 }],
      leastUnique: [],
    });
    expect(results.get("c")).toEqual({ picks: 0, value: 1, winners: [], leastUnique: [] });
  });

  it("takes a global category's points from the saved line items", () => {
    expect(results.get("global")).toEqual({
      picks: null,
      value: null,
      winners: [
        { team: 10, points: 5 },
        { team: 99, points: null },
      ],
      leastUnique: [],
    });
  });

  it("lists the submissions that won a least unique category", () => {
    expect(results.get("least")?.leastUnique).toEqual([{ pick: "p1", points: -3 }]);
  });

  it("keeps teams that scored when the saved winners no longer match the setup", () => {
    const changed = getCategoryResults({
      categories: [{ id: "a", isGlobal: false, winners: null }],
      scores: [
        {
          pick: "p1",
          categories: ["a"],
          lineItems: [{ type: "category", category: "a", team: 7, amount: 0 }],
        },
      ],
    });
    expect(changed.get("a")?.winners).toEqual([{ team: 7, points: 0 }]);
  });
});
