import { describe, expect, it } from "vitest";

import type { Id } from "../../_generated/dataModel";
import type { EventStatus } from "../events/types";
import { getCategoryChanges, getEventsThatKeepVersion, type CategoryContent } from "./version_rules";

const base: CategoryContent = {
  text: "Most points",
  scoringDescription: "The highest score wins.",
  winnerSource: { type: "script" },
  script: { code: "return 1", description: "rule", updatedAt: 1 },
};

describe("getCategoryChanges", () => {
  it("lists each part that changed", () => {
    expect(getCategoryChanges(base, { ...base, text: "Most auto points" })).toEqual(["text"]);
    expect(
      getCategoryChanges(base, { ...base, scoringDescription: "", winnerSource: { type: "manual" } }),
    ).toEqual(["description", "scoring"]);
    expect(getCategoryChanges(base, { ...base, valueFormula: "5" })).toEqual(["scoring"]);
  });

  it("ignores the save time of a script and the key order of a config", () => {
    expect(
      getCategoryChanges(base, { ...base, script: { code: "return 1", description: "rule", updatedAt: 2 } }),
    ).toEqual([]);
    expect(
      getCategoryChanges(
        { ...base, winnerSource: { type: "config", config: { a: 1, b: { c: 2, d: [1, 2] } } } },
        { ...base, winnerSource: { type: "config", config: { b: { d: [1, 2], c: 2 }, a: 1 } } },
      ),
    ).toEqual([]);
  });

  it("sees a new order in a list as a change", () => {
    expect(
      getCategoryChanges(
        { ...base, winnerSource: { type: "config", config: [1, 2] } },
        { ...base, winnerSource: { type: "config", config: [2, 1] } },
      ),
    ).toEqual(["scoring"]);
  });
});

describe("getEventsThatKeepVersion", () => {
  const event = (id: string, status: EventStatus, isFinal = false, isPinned = false) => ({
    id: id as Id<"events">,
    status,
    isFinal,
    isPinned,
  });
  const events = [
    event("upcoming", "UPCOMING"),
    event("open", "SUBMISSIONS_OPEN"),
    event("closed", "SUBMISSIONS_CLOSED"),
    event("live", "ONGOING"),
    event("draft", "COMPLETE"),
    event("final", "COMPLETE", true),
    event("older", "ONGOING", false, true),
  ];

  it("keeps the old version for events in progress and final events", () => {
    expect(getEventsThatKeepVersion(events, false)).toEqual(["open", "closed", "live", "draft", "final"]);
  });

  it("keeps it only for final events when the change applies to events in progress", () => {
    expect(getEventsThatKeepVersion(events, true)).toEqual(["final"]);
  });
});
