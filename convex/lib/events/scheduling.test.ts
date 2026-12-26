import { describe, expect, it } from "vitest";

import { getEventStatusTransitionTimestamps, getScheduledStatus } from "./scheduling";

// Thursday to Saturday. Daylight time starts on March 14, 2027, so these are EST.
const times = getEventStatusTransitionTimestamps({
  startDate: "2027-03-04",
  endDate: "2027-03-06",
});

describe("getEventStatusTransitionTimestamps", () => {
  it("runs every step in the year of the event, in Eastern time", () => {
    const iso = Object.fromEntries(
      Object.entries(times).map(([step, time]) => [step, new Date(time).toISOString()]),
    );
    expect(iso).toEqual({
      submissionsOpen: "2027-02-25T15:00:00.000Z",
      pickSubmissionReminder: "2027-03-03T15:00:00.000Z",
      submissionsClosed: "2027-03-05T14:00:00.000Z",
      ongoing: "2027-03-05T17:00:00.000Z",
      complete: "2027-03-07T03:00:00.000Z",
      calculateScores: "2027-03-07T14:00:00.000Z",
    });
  });
});

describe("getScheduledStatus", () => {
  it("gives the status an event has when it is added", () => {
    const at = (iso: string) => getScheduledStatus(times, Date.parse(iso));
    expect(at("2027-01-10T00:00:00Z")).toBe("UPCOMING");
    expect(at("2027-02-25T15:00:00Z")).toBe("SUBMISSIONS_OPEN");
    expect(at("2027-03-05T14:00:00Z")).toBe("SUBMISSIONS_CLOSED");
    expect(at("2027-03-05T17:00:00Z")).toBe("ONGOING");
    expect(at("2027-03-07T03:00:00Z")).toBe("COMPLETE");
    expect(at("2028-01-01T00:00:00Z")).toBe("COMPLETE");
  });
});
