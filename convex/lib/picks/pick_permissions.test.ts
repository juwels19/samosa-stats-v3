import { describe, expect, it } from "vitest";

import { arePicksPublic, assertCanSubmitPick, getPickPermissions } from "./pick_permissions";

const manual = { isRandom: false };
const random = { isRandom: true };

describe("getPickPermissions", () => {
  it("allows manual and random picks while submissions are open", () => {
    for (const existingPick of [null, manual]) {
      expect(getPickPermissions({ status: "SUBMISSIONS_OPEN", existingPick })).toEqual({
        canSubmitManual: true,
        canSubmitRandom: true,
      });
    }
  });

  it("allows only a first random pick after submissions close", () => {
    expect(getPickPermissions({ status: "SUBMISSIONS_CLOSED", existingPick: null })).toEqual({
      canSubmitManual: false,
      canSubmitRandom: true,
    });
    expect(getPickPermissions({ status: "SUBMISSIONS_CLOSED", existingPick: manual })).toEqual({
      canSubmitManual: false,
      canSubmitRandom: false,
    });
  });

  it("makes a random pick final", () => {
    for (const status of ["SUBMISSIONS_OPEN", "SUBMISSIONS_CLOSED"] as const) {
      expect(getPickPermissions({ status, existingPick: random })).toEqual({
        canSubmitManual: false,
        canSubmitRandom: false,
      });
    }
  });

  it("allows nothing before submissions open and after the event starts", () => {
    for (const status of ["UPCOMING", "ONGOING", "COMPLETE"] as const) {
      expect(getPickPermissions({ status, existingPick: null })).toEqual({
        canSubmitManual: false,
        canSubmitRandom: false,
      });
    }
  });
});

describe("assertCanSubmitPick", () => {
  it("gives the reason", () => {
    const check = (
      status: Parameters<typeof assertCanSubmitPick>[0]["status"],
      existingPick: { isRandom: boolean } | null,
      isRandom: boolean,
    ) => () => assertCanSubmitPick({ status, existingPick, isRandom });

    expect(check("SUBMISSIONS_OPEN", manual, false)).not.toThrow();
    expect(check("SUBMISSIONS_CLOSED", null, true)).not.toThrow();
    expect(check("SUBMISSIONS_CLOSED", null, false)).toThrow("Only random picks");
    expect(check("SUBMISSIONS_CLOSED", manual, true)).toThrow("Submissions are closed");
    expect(check("SUBMISSIONS_OPEN", random, false)).toThrow("random pick");
    expect(check("ONGOING", null, true)).toThrow("not open");
  });
});

describe("arePicksPublic", () => {
  it("is true only when no one can submit any more", () => {
    expect(arePicksPublic("SUBMISSIONS_OPEN")).toBe(false);
    expect(arePicksPublic("SUBMISSIONS_CLOSED")).toBe(false);
    expect(arePicksPublic("ONGOING")).toBe(true);
    expect(arePicksPublic("COMPLETE")).toBe(true);
  });
});
