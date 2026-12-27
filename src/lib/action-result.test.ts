import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";

import { fromActionResult, toActionResult } from "./action-result";
import { getErrorMessage } from "./get-error-message";

describe("action results", () => {
  it("passes the data through", async () => {
    await expect(fromActionResult(toActionResult(async () => 5))).resolves.toBe(5);
  });

  it("keeps the text of a user error after it is sent to the browser", async () => {
    const result = await toActionResult(async () => {
      throw new ConvexError("Enter a valid event code.");
    });
    const sent = structuredClone(result);
    const error = await fromActionResult(Promise.resolve(sent)).catch((caught: unknown) => caught);
    expect(getErrorMessage(error)).toBe("Enter a valid event code.");
  });

  it("throws a fault, so Next.js logs it and handles redirects", async () => {
    const fault = new Error("NEXT_REDIRECT");
    await expect(toActionResult(() => Promise.reject(fault))).rejects.toBe(fault);
  });
});
