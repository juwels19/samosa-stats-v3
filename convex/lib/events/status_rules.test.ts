import { describe, expect, it } from "vitest";

import { getStatusChangeIssue } from "./status_rules";

const change = {
  current: "SUBMISSIONS_CLOSED",
  next: "SUBMISSIONS_OPEN",
  isFinal: false,
  isMock: false,
  pickCount: 3,
} as const;

describe("getStatusChangeIssue", () => {
  it("lets an admin move the status forward and back", () => {
    expect(getStatusChangeIssue(change)).toBeNull();
    expect(getStatusChangeIssue({ ...change, next: "COMPLETE" })).toBeNull();
  });

  it("refuses a final event, a mock event and the same status", () => {
    expect(getStatusChangeIssue({ ...change, isFinal: true })).toMatch(/final/);
    expect(getStatusChangeIssue({ ...change, isMock: true })).toMatch(/Testing/);
    expect(getStatusChangeIssue({ ...change, next: "SUBMISSIONS_CLOSED" })).toMatch(/already/);
  });

  it("goes back to Upcoming only when there are no picks", () => {
    expect(getStatusChangeIssue({ ...change, next: "UPCOMING" })).toMatch(/submitted picks/);
    expect(getStatusChangeIssue({ ...change, next: "UPCOMING", pickCount: 0 })).toBeNull();
  });
});
