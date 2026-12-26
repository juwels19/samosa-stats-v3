import { describe, expect, it } from "vitest";

import { STATUS_SCHEDULE_OFFSET_YEARS } from "./constants";
import { getEventStatusTransitionTimestamps } from "./scheduling";

describe("getEventStatusTransitionTimestamps", () => {
  it("calculates scores at 9 AM Eastern the day after the end date", () => {
    const { complete, calculateScores } = getEventStatusTransitionTimestamps({
      startDate: "2025-01-30",
      endDate: "2025-02-01",
    });
    const year = 2025 + STATUS_SCHEDULE_OFFSET_YEARS;
    // 9 AM EST is 14:00 UTC.
    expect(new Date(calculateScores).toISOString()).toBe(`${year}-02-02T14:00:00.000Z`);
    expect(calculateScores).toBeGreaterThan(complete);
  });
});
